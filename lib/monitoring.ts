import type { Pool } from "pg";

import { runDnsCheck, type DnsCheckResult } from "@/lib/dns-checker";
import { sendDnsRegressionAlert } from "@/lib/email-alerts";

export type DomainTarget = {
  id: string;
  domain: string;
  alertEmail: string;
};

type PreviousCheckRow = {
  propagation_ok: boolean;
  mx_ok: boolean;
  spf_ok: boolean;
  dkim_ok: boolean;
  dmarc_ok: boolean;
};

const CHECK_MAPPING: Array<{ label: string; previousKey: keyof PreviousCheckRow; currentValue: (result: DnsCheckResult) => boolean }> = [
  {
    label: "propagation",
    previousKey: "propagation_ok",
    currentValue: (result) => result.propagation.ok
  },
  {
    label: "mx",
    previousKey: "mx_ok",
    currentValue: (result) => result.mx.ok
  },
  {
    label: "spf",
    previousKey: "spf_ok",
    currentValue: (result) => result.spf.ok
  },
  {
    label: "dkim",
    previousKey: "dkim_ok",
    currentValue: (result) => result.dkim.ok
  },
  {
    label: "dmarc",
    previousKey: "dmarc_ok",
    currentValue: (result) => result.dmarc.ok
  }
];

function findRegressions(previous: PreviousCheckRow | null, result: DnsCheckResult) {
  if (!previous) {
    return [] as string[];
  }

  const regressions: string[] = [];

  for (const check of CHECK_MAPPING) {
    if (previous[check.previousKey] && !check.currentValue(result)) {
      regressions.push(check.label);
    }
  }

  return regressions;
}

export async function runAndPersistDomainCheck(pool: Pool, domain: DomainTarget) {
  const previousResult = await pool.query<PreviousCheckRow>(
    `
      SELECT propagation_ok, mx_ok, spf_ok, dkim_ok, dmarc_ok
      FROM dns_checks
      WHERE domain_id = $1
      ORDER BY checked_at DESC
      LIMIT 1
    `,
    [domain.id]
  );

  const previous = previousResult.rows[0] ?? null;
  const result = await runDnsCheck(domain.domain);

  const insertResult = await pool.query<{ id: number }>(
    `
      INSERT INTO dns_checks (
        domain_id,
        propagation_ok,
        mx_ok,
        spf_ok,
        dkim_ok,
        dmarc_ok,
        overall_ok,
        details
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8::jsonb)
      RETURNING id
    `,
    [
      domain.id,
      result.propagation.ok,
      result.mx.ok,
      result.spf.ok,
      result.dkim.ok,
      result.dmarc.ok,
      result.overallOk,
      JSON.stringify(result)
    ]
  );

  await pool.query("UPDATE domains SET updated_at = NOW() WHERE id = $1", [domain.id]);

  const regressions = findRegressions(previous, result);
  let alertSent = false;
  let alertReason: string | null = null;

  if (regressions.length > 0) {
    const alertResult = await sendDnsRegressionAlert({
      to: domain.alertEmail,
      domain: domain.domain,
      regressions,
      result
    });

    alertSent = alertResult.sent;
    alertReason = alertResult.reason ?? null;

    if (alertResult.sent) {
      await pool.query(
        `
          INSERT INTO dns_alerts (domain_id, check_id, recipients, regressions)
          VALUES ($1, $2, $3, $4)
        `,
        [domain.id, insertResult.rows[0].id, domain.alertEmail, regressions]
      );
    }
  }

  return {
    result,
    regressions,
    alertSent,
    alertReason
  };
}
