import crypto from "node:crypto";

import { NextResponse } from "next/server";

import { withDb } from "@/lib/database";

export const runtime = "nodejs";

type LemonWebhookPayload = {
  meta?: {
    event_name?: string;
    custom_data?: {
      user_id?: string;
      domain_limit?: number;
    };
  };
  data?: {
    id?: string;
    attributes?: {
      status?: string;
      user_email?: string;
      customer_email?: string;
      email?: string;
      variant_name?: string;
      product_name?: string;
      custom_data?: {
        user_id?: string;
        domain_limit?: number;
      };
    };
  };
};

function secureCompare(left: string, right: string) {
  if (left.length !== right.length) {
    return false;
  }

  return crypto.timingSafeEqual(Buffer.from(left), Buffer.from(right));
}

function verifySignature(rawBody: string, signature: string | null) {
  const secret = process.env.LEMON_SQUEEZY_WEBHOOK_SECRET;

  if (!secret) {
    return true;
  }

  if (!signature) {
    return false;
  }

  const digest = crypto.createHmac("sha256", secret).update(rawBody).digest("hex");
  return secureCompare(digest, signature);
}

function inferStatus(eventName: string | undefined, webhookStatus: string | undefined) {
  const activeEvents = new Set([
    "order_created",
    "subscription_created",
    "subscription_payment_success",
    "subscription_resumed"
  ]);

  const inactiveEvents = new Set([
    "subscription_cancelled",
    "subscription_expired",
    "subscription_paused",
    "subscription_payment_failed"
  ]);

  if (eventName === "subscription_updated") {
    const normalized = (webhookStatus ?? "").toLowerCase();
    if (["active", "on_trial", "trialing", "past_due"].includes(normalized)) {
      return "active" as const;
    }
    return "inactive" as const;
  }

  if (eventName && activeEvents.has(eventName)) {
    return "active" as const;
  }

  if (eventName && inactiveEvents.has(eventName)) {
    return "inactive" as const;
  }

  return null;
}

export async function POST(request: Request) {
  const rawBody = await request.text();

  if (!verifySignature(rawBody, request.headers.get("x-signature"))) {
    return NextResponse.json({ error: "Invalid webhook signature." }, { status: 401 });
  }

  let payload: LemonWebhookPayload;

  try {
    payload = JSON.parse(rawBody) as LemonWebhookPayload;
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const eventName = payload.meta?.event_name;
  const attributes = payload.data?.attributes;
  const customData = payload.meta?.custom_data ?? attributes?.custom_data;

  const userId = customData?.user_id;
  const customerEmail =
    attributes?.user_email?.toLowerCase() ?? attributes?.customer_email?.toLowerCase() ?? attributes?.email?.toLowerCase() ?? null;

  const status = inferStatus(eventName, attributes?.status);

  if (!status) {
    return NextResponse.json({ ok: true, ignored: true, eventName });
  }

  const domainLimit = Number(customData?.domain_limit ?? 10);
  const planName = attributes?.variant_name ?? attributes?.product_name ?? "Starter 10 domains";
  const subscriptionId = payload.data?.id ?? null;

  await withDb(async (pool) => {
    if (customerEmail) {
      await pool.query(
        `
          INSERT INTO entitlements (
            customer_email,
            user_id,
            status,
            domain_limit,
            plan_name,
            subscription_id,
            source_event,
            updated_at
          )
          VALUES ($1, $2, $3, $4, $5, $6, $7, NOW())
          ON CONFLICT (customer_email)
          DO UPDATE SET
            user_id = COALESCE(EXCLUDED.user_id, entitlements.user_id),
            status = EXCLUDED.status,
            domain_limit = EXCLUDED.domain_limit,
            plan_name = EXCLUDED.plan_name,
            subscription_id = EXCLUDED.subscription_id,
            source_event = EXCLUDED.source_event,
            updated_at = NOW()
        `,
        [customerEmail, userId ?? null, status, Number.isNaN(domainLimit) ? 10 : domainLimit, planName, subscriptionId, eventName ?? "unknown"]
      );

      return;
    }

    if (userId) {
      await pool.query(
        `
          INSERT INTO entitlements (
            user_id,
            status,
            domain_limit,
            plan_name,
            subscription_id,
            source_event,
            updated_at
          )
          VALUES ($1, $2, $3, $4, $5, $6, NOW())
          ON CONFLICT (user_id)
          DO UPDATE SET
            status = EXCLUDED.status,
            domain_limit = EXCLUDED.domain_limit,
            plan_name = EXCLUDED.plan_name,
            subscription_id = EXCLUDED.subscription_id,
            source_event = EXCLUDED.source_event,
            updated_at = NOW()
        `,
        [userId, status, Number.isNaN(domainLimit) ? 10 : domainLimit, planName, subscriptionId, eventName ?? "unknown"]
      );
    }
  });

  return NextResponse.json({ ok: true });
}
