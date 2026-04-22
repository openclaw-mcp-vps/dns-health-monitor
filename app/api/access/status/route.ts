import { z } from "zod";
import { NextRequest, NextResponse } from "next/server";
import { createAccessGrantForPaidEmail } from "@/lib/database";
import { sendAccessLinkEmail } from "@/lib/email-service";

export const runtime = "nodejs";

const schema = z.object({
  email: z.string().email()
});

export async function POST(request: NextRequest) {
  const parsed = schema.safeParse(await request.json().catch(() => ({})));

  if (!parsed.success) {
    return NextResponse.json({ error: "A valid email is required" }, { status: 400 });
  }

  const token = await createAccessGrantForPaidEmail(parsed.data.email);

  if (token) {
    const appBase = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
    const accessLink = `${appBase}/api/access/claim?token=${token}`;
    await sendAccessLinkEmail({ to: parsed.data.email, accessLink });
  }

  return NextResponse.json({
    message: "If this email has an active purchase, an access link was sent."
  });
}
