import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: "DNS Health Monitor | Propagation, MX, SPF, DKIM, DMARC monitoring",
  description:
    "Continuous DNS checks every 15 minutes for propagation, MX, SPF, DKIM, and DMARC with instant regression alerts.",
  metadataBase: new URL("https://dns-health-monitor.com"),
  openGraph: {
    title: "DNS Health Monitor",
    description:
      "Monitor DNS propagation, MX, SPF, DKIM, and DMARC for all your domains. Get regression alerts before deliverability breaks.",
    url: "https://dns-health-monitor.com",
    type: "website"
  },
  twitter: {
    card: "summary_large_image",
    title: "DNS Health Monitor",
    description:
      "Continuous DNS checks every 15 minutes with email alerts on regressions."
  },
  keywords: [
    "dns monitoring",
    "spf monitoring",
    "dmarc monitoring",
    "mx records",
    "dns propagation",
    "deliverability monitoring"
  ]
};

export default function RootLayout({
  children
}: Readonly<{
  children: ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen antialiased">{children}</body>
    </html>
  );
}
