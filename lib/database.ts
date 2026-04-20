import { Pool } from "pg";

let pool: Pool | null = null;
let schemaReady: Promise<void> | null = null;

function getDatabaseUrl() {
  const value = process.env.DATABASE_URL;
  if (!value) {
    throw new Error("DATABASE_URL is not set.");
  }
  return value;
}

function getPool() {
  if (!pool) {
    pool = new Pool({
      connectionString: getDatabaseUrl(),
      ssl: process.env.NODE_ENV === "production" ? { rejectUnauthorized: false } : undefined
    });
  }
  return pool;
}

async function ensureSchema() {
  const client = getPool();

  await client.query(`
    CREATE TABLE IF NOT EXISTS entitlements (
      id BIGSERIAL PRIMARY KEY,
      user_id TEXT UNIQUE,
      customer_email TEXT UNIQUE,
      status TEXT NOT NULL DEFAULT 'inactive',
      domain_limit INTEGER NOT NULL DEFAULT 0,
      plan_name TEXT,
      subscription_id TEXT,
      source_event TEXT,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE INDEX IF NOT EXISTS idx_entitlements_status ON entitlements(status);

    CREATE TABLE IF NOT EXISTS domains (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      domain TEXT NOT NULL,
      alert_email TEXT NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      UNIQUE(user_id, domain)
    );

    CREATE INDEX IF NOT EXISTS idx_domains_user_id ON domains(user_id);

    CREATE TABLE IF NOT EXISTS dns_checks (
      id BIGSERIAL PRIMARY KEY,
      domain_id TEXT NOT NULL REFERENCES domains(id) ON DELETE CASCADE,
      checked_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      propagation_ok BOOLEAN NOT NULL,
      mx_ok BOOLEAN NOT NULL,
      spf_ok BOOLEAN NOT NULL,
      dkim_ok BOOLEAN NOT NULL,
      dmarc_ok BOOLEAN NOT NULL,
      overall_ok BOOLEAN NOT NULL,
      details JSONB NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_dns_checks_domain_checked_at ON dns_checks(domain_id, checked_at DESC);

    CREATE TABLE IF NOT EXISTS dns_alerts (
      id BIGSERIAL PRIMARY KEY,
      domain_id TEXT NOT NULL REFERENCES domains(id) ON DELETE CASCADE,
      check_id BIGINT NOT NULL REFERENCES dns_checks(id) ON DELETE CASCADE,
      recipients TEXT NOT NULL,
      regressions TEXT[] NOT NULL,
      sent_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE INDEX IF NOT EXISTS idx_dns_alerts_domain_id ON dns_alerts(domain_id);
  `);
}

export async function withDb<T>(executor: (pool: Pool) => Promise<T>) {
  if (!schemaReady) {
    schemaReady = ensureSchema();
  }

  await schemaReady;
  return executor(getPool());
}
