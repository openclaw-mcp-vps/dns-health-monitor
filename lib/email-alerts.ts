import nodemailer from "nodemailer";

import type { DnsCheckResult } from "@/lib/dns-checker";

type RegressionAlertInput = {
  to: string;
  domain: string;
  regressions: string[];
  result: DnsCheckResult;
};

let transporter: nodemailer.Transporter | null = null;

function getTransporter() {
  if (transporter) {
    return transporter;
  }

  const host = process.env.SMTP_HOST;
  const port = Number(process.env.SMTP_PORT ?? "587");
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;

  if (!host || !user || !pass) {
    return null;
  }

  transporter = nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    auth: { user, pass }
  });

  return transporter;
}

export async function sendDnsRegressionAlert({
  to,
  domain,
  regressions,
  result
}: RegressionAlertInput): Promise<{ sent: boolean; reason?: string }> {
  const tx = getTransporter();

  if (!tx) {
    return {
      sent: false,
      reason: "SMTP credentials are not configured"
    };
  }

  const from = process.env.SMTP_FROM ?? "alerts@dnshealthmonitor.app";
  const subject = `[DNS Health Monitor] Regression detected for ${domain}`;
  const regressionList = regressions.join(", ");

  const statusLines = [
    `Propagation: ${result.propagation.ok ? "OK" : "FAILED"}`,
    `MX: ${result.mx.ok ? "OK" : "FAILED"}`,
    `SPF: ${result.spf.ok ? "OK" : "FAILED"}`,
    `DKIM: ${result.dkim.ok ? "OK" : "FAILED"}`,
    `DMARC: ${result.dmarc.ok ? "OK" : "FAILED"}`
  ];

  try {
    await tx.sendMail({
      from,
      to,
      subject,
      text: [
        `DNS regression detected for ${domain}.`,
        "",
        `Regressed checks: ${regressionList}`,
        "",
        ...statusLines,
        "",
        `Checked at: ${new Date(result.checkedAt).toUTCString()}`
      ].join("\n"),
      html: `
        <div style="font-family: Arial, sans-serif; color: #111827; line-height: 1.6;">
          <h2>DNS regression detected for ${domain}</h2>
          <p><strong>Regressed checks:</strong> ${regressionList}</p>
          <ul>
            <li>Propagation: ${result.propagation.ok ? "OK" : "FAILED"}</li>
            <li>MX: ${result.mx.ok ? "OK" : "FAILED"}</li>
            <li>SPF: ${result.spf.ok ? "OK" : "FAILED"}</li>
            <li>DKIM: ${result.dkim.ok ? "OK" : "FAILED"}</li>
            <li>DMARC: ${result.dmarc.ok ? "OK" : "FAILED"}</li>
          </ul>
          <p><strong>Checked at:</strong> ${new Date(result.checkedAt).toUTCString()}</p>
        </div>
      `
    });

    return { sent: true };
  } catch (error) {
    return {
      sent: false,
      reason: error instanceof Error ? error.message : "Failed to send alert"
    };
  }
}
