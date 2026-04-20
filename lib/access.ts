import crypto from "node:crypto";

import { auth } from "@clerk/nextjs/server";
import { cookies } from "next/headers";

import { withDb } from "@/lib/database";

export const ACCESS_COOKIE_NAME = "dhm_access";
const ACCESS_COOKIE_TTL_SECONDS = 60 * 60 * 24 * 30;

export class AccessError extends Error {
  status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

function getCookieSecret() {
  return (
    process.env.PAYWALL_COOKIE_SECRET ??
    process.env.LEMON_SQUEEZY_WEBHOOK_SECRET ??
    "development-secret-change-me"
  );
}

function sign(payloadBase64: string) {
  return crypto.createHmac("sha256", getCookieSecret()).update(payloadBase64).digest("base64url");
}

export function createAccessCookieValue(userId: string) {
  const expiresAt = Math.floor(Date.now() / 1000) + ACCESS_COOKIE_TTL_SECONDS;
  const payload = Buffer.from(
    JSON.stringify({
      userId,
      expiresAt
    })
  ).toString("base64url");

  return `${payload}.${sign(payload)}`;
}

export function isAccessCookieValid(cookieValue: string, expectedUserId: string) {
  const [payload, signature] = cookieValue.split(".");

  if (!payload || !signature) {
    return false;
  }

  const expectedSignature = sign(payload);

  if (expectedSignature.length !== signature.length) {
    return false;
  }

  const validSignature = crypto.timingSafeEqual(Buffer.from(expectedSignature), Buffer.from(signature));

  if (!validSignature) {
    return false;
  }

  try {
    const parsed = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as {
      userId: string;
      expiresAt: number;
    };

    if (!parsed.userId || !parsed.expiresAt) {
      return false;
    }

    if (parsed.userId !== expectedUserId) {
      return false;
    }

    return parsed.expiresAt > Math.floor(Date.now() / 1000);
  } catch {
    return false;
  }
}

export async function getActiveEntitlementByUserId(userId: string) {
  return withDb(async (pool) => {
    const result = await pool.query<{
      domain_limit: number;
      plan_name: string | null;
      status: string;
    }>(
      `
        SELECT domain_limit, plan_name, status
        FROM entitlements
        WHERE user_id = $1 AND status = 'active'
        ORDER BY updated_at DESC
        LIMIT 1
      `,
      [userId]
    );

    return result.rows[0] ?? null;
  });
}

export async function mapEntitlementByEmail(userId: string, email?: string | null) {
  if (!email) {
    return;
  }

  await withDb(async (pool) => {
    await pool.query(
      `
        UPDATE entitlements
        SET user_id = $1,
            updated_at = NOW()
        WHERE LOWER(customer_email) = LOWER($2)
          AND (user_id IS NULL OR user_id = $1)
      `,
      [userId, email]
    );
  });
}

export async function requirePaidAccess() {
  const { userId } = await auth();

  if (!userId) {
    throw new AccessError(401, "Authentication required.");
  }

  const cookieStore = await cookies();
  const cookieValue = cookieStore.get(ACCESS_COOKIE_NAME)?.value;

  if (!cookieValue || !isAccessCookieValid(cookieValue, userId)) {
    throw new AccessError(402, "Active subscription required.");
  }

  const entitlement = await getActiveEntitlementByUserId(userId);

  if (!entitlement) {
    throw new AccessError(402, "No active subscription found for this account.");
  }

  return {
    userId,
    domainLimit: entitlement.domain_limit,
    planName: entitlement.plan_name
  };
}
