import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { createAccessGrant, markPurchasePaid } from "@/lib/database";
import { sendAccessLinkEmail } from "@/lib/email-service";

function verifyStripeSignature(payload: string, signatureHeader: string, webhookSecret: string): boolean {
  const fields = Object.fromEntries(
    signatureHeader.split(",").map((part) => {
      const [key, value] = part.split("=");
      return [key, value];
    })
  ) as Record<string, string | undefined>;

  const timestamp = fields.t;
  const receivedV1 = fields.v1;

  if (!timestamp || !receivedV1) {
    return false;
  }

  const signedPayload = `${timestamp}.${payload}`;
  const expectedV1 = crypto.createHmac("sha256", webhookSecret).update(signedPayload).digest("hex");

  try {
    return crypto.timingSafeEqual(Buffer.from(expectedV1), Buffer.from(receivedV1));
  } catch {
    return false;
  }
}

interface StripeCheckoutSessionCompletedEvent {
  type: "checkout.session.completed";
  data: {
    object: {
      id?: string;
      customer_details?: {
        email?: string;
      };
    };
  };
}

export async function handleStripeWebhook(request: NextRequest): Promise<NextResponse> {
  const signature = request.headers.get("stripe-signature");
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;

  if (!signature || !webhookSecret) {
    return NextResponse.json({ error: "Webhook secret or signature missing" }, { status: 400 });
  }

  const body = await request.text();

  if (!verifyStripeSignature(body, signature, webhookSecret)) {
    return NextResponse.json({ error: "Invalid webhook signature" }, { status: 400 });
  }

  const event = JSON.parse(body) as StripeCheckoutSessionCompletedEvent | { type: string };

  if (event.type === "checkout.session.completed") {
    const session = (event as StripeCheckoutSessionCompletedEvent).data.object;
    const email = session.customer_details?.email;

    if (email) {
      const userId = await markPurchasePaid(email, session.id ?? null);
      const token = await createAccessGrant(userId, 30);
      const appBase = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
      const accessLink = `${appBase}/api/access/claim?token=${token}`;
      await sendAccessLinkEmail({ to: email, accessLink });
    }
  }

  return NextResponse.json({ received: true });
}
