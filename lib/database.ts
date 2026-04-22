import crypto from "node:crypto";
import { Pool } from "pg";

const databaseUrl = process.env.DATABASE_URL;

const pool = new Pool({
  connectionString: databaseUrl,
  ssl:
    databaseUrl && (databaseUrl.includes("localhost") || databaseUrl.includes("127.0.0.1"))
      ? false
      : databaseUrl
        ? { rejectUnauthorized: false }
        : undefined
});

let initPromise: Promise<void> | null = null;

export interface DomainWithLatestCheck {
  id: number;
  domain: string;
  active: boolean;
  createdAt: string;
  latestCheck: {
    id: number;
    checkedAt: string;
    status: "healthy" | "degraded" | "failed";
    propagationOk: boolean;
    mxOk: boolean;
    spfOk: boolean;
    dkimOk: boolean;
    dmarcOk: boolean;
    error: string | null;
  } | null;
}

const SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS users (
  id SERIAL PRIMARY KEY,
  email TEXT UNIQUE NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS access_grants (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash TEXT UNIQUE NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS purchases (
  id SERIAL PRIMARY KEY,
  email TEXT UNIQUE NOT NULL,
  stripe_session_id TEXT,
  paid_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS domains (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  domain TEXT NOT NULL,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(user_id, domain)
);

CREATE TABLE IF NOT EXISTS dns_checks (
  id SERIAL PRIMARY KEY,
  domain_id INTEGER NOT NULL REFERENCES domains(id) ON DELETE CASCADE,
  checked_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  status TEXT NOT NULL,
  propagation_ok BOOLEAN NOT NULL,
  mx_ok BOOLEAN NOT NULL,
  spf_ok BOOLEAN NOT NULL,
  dkim_ok BOOLEAN NOT NULL,
  dmarc_ok BOOLEAN NOT NULL,
  propagation_details JSONB NOT NULL,
  mx_records TEXT[] NOT NULL,
  spf_record TEXT,
  dkim_records JSONB NOT NULL,
  dmarc_record TEXT,
  error TEXT
);

CREATE TABLE IF NOT EXISTS alerts (
  id SERIAL PRIMARY KEY,
  domain_id INTEGER NOT NULL REFERENCES domains(id) ON DELETE CASCADE,
  dns_check_id INTEGER NOT NULL REFERENCES dns_checks(id) ON DELETE CASCADE,
  level TEXT NOT NULL,
  message TEXT NOT NULL,
  sent_to TEXT NOT NULL,
  sent_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_domains_user_id ON domains(user_id);
CREATE INDEX IF NOT EXISTS idx_dns_checks_domain_id_checked_at ON dns_checks(domain_id, checked_at DESC);
`;

export async function ensureDatabase(): Promise<void> {
  if (!initPromise) {
    initPromise = pool.query(SCHEMA_SQL).then(() => undefined);
  }
  return initPromise;
}

export function hashToken(token: string): string {
  return crypto.createHash("sha256").update(token).digest("hex");
}

export function createAccessToken(): string {
  return crypto.randomBytes(32).toString("hex");
}

export async function markPurchasePaid(email: string, stripeSessionId: string | null): Promise<number> {
  await ensureDatabase();
  const normalizedEmail = email.trim().toLowerCase();

  const user = await pool.query<{ id: number }>(
    `INSERT INTO users (email)
     VALUES ($1)
     ON CONFLICT (email) DO UPDATE SET email = EXCLUDED.email
     RETURNING id`,
    [normalizedEmail]
  );

  await pool.query(
    `INSERT INTO purchases (email, stripe_session_id, paid_at)
     VALUES ($1, $2, NOW())
     ON CONFLICT (email) DO UPDATE
       SET stripe_session_id = EXCLUDED.stripe_session_id,
           paid_at = NOW()`,
    [normalizedEmail, stripeSessionId]
  );

  return user.rows[0].id;
}

export async function createAccessGrant(userId: number, daysValid = 30): Promise<string> {
  await ensureDatabase();
  const token = createAccessToken();
  const tokenHash = hashToken(token);

  await pool.query(
    `INSERT INTO access_grants (user_id, token_hash, expires_at)
     VALUES ($1, $2, NOW() + ($3 * INTERVAL '1 day'))`,
    [userId, tokenHash, daysValid]
  );

  return token;
}

export async function getUserIdFromAccessToken(token: string | undefined): Promise<number | null> {
  if (!token) {
    return null;
  }

  await ensureDatabase();
  const tokenHash = hashToken(token);

  const result = await pool.query<{ user_id: number }>(
    `SELECT user_id
     FROM access_grants
     WHERE token_hash = $1
       AND expires_at > NOW()
     ORDER BY expires_at DESC
     LIMIT 1`,
    [tokenHash]
  );

  return result.rows[0]?.user_id ?? null;
}

export async function createAccessGrantForPaidEmail(email: string): Promise<string | null> {
  await ensureDatabase();
  const normalizedEmail = email.trim().toLowerCase();

  const paid = await pool.query<{ exists: boolean }>(
    `SELECT EXISTS (SELECT 1 FROM purchases WHERE email = $1) AS exists`,
    [normalizedEmail]
  );

  if (!paid.rows[0]?.exists) {
    return null;
  }

  const user = await pool.query<{ id: number }>(`SELECT id FROM users WHERE email = $1 LIMIT 1`, [normalizedEmail]);

  if (!user.rows[0]) {
    return null;
  }

  return createAccessGrant(user.rows[0].id, 30);
}

export async function listDomainsForUser(userId: number): Promise<DomainWithLatestCheck[]> {
  await ensureDatabase();

  const result = await pool.query<{
    id: number;
    domain: string;
    active: boolean;
    created_at: string;
    check_id: number | null;
    checked_at: string | null;
    status: "healthy" | "degraded" | "failed" | null;
    propagation_ok: boolean | null;
    mx_ok: boolean | null;
    spf_ok: boolean | null;
    dkim_ok: boolean | null;
    dmarc_ok: boolean | null;
    error: string | null;
  }>(
    `SELECT d.id,
            d.domain,
            d.active,
            d.created_at,
            c.id AS check_id,
            c.checked_at,
            c.status,
            c.propagation_ok,
            c.mx_ok,
            c.spf_ok,
            c.dkim_ok,
            c.dmarc_ok,
            c.error
       FROM domains d
  LEFT JOIN LATERAL (
         SELECT *
           FROM dns_checks
          WHERE domain_id = d.id
          ORDER BY checked_at DESC
          LIMIT 1
       ) c ON TRUE
      WHERE d.user_id = $1
      ORDER BY d.created_at DESC`,
    [userId]
  );

  return result.rows.map((row) => ({
    id: row.id,
    domain: row.domain,
    active: row.active,
    createdAt: row.created_at,
    latestCheck: row.check_id
      ? {
          id: row.check_id,
          checkedAt: row.checked_at ?? new Date(0).toISOString(),
          status: row.status ?? "failed",
          propagationOk: Boolean(row.propagation_ok),
          mxOk: Boolean(row.mx_ok),
          spfOk: Boolean(row.spf_ok),
          dkimOk: Boolean(row.dkim_ok),
          dmarcOk: Boolean(row.dmarc_ok),
          error: row.error
        }
      : null
  }));
}

export async function listDomainHistory(domainId: number, limit = 40): Promise<
  {
    id: number;
    checkedAt: string;
    status: "healthy" | "degraded" | "failed";
    propagationOk: boolean;
    mxOk: boolean;
    spfOk: boolean;
    dkimOk: boolean;
    dmarcOk: boolean;
  }[]
> {
  await ensureDatabase();

  const result = await pool.query<{
    id: number;
    checked_at: string;
    status: "healthy" | "degraded" | "failed";
    propagation_ok: boolean;
    mx_ok: boolean;
    spf_ok: boolean;
    dkim_ok: boolean;
    dmarc_ok: boolean;
  }>(
    `SELECT id,
            checked_at,
            status,
            propagation_ok,
            mx_ok,
            spf_ok,
            dkim_ok,
            dmarc_ok
       FROM dns_checks
      WHERE domain_id = $1
      ORDER BY checked_at DESC
      LIMIT $2`,
    [domainId, limit]
  );

  return result.rows.map((row) => ({
    id: row.id,
    checkedAt: row.checked_at,
    status: row.status,
    propagationOk: row.propagation_ok,
    mxOk: row.mx_ok,
    spfOk: row.spf_ok,
    dkimOk: row.dkim_ok,
    dmarcOk: row.dmarc_ok
  }));
}

export async function addDomainForUser(userId: number, domain: string): Promise<number> {
  await ensureDatabase();
  const normalized = domain.trim().toLowerCase();

  const result = await pool.query<{ id: number }>(
    `INSERT INTO domains (user_id, domain)
     VALUES ($1, $2)
     ON CONFLICT (user_id, domain) DO UPDATE SET updated_at = NOW()
     RETURNING id`,
    [userId, normalized]
  );

  return result.rows[0].id;
}

export async function removeDomainForUser(userId: number, domainId: number): Promise<void> {
  await ensureDatabase();
  await pool.query(`DELETE FROM domains WHERE id = $1 AND user_id = $2`, [domainId, userId]);
}

export async function getDomainByIdForUser(userId: number, domainId: number): Promise<{ id: number; domain: string } | null> {
  await ensureDatabase();

  const result = await pool.query<{ id: number; domain: string }>(
    `SELECT id, domain
       FROM domains
      WHERE id = $1
        AND user_id = $2
      LIMIT 1`,
    [domainId, userId]
  );

  return result.rows[0] ?? null;
}

export interface StoredDnsCheckInput {
  domainId: number;
  status: "healthy" | "degraded" | "failed";
  propagationOk: boolean;
  mxOk: boolean;
  spfOk: boolean;
  dkimOk: boolean;
  dmarcOk: boolean;
  propagationDetails: unknown;
  mxRecords: string[];
  spfRecord: string | null;
  dkimRecords: unknown;
  dmarcRecord: string | null;
  error: string | null;
}

export async function getLastCheckStatus(domainId: number): Promise<"healthy" | "degraded" | "failed" | null> {
  await ensureDatabase();

  const result = await pool.query<{ status: "healthy" | "degraded" | "failed" }>(
    `SELECT status
       FROM dns_checks
      WHERE domain_id = $1
      ORDER BY checked_at DESC
      LIMIT 1`,
    [domainId]
  );

  return result.rows[0]?.status ?? null;
}

export async function storeDnsCheck(input: StoredDnsCheckInput): Promise<number> {
  await ensureDatabase();

  const result = await pool.query<{ id: number }>(
    `INSERT INTO dns_checks (
      domain_id,
      status,
      propagation_ok,
      mx_ok,
      spf_ok,
      dkim_ok,
      dmarc_ok,
      propagation_details,
      mx_records,
      spf_record,
      dkim_records,
      dmarc_record,
      error
    ) VALUES (
      $1, $2, $3, $4, $5, $6, $7,
      $8::jsonb,
      $9,
      $10,
      $11::jsonb,
      $12,
      $13
    )
    RETURNING id`,
    [
      input.domainId,
      input.status,
      input.propagationOk,
      input.mxOk,
      input.spfOk,
      input.dkimOk,
      input.dmarcOk,
      JSON.stringify(input.propagationDetails),
      input.mxRecords,
      input.spfRecord,
      JSON.stringify(input.dkimRecords),
      input.dmarcRecord,
      input.error
    ]
  );

  return result.rows[0].id;
}

export async function getUserEmailById(userId: number): Promise<string | null> {
  await ensureDatabase();
  const result = await pool.query<{ email: string }>(`SELECT email FROM users WHERE id = $1 LIMIT 1`, [userId]);
  return result.rows[0]?.email ?? null;
}

export async function getDomainsWithOwners(): Promise<
  {
    domainId: number;
    domain: string;
    userId: number;
    email: string;
  }[]
> {
  await ensureDatabase();

  const result = await pool.query<{
    domain_id: number;
    domain: string;
    user_id: number;
    email: string;
  }>(
    `SELECT d.id AS domain_id, d.domain, d.user_id, u.email
       FROM domains d
       JOIN users u ON u.id = d.user_id
      WHERE d.active = TRUE
      ORDER BY d.id ASC`
  );

  return result.rows.map((row) => ({
    domainId: row.domain_id,
    domain: row.domain,
    userId: row.user_id,
    email: row.email
  }));
}

export async function storeAlert(domainId: number, dnsCheckId: number, level: string, message: string, sentTo: string): Promise<void> {
  await ensureDatabase();
  await pool.query(
    `INSERT INTO alerts (domain_id, dns_check_id, level, message, sent_to)
     VALUES ($1, $2, $3, $4, $5)`,
    [domainId, dnsCheckId, level, message, sentTo]
  );
}
