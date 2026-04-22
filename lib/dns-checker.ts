import { Resolver } from "node:dns/promises";

const PUBLIC_RESOLVERS = ["1.1.1.1", "8.8.8.8", "9.9.9.9", "208.67.222.222"];
const COMMON_DKIM_SELECTORS = ["default", "google", "selector1", "selector2", "k1"];

export type CheckStatus = "healthy" | "degraded" | "failed";

export interface DnsCheckResult {
  status: CheckStatus;
  propagationOk: boolean;
  mxOk: boolean;
  spfOk: boolean;
  dkimOk: boolean;
  dmarcOk: boolean;
  propagationDetails: Record<string, { ok: boolean; records: string[]; error?: string }>;
  mxRecords: string[];
  spfRecord: string | null;
  dkimRecords: Record<string, string[]>;
  dmarcRecord: string | null;
  error: string | null;
}

function flattenTxtRecords(records: string[][]): string[] {
  return records.map((parts) => parts.join(""));
}

function computeStatus(flags: boolean[]): CheckStatus {
  const passed = flags.filter(Boolean).length;

  if (passed === flags.length) {
    return "healthy";
  }

  if (passed >= 2) {
    return "degraded";
  }

  return "failed";
}

async function resolveAFromServer(domain: string, server: string): Promise<{ ok: boolean; records: string[]; error?: string }> {
  const resolver = new Resolver();
  resolver.setServers([server]);

  try {
    const aRecords = await resolver.resolve4(domain);
    const aaaaRecords = await resolver.resolve6(domain).catch(() => [] as string[]);
    const records = [...aRecords, ...aaaaRecords];

    return { ok: records.length > 0, records };
  } catch (error) {
    return {
      ok: false,
      records: [],
      error: error instanceof Error ? error.message : "Unknown resolver failure"
    };
  }
}

export async function runDnsCheck(domain: string): Promise<DnsCheckResult> {
  const normalizedDomain = domain.trim().toLowerCase();
  const systemResolver = new Resolver();

  try {
    const propagationPairs = await Promise.all(
      PUBLIC_RESOLVERS.map(async (server) => [server, await resolveAFromServer(normalizedDomain, server)] as const)
    );
    const propagationDetails = Object.fromEntries(propagationPairs);
    const resolverSuccessCount = Object.values(propagationDetails).filter((entry) => entry.ok).length;
    const propagationOk = resolverSuccessCount >= 3;

    const mxRecordsRaw = await systemResolver.resolveMx(normalizedDomain).catch(() => []);
    const mxRecords = mxRecordsRaw.map((entry) => `${entry.priority} ${entry.exchange}`).sort();
    const mxOk = mxRecords.length > 0;

    const txtRoot = await systemResolver.resolveTxt(normalizedDomain).catch(() => []);
    const flatRootTxt = flattenTxtRecords(txtRoot);
    const spfRecord = flatRootTxt.find((record) => record.toLowerCase().startsWith("v=spf1")) ?? null;
    const spfOk = Boolean(spfRecord);

    const dmarcTxt = await systemResolver.resolveTxt(`_dmarc.${normalizedDomain}`).catch(() => []);
    const flatDmarcTxt = flattenTxtRecords(dmarcTxt);
    const dmarcRecord = flatDmarcTxt.find((record) => record.toLowerCase().startsWith("v=dmarc1")) ?? null;
    const dmarcOk = Boolean(dmarcRecord);

    const dkimRecords: Record<string, string[]> = {};
    let dkimOk = false;

    await Promise.all(
      COMMON_DKIM_SELECTORS.map(async (selector) => {
        const host = `${selector}._domainkey.${normalizedDomain}`;

        const txtMatches = flattenTxtRecords(await systemResolver.resolveTxt(host).catch(() => []));
        const cnameMatches = await systemResolver.resolveCname(host).catch(() => [] as string[]);

        const matched = [...txtMatches, ...cnameMatches];
        if (matched.length > 0) {
          dkimRecords[selector] = matched;
          dkimOk = true;
        }
      })
    );

    const status = computeStatus([propagationOk, mxOk, spfOk, dkimOk, dmarcOk]);

    return {
      status,
      propagationOk,
      mxOk,
      spfOk,
      dkimOk,
      dmarcOk,
      propagationDetails,
      mxRecords,
      spfRecord,
      dkimRecords,
      dmarcRecord,
      error: null
    };
  } catch (error) {
    return {
      status: "failed",
      propagationOk: false,
      mxOk: false,
      spfOk: false,
      dkimOk: false,
      dmarcOk: false,
      propagationDetails: {},
      mxRecords: [],
      spfRecord: null,
      dkimRecords: {},
      dmarcRecord: null,
      error: error instanceof Error ? error.message : "DNS check failed"
    };
  }
}
