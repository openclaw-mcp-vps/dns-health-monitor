import { auth } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";
import { z } from "zod";

import {
  ACCESS_COOKIE_NAME,
  createAccessCookieValue,
  getActiveEntitlementByUserId,
  mapEntitlementByEmail
} from "@/lib/access";

export const runtime = "nodejs";

const bodySchema = z.object({
  email: z.string().email().optional().nullable()
});

export async function POST(request: Request) {
  const { userId } = await auth();

  if (!userId) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  const parsedBody = bodySchema.safeParse(await request.json().catch(() => ({})));

  if (!parsedBody.success) {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  await mapEntitlementByEmail(userId, parsedBody.data.email);

  const entitlement = await getActiveEntitlementByUserId(userId);

  if (!entitlement) {
    return NextResponse.json({ error: "No active purchase found for this account." }, { status: 403 });
  }

  const response = NextResponse.json({
    ok: true,
    domainLimit: entitlement.domain_limit,
    planName: entitlement.plan_name
  });

  response.cookies.set({
    name: ACCESS_COOKIE_NAME,
    value: createAccessCookieValue(userId),
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 30
  });

  return response;
}
