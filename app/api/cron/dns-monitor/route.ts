import { headers } from "next/headers";
import { NextResponse } from "next/server";

import { withDb } from "@/lib/database";
import { runAndPersistDomainCheck } from "@/lib/monitoring";

export const runtime = "nodejs";

export async function GET() {
  const expectedSecret = process.env.CRON_SECRET;

  if (expectedSecret) {
    const headerStore = await headers();
    const authHeader = headerStore.get("authorization");

    if (authHeader !== `Bearer ${expectedSecret}`) {
      return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
    }
  }

  const summary = await withDb(async (pool) => {
    const domainsResult = await pool.query<{
      id: string;
      domain: string;
      alert_email: string;
    }>(`SELECT id, domain, alert_email FROM domains ORDER BY created_at ASC`);

    let total = 0;
    let healthy = 0;
    let failing = 0;
    let regressions = 0;
    let alertsSent = 0;

    for (const domain of domainsResult.rows) {
      total += 1;
      const check = await runAndPersistDomainCheck(pool, {
        id: domain.id,
        domain: domain.domain,
        alertEmail: domain.alert_email
      });

      if (check.result.overallOk) {
        healthy += 1;
      } else {
        failing += 1;
      }

      regressions += check.regressions.length;
      if (check.alertSent) {
        alertsSent += 1;
      }
    }

    return {
      total,
      healthy,
      failing,
      regressions,
      alertsSent
    };
  });

  return NextResponse.json({
    ok: true,
    checkedAt: new Date().toISOString(),
    ...summary
  });
}
