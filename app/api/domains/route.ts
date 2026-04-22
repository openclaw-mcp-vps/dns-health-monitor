import { z } from "zod";
import { NextRequest, NextResponse } from "next/server";
import { requireUserIdFromRequestCookie } from "@/lib/access";
import {
  addDomainForUser,
  getDomainByIdForUser,
  listDomainHistory,
  listDomainsForUser,
  removeDomainForUser
} from "@/lib/database";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const domainSchema = z.object({
  domain: z
    .string()
    .min(3)
    .max(253)
    .regex(/^(?!-)(?:[a-zA-Z0-9-]{1,63}\.)+[a-zA-Z]{2,63}$/i, "Enter a valid domain like example.com")
});

export async function GET(request: NextRequest) {
  try {
    const userId = await requireUserIdFromRequestCookie(request);
    const domains = await listDomainsForUser(userId);

    const withHistory = await Promise.all(
      domains.map(async (domain) => {
        const history = await listDomainHistory(domain.id, 50);
        return {
          ...domain,
          history: history.map((entry) => ({
            id: entry.id,
            checkedAt: entry.checkedAt,
            status: entry.status,
            score: entry.status === "healthy" ? 100 : entry.status === "degraded" ? 55 : 10
          }))
        };
      })
    );

    return NextResponse.json({ domains: withHistory });
  } catch (error) {
    if (error instanceof Error && error.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    return NextResponse.json({ error: "Could not list domains" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const userId = await requireUserIdFromRequestCookie(request);
    const body = await request.json();
    const parsed = domainSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid domain" }, { status: 400 });
    }

    const existingDomains = await listDomainsForUser(userId);
    const uniqueDomainCount = new Set(existingDomains.map((domain) => domain.domain)).size;

    if (uniqueDomainCount >= 10 && !existingDomains.some((domain) => domain.domain === parsed.data.domain.toLowerCase())) {
      return NextResponse.json({ error: "Your plan includes up to 10 domains." }, { status: 403 });
    }

    const domainId = await addDomainForUser(userId, parsed.data.domain);
    const domain = await getDomainByIdForUser(userId, domainId);

    return NextResponse.json({ domain }, { status: 201 });
  } catch (error) {
    if (error instanceof Error && error.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    return NextResponse.json({ error: "Could not add domain" }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const userId = await requireUserIdFromRequestCookie(request);
    const idRaw = request.nextUrl.searchParams.get("id");

    if (!idRaw || Number.isNaN(Number(idRaw))) {
      return NextResponse.json({ error: "A valid domain id is required" }, { status: 400 });
    }

    await removeDomainForUser(userId, Number(idRaw));

    return NextResponse.json({ success: true });
  } catch (error) {
    if (error instanceof Error && error.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    return NextResponse.json({ error: "Could not remove domain" }, { status: 500 });
  }
}
