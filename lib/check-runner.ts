import { runDnsCheck } from "@/lib/dns-checker";
import { getLastCheckStatus, storeAlert, storeDnsCheck } from "@/lib/database";
import { sendRegressionAlertEmail } from "@/lib/email-service";

type HealthStatus = "healthy" | "degraded" | "failed";

const statusSeverity: Record<HealthStatus, number> = {
  healthy: 0,
  degraded: 1,
  failed: 2
};

function isRegression(previous: HealthStatus | null, current: HealthStatus): boolean {
  if (!previous) {
    return false;
  }

  return statusSeverity[current] > statusSeverity[previous];
}

function collectFailedChecks(result: {
  propagationOk: boolean;
  mxOk: boolean;
  spfOk: boolean;
  dkimOk: boolean;
  dmarcOk: boolean;
}): string[] {
  const failed: string[] = [];

  if (!result.propagationOk) failed.push("Propagation");
  if (!result.mxOk) failed.push("MX");
  if (!result.spfOk) failed.push("SPF");
  if (!result.dkimOk) failed.push("DKIM");
  if (!result.dmarcOk) failed.push("DMARC");

  return failed;
}

export async function runAndPersistCheck(params: {
  domainId: number;
  domain: string;
  alertEmail: string;
}): Promise<{
  domainId: number;
  domain: string;
  previousStatus: HealthStatus | null;
  currentStatus: HealthStatus;
  alerted: boolean;
  checkId: number;
}> {
  const previousStatus = await getLastCheckStatus(params.domainId);
  const result = await runDnsCheck(params.domain);

  const checkId = await storeDnsCheck({
    domainId: params.domainId,
    status: result.status,
    propagationOk: result.propagationOk,
    mxOk: result.mxOk,
    spfOk: result.spfOk,
    dkimOk: result.dkimOk,
    dmarcOk: result.dmarcOk,
    propagationDetails: result.propagationDetails,
    mxRecords: result.mxRecords,
    spfRecord: result.spfRecord,
    dkimRecords: result.dkimRecords,
    dmarcRecord: result.dmarcRecord,
    error: result.error
  });

  const shouldAlert = isRegression(previousStatus, result.status);

  if (shouldAlert) {
    const failedChecks = collectFailedChecks(result);
    const alertMessage = `DNS status regression for ${params.domain}: ${previousStatus} -> ${result.status}. Failed checks: ${failedChecks.join(", ") || "General"}.`;

    await sendRegressionAlertEmail({
      to: params.alertEmail,
      domain: params.domain,
      previousStatus: previousStatus ?? "unknown",
      currentStatus: result.status,
      failedChecks
    });

    await storeAlert(params.domainId, checkId, "regression", alertMessage, params.alertEmail);
  }

  return {
    domainId: params.domainId,
    domain: params.domain,
    previousStatus,
    currentStatus: result.status,
    alerted: shouldAlert,
    checkId
  };
}
