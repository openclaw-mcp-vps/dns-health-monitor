import { Badge } from "@/components/ui/badge";

export interface DomainCheckSnapshot {
  status: "healthy" | "degraded" | "failed";
  checkedAt: string;
  propagationOk: boolean;
  mxOk: boolean;
  spfOk: boolean;
  dkimOk: boolean;
  dmarcOk: boolean;
  error: string | null;
}

function formatCheckResult(ok: boolean): string {
  return ok ? "Pass" : "Fail";
}

export function DnsStatusCard({ latestCheck }: { latestCheck: DomainCheckSnapshot | null }) {
  if (!latestCheck) {
    return (
      <div className="rounded-lg border border-[#30363d] bg-[#0d1117] p-4">
        <div className="flex items-center justify-between gap-3">
          <h4 className="text-sm font-medium text-[#e6edf3]">Latest DNS Check</h4>
          <Badge variant="neutral">No data yet</Badge>
        </div>
        <p className="mt-3 text-xs text-[#8b949e]">Run your first check to start tracking propagation and mail-auth records.</p>
      </div>
    );
  }

  return (
    <div className="rounded-lg border border-[#30363d] bg-[#0d1117] p-4">
      <div className="flex items-center justify-between gap-3">
        <h4 className="text-sm font-medium text-[#e6edf3]">Latest DNS Check</h4>
        <Badge variant={latestCheck.status}>{latestCheck.status.toUpperCase()}</Badge>
      </div>

      <p className="mt-2 text-xs text-[#8b949e]">Checked {new Date(latestCheck.checkedAt).toLocaleString()}</p>

      <div className="mt-4 grid grid-cols-2 gap-2 text-xs text-[#c9d1d9] sm:grid-cols-3">
        <div className="rounded-md bg-[#161b22] p-2">Propagation: {formatCheckResult(latestCheck.propagationOk)}</div>
        <div className="rounded-md bg-[#161b22] p-2">MX: {formatCheckResult(latestCheck.mxOk)}</div>
        <div className="rounded-md bg-[#161b22] p-2">SPF: {formatCheckResult(latestCheck.spfOk)}</div>
        <div className="rounded-md bg-[#161b22] p-2">DKIM: {formatCheckResult(latestCheck.dkimOk)}</div>
        <div className="rounded-md bg-[#161b22] p-2">DMARC: {formatCheckResult(latestCheck.dmarcOk)}</div>
      </div>

      {latestCheck.error ? <p className="mt-3 text-xs text-[#ff7b72]">Error: {latestCheck.error}</p> : null}
    </div>
  );
}
