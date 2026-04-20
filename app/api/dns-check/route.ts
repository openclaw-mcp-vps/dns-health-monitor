import { NextResponse } from "next/server";
import { z } from "zod";

import { AccessError, requirePaidAccess } from "@/lib/access";
import { withDb } from "@/lib/database";
import { runAndPersistDomainCheck } from "@/lib/monitoring";

export const runtime = "nodejs";

const bodySchema = z.object({
  domainId: z.string().min(1)
});

function mapAccessError(error: unknown) {
  if (error instanceof AccessError) {
    return NextResponse.json({ error: error.message }, { status: error.status });
  }

  return NextResponse.json({ error: "Unexpected server error." }, { status: 500 });
}

export async function POST(request: Request) {
  try {
    const access = await requirePaidAccess();
    const parsed = bodySchema.safeParse(await request.json().catch(() => ({})));

    if (!parsed.success) {
      return NextResponse.json({ error: "Domain id is required." }, { status: 400 });
    }

    const checkSummary = await withDb(async (pool) => {
      const domainResult = await pool.query<{
        id: string;
        domain: string;
        alert_email: string;
      }>(
        `
          SELECT id, domain, alert_email
          FROM domains
          WHERE id = $1 AND user_id = $2
          LIMIT 1
        `,
        [parsed.data.domainId, access.userId]
      );

      const domain = domainResult.rows[0];

      if (!domain) {
        throw new AccessError(404, "Domain not found.");
      }

      return runAndPersistDomainCheck(pool, {
        id: domain.id,
        domain: domain.domain,
        alertEmail: domain.alert_email
      });
    });

    return NextResponse.json({
      ok: true,
      result: checkSummary.result,
      regressions: checkSummary.regressions,
      alertSent: checkSummary.alertSent,
      alertReason: checkSummary.alertReason
    });
  } catch (error) {
    return mapAccessError(error);
  }
}
