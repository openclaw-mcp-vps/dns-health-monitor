import { z } from "zod";
import { NextRequest, NextResponse } from "next/server";
import { requireUserIdFromRequestCookie } from "@/lib/access";
import { runAndPersistCheck } from "@/lib/check-runner";
import { getDomainByIdForUser, getUserEmailById, listDomainsForUser } from "@/lib/database";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const bodySchema = z.object({
  domainId: z.number().int().positive().optional()
});

export async function POST(request: NextRequest) {
  try {
    const userId = await requireUserIdFromRequestCookie(request);
    const email = await getUserEmailById(userId);

    if (!email) {
      return NextResponse.json({ error: "User email not found" }, { status: 400 });
    }

    const parsed = bodySchema.safeParse(await request.json().catch(() => ({})));
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid payload" }, { status: 400 });
    }

    const targets: { id: number; domain: string }[] = [];

    if (parsed.data.domainId) {
      const domain = await getDomainByIdForUser(userId, parsed.data.domainId);
      if (!domain) {
        return NextResponse.json({ error: "Domain not found" }, { status: 404 });
      }
      targets.push({ id: domain.id, domain: domain.domain });
    } else {
      const domains = await listDomainsForUser(userId);
      domains.forEach((domain) => {
        targets.push({ id: domain.id, domain: domain.domain });
      });
    }

    if (targets.length === 0) {
      return NextResponse.json({ error: "No domains found to check" }, { status: 400 });
    }

    const results = await Promise.all(
      targets.map((target) =>
        runAndPersistCheck({
          domainId: target.id,
          domain: target.domain,
          alertEmail: email
        })
      )
    );

    return NextResponse.json({ checked: results.length, results });
  } catch (error) {
    if (error instanceof Error && error.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    return NextResponse.json({ error: "DNS check failed" }, { status: 500 });
  }
}
