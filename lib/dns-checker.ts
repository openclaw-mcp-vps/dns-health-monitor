import dns from "node:dns/promises";

const { Resolver } = dns;

const PUBLIC_RESOLVERS = ["1.1.1.1", "8.8.8.8", "9.9.9.9", "208.67.222.222"];
const COMMON_DKIM_SELECTORS = ["default", "selector1", "selector2", "google", "k1", "mail"];

export type DnsCheckResult = {
  checkedAt: string;
  propagation: {
    ok: boolean;
    respondingResolvers: number;
    totalResolvers: number;
    resolverResults: Array<{ resolver: string; ok: boolean; answers: string[]; error?: string }>;
  };
  mx: {
    ok: boolean;
    records: Array<{ exchange: string; priority: number }>;
    error?: string;
  };
  spf: {
    ok: boolean;
    record: string | null;
    error?: string;
  };
  dkim: {
    ok: boolean;
    selector: string | null;
    record: string | null;
    triedSelectors: string[];
    error?: string;
  };
  dmarc: {
    ok: boolean;
    record: string | null;
    error?: string;
  };
  overallOk: boolean;
};

function flattenTxt(txtRecords: string[][]) {
  return txtRecords.map((entry) => entry.join(""));
}

async function checkPropagation(domain: string) {
  const results = await Promise.all(
    PUBLIC_RESOLVERS.map(async (resolverIp) => {
      const resolver = new Resolver();
      resolver.setServers([resolverIp]);

      try {
        const answers = await resolver.resolve4(domain);
        return {
          resolver: resolverIp,
          ok: answers.length > 0,
          answers
        };
      } catch (error) {
        return {
          resolver: resolverIp,
          ok: false,
          answers: [],
          error: error instanceof Error ? error.message : "Lookup failed"
        };
      }
    })
  );

  const respondingResolvers = results.filter((entry) => entry.ok).length;
  const ok = respondingResolvers >= Math.ceil(PUBLIC_RESOLVERS.length * 0.6);

  return {
    ok,
    respondingResolvers,
    totalResolvers: PUBLIC_RESOLVERS.length,
    resolverResults: results
  };
}

async function checkMx(domain: string) {
  try {
    const records = (await dns.resolveMx(domain))
      .map((entry) => ({ exchange: entry.exchange, priority: entry.priority }))
      .sort((a, b) => a.priority - b.priority);

    return {
      ok: records.length > 0,
      records
    };
  } catch (error) {
    return {
      ok: false,
      records: [],
      error: error instanceof Error ? error.message : "MX lookup failed"
    };
  }
}

async function checkSpf(domain: string) {
  try {
    const txtRecords = await dns.resolveTxt(domain);
    const record = flattenTxt(txtRecords).find((entry) => entry.toLowerCase().startsWith("v=spf1")) ?? null;

    return {
      ok: Boolean(record),
      record
    };
  } catch (error) {
    return {
      ok: false,
      record: null,
      error: error instanceof Error ? error.message : "SPF lookup failed"
    };
  }
}

async function checkDmarc(domain: string) {
  try {
    const txtRecords = await dns.resolveTxt(`_dmarc.${domain}`);
    const record =
      flattenTxt(txtRecords).find((entry) => entry.toLowerCase().startsWith("v=dmarc1")) ?? null;

    return {
      ok: Boolean(record),
      record
    };
  } catch (error) {
    return {
      ok: false,
      record: null,
      error: error instanceof Error ? error.message : "DMARC lookup failed"
    };
  }
}

async function checkDkim(domain: string) {
  for (const selector of COMMON_DKIM_SELECTORS) {
    try {
      const txtRecords = await dns.resolveTxt(`${selector}._domainkey.${domain}`);
      const record =
        flattenTxt(txtRecords).find((entry) => entry.toLowerCase().includes("v=dkim1")) ?? null;

      if (record) {
        return {
          ok: true,
          selector,
          record,
          triedSelectors: COMMON_DKIM_SELECTORS
        };
      }
    } catch {
      // Continue to next selector.
    }
  }

  return {
    ok: false,
    selector: null,
    record: null,
    triedSelectors: COMMON_DKIM_SELECTORS,
    error: "No DKIM TXT record found on common selectors"
  };
}

export async function runDnsCheck(domain: string): Promise<DnsCheckResult> {
  const [propagation, mx, spf, dkim, dmarc] = await Promise.all([
    checkPropagation(domain),
    checkMx(domain),
    checkSpf(domain),
    checkDkim(domain),
    checkDmarc(domain)
  ]);

  const overallOk = propagation.ok && mx.ok && spf.ok && dkim.ok && dmarc.ok;

  return {
    checkedAt: new Date().toISOString(),
    propagation,
    mx,
    spf,
    dkim,
    dmarc,
    overallOk
  };
}
