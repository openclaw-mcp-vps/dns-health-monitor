import nodemailer from "nodemailer";

interface SendEmailInput {
  to: string;
  subject: string;
  html: string;
  text: string;
}

function hasSmtpConfig(): boolean {
  return Boolean(
    process.env.SMTP_HOST &&
      process.env.SMTP_PORT &&
      process.env.SMTP_USER &&
      process.env.SMTP_PASS &&
      process.env.SMTP_FROM
  );
}

function getTransport() {
  if (!hasSmtpConfig()) {
    return null;
  }

  return nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT),
    secure: Number(process.env.SMTP_PORT) === 465,
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS
    }
  });
}

export async function sendEmail(input: SendEmailInput): Promise<void> {
  const transport = getTransport();

  if (!transport) {
    console.warn("SMTP config missing. Skipping email send.", { to: input.to, subject: input.subject });
    return;
  }

  await transport.sendMail({
    from: process.env.SMTP_FROM,
    to: input.to,
    subject: input.subject,
    html: input.html,
    text: input.text
  });
}

export async function sendRegressionAlertEmail(params: {
  to: string;
  domain: string;
  previousStatus: string;
  currentStatus: string;
  failedChecks: string[];
}): Promise<void> {
  const checksLine = params.failedChecks.length > 0 ? params.failedChecks.join(", ") : "General DNS resolution";

  await sendEmail({
    to: params.to,
    subject: `[DNS Health Monitor] Regression detected for ${params.domain}`,
    text: [
      `A DNS regression was detected for ${params.domain}.`,
      `Status changed from ${params.previousStatus} to ${params.currentStatus}.`,
      `Failed checks: ${checksLine}.`,
      "Open your dashboard to review record details and recent history."
    ].join("\n"),
    html: `
      <p>A DNS regression was detected for <strong>${params.domain}</strong>.</p>
      <p>Status changed from <strong>${params.previousStatus}</strong> to <strong>${params.currentStatus}</strong>.</p>
      <p>Failed checks: <strong>${checksLine}</strong>.</p>
      <p>Open your dashboard to review record details and recent history.</p>
    `
  });
}

export async function sendAccessLinkEmail(params: { to: string; accessLink: string }): Promise<void> {
  await sendEmail({
    to: params.to,
    subject: "Your DNS Health Monitor dashboard access link",
    text: [
      "Your DNS Health Monitor purchase is active.",
      "Use this secure link to unlock your dashboard:",
      params.accessLink,
      "The link grants 30 days of access on this browser."
    ].join("\n"),
    html: `
      <p>Your DNS Health Monitor purchase is active.</p>
      <p>Use this secure link to unlock your dashboard:</p>
      <p><a href="${params.accessLink}">${params.accessLink}</a></p>
      <p>The link grants 30 days of access on this browser.</p>
    `
  });
}
