import { randomUUID } from "node:crypto";

import { NextResponse } from "next/server";
import { z } from "zod";

import { AccessError, requirePaidAccess } from "@/lib/access";
import { withDb } from "@/lib/database";
import { runAndPersistDomainCheck } from "@/lib/monitoring";

export const runtime = "nodejs";

const domainPattern = /^(?!-)(?:[a-z0-9-]{1,63}\.)+[a-z]{2,63}$/i;

const createDomainSchema = z.object({
  domain: z.string().min(3).max(255),
  alertEmail: z.string().email()
});

const deleteDomainSchema = z.object({
  domainId: z.string().min(1)
});

function normalizeDomain(value: string) {
  return value
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, "")
    .replace(/\/.+$/, "")
    .replace(/\.$/, "");
}

function mapAccessError(error: unknown) {
  if (error instanceof AccessError) {
    return NextResponse.json({ error: error.message }, { status: error.status });
  }

  return NextResponse.json({ error: "Unexpected server error." }, { status: 500 });
}

export async function GET() {
  try {
    const access = await requirePaidAccess();

    const payload = await withDb(async (pool) => {
      const domainsResult = await pool.query<{
        id: string;
        domain: string;
        alert_email: string;
        created_at: string;
        checked_at: string | null;
        propagation_ok: boolean | null;
        mx_ok: boolean | null;
        spf_ok: boolean | null;
        dkim_ok: boolean | null;
        dmarc_ok: boolean | null;
        overall_ok: boolean | null;
      }>(
        `
          SELECT d.id,
                 d.domain,
                 d.alert_email,
                 d.created_at,
                 c.checked_at,
                 c.propagation_ok,
                 c.mx_ok,
                 c.spf_ok,
                 c.dkim_ok,
                 c.dmarc_ok,
                 c.overall_ok
          FROM domains d
          LEFT JOIN LATERAL (
            SELECT checked_at, propagation_ok, mx_ok, spf_ok, dkim_ok, dmarc_ok, overall_ok
            FROM dns_checks
            WHERE domain_id = d.id
            ORDER BY checked_at DESC
            LIMIT 1
          ) c ON TRUE
          WHERE d.user_id = $1
          ORDER BY d.created_at DESC
        `,
        [access.userId]
      );

      const domainIds = domainsResult.rows.map((row: { id: string }) => row.id);

      const historyResult =
        domainIds.length > 0
          ? await pool.query<{
              domain_id: string;
              checked_at: string;
              overall_ok: boolean;
            }>(
              `
                SELECT domain_id, checked_at, overall_ok
                FROM dns_checks
                WHERE domain_id = ANY($1::text[])
                ORDER BY checked_at DESC
              `,
              [domainIds]
            )
          : { rows: [] as Array<{ domain_id: string; checked_at: string; overall_ok: boolean }> };

      const historyMap = new Map<string, Array<{ checkedAt: string; overallOk: boolean }>>();

      for (const row of historyResult.rows as Array<{
        domain_id: string;
        checked_at: string;
        overall_ok: boolean;
      }>) {
        const existing = historyMap.get(row.domain_id) ?? [];
        if (existing.length < 24) {
          existing.push({
            checkedAt: row.checked_at,
            overallOk: row.overall_ok
          });
          historyMap.set(row.domain_id, existing);
        }
      }

      return domainsResult.rows.map((row: {
        id: string;
        domain: string;
        alert_email: string;
        created_at: string;
        checked_at: string | null;
        propagation_ok: boolean | null;
        mx_ok: boolean | null;
        spf_ok: boolean | null;
        dkim_ok: boolean | null;
        dmarc_ok: boolean | null;
        overall_ok: boolean | null;
      }) => ({
        id: row.id,
        domain: row.domain,
        alertEmail: row.alert_email,
        createdAt: row.created_at,
        latestCheck: row.checked_at
          ? {
              checkedAt: row.checked_at,
              propagationOk: row.propagation_ok ?? false,
              mxOk: row.mx_ok ?? false,
              spfOk: row.spf_ok ?? false,
              dkimOk: row.dkim_ok ?? false,
              dmarcOk: row.dmarc_ok ?? false,
              overallOk: row.overall_ok ?? false
            }
          : null,
        history: (historyMap.get(row.id) ?? []).reverse()
      }));
    });

    return NextResponse.json({ domains: payload });
  } catch (error) {
    return mapAccessError(error);
  }
}

export async function POST(request: Request) {
  try {
    const access = await requirePaidAccess();
    const parsed = createDomainSchema.safeParse(await request.json().catch(() => ({})));

    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid domain payload." }, { status: 400 });
    }

    const domain = normalizeDomain(parsed.data.domain);

    if (!domainPattern.test(domain)) {
      return NextResponse.json({ error: "Domain format is invalid." }, { status: 400 });
    }

    const domainId = randomUUID();

    await withDb(async (pool) => {
      const domainCountResult = await pool.query<{ count: string }>(
        `SELECT COUNT(*)::text AS count FROM domains WHERE user_id = $1`,
        [access.userId]
      );

      const currentCount = Number(domainCountResult.rows[0]?.count ?? "0");

      if (currentCount >= access.domainLimit) {
        throw new AccessError(
          402,
          `Domain limit reached for your plan (${access.domainLimit} domains). Remove one or upgrade slots.`
        );
      }

      await pool.query(
        `
          INSERT INTO domains (id, user_id, domain, alert_email)
          VALUES ($1, $2, $3, $4)
        `,
        [domainId, access.userId, domain, parsed.data.alertEmail.toLowerCase()]
      );

      await runAndPersistDomainCheck(pool, {
        id: domainId,
        domain,
        alertEmail: parsed.data.alertEmail.toLowerCase()
      });
    });

    return NextResponse.json({ ok: true, domainId });
  } catch (error) {
    if ((error as { code?: string }).code === "23505") {
      return NextResponse.json({ error: "That domain is already being monitored." }, { status: 409 });
    }

    return mapAccessError(error);
  }
}

export async function DELETE(request: Request) {
  try {
    const access = await requirePaidAccess();
    const parsed = deleteDomainSchema.safeParse(await request.json().catch(() => ({})));

    if (!parsed.success) {
      return NextResponse.json({ error: "Domain id is required." }, { status: 400 });
    }

    const result = await withDb(async (pool) => {
      return pool.query(
        `
          DELETE FROM domains
          WHERE id = $1 AND user_id = $2
        `,
        [parsed.data.domainId, access.userId]
      );
    });

    if (result.rowCount === 0) {
      return NextResponse.json({ error: "Domain not found." }, { status: 404 });
    }

    return NextResponse.json({ ok: true });
  } catch (error) {
    return mapAccessError(error);
  }
}
