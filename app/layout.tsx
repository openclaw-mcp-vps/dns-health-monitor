import type { Metadata } from "next";
import Script from "next/script";
import Link from "next/link";
import { ClerkProvider, SignedIn, SignedOut, SignInButton, UserButton } from "@clerk/nextjs";

import "./globals.css";

const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";

export const metadata: Metadata = {
  metadataBase: new URL(appUrl),
  title: {
    default: "DNS Health Monitor",
    template: "%s | DNS Health Monitor"
  },
  description:
    "Continuous DNS monitoring for propagation, MX, SPF, DKIM, and DMARC with email alerts before customers notice.",
  keywords: [
    "DNS monitoring",
    "DNS propagation monitor",
    "MX monitor",
    "SPF check",
    "DMARC monitor",
    "DevOps"
  ],
  openGraph: {
    type: "website",
    url: appUrl,
    title: "DNS Health Monitor",
    description:
      "Monitor propagation, MX, SPF, DKIM, and DMARC every 15 minutes. Get immediate alerts on regressions.",
    siteName: "DNS Health Monitor"
  },
  twitter: {
    card: "summary_large_image",
    title: "DNS Health Monitor",
    description:
      "Get one dashboard for DNS propagation, MX, SPF, DKIM, and DMARC checks with instant alerting."
  }
};

export default function RootLayout({
  children
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <ClerkProvider>
      <html lang="en" className="dark">
        <body>
          <Script src="https://app.lemonsqueezy.com/js/lemon.js" strategy="afterInteractive" />
          <header className="border-b border-slate-800/80 backdrop-blur-sm">
            <div className="section-wrap flex h-16 items-center justify-between gap-3">
              <Link href="/" className="text-sm font-semibold tracking-wide text-slate-100">
                DNS <span className="gradient-text">Health Monitor</span>
              </Link>
              <nav className="flex items-center gap-2">
                <Link
                  href="/dashboard"
                  className="rounded-md border border-slate-700 px-3 py-1.5 text-sm text-slate-200 transition-colors hover:bg-slate-800"
                >
                  Dashboard
                </Link>
                <SignedOut>
                  <SignInButton mode="modal">
                    <button
                      type="button"
                      className="rounded-md bg-blue-600 px-3 py-1.5 text-sm font-medium text-white transition-colors hover:bg-blue-500"
                    >
                      Sign in
                    </button>
                  </SignInButton>
                </SignedOut>
                <SignedIn>
                  <UserButton afterSignOutUrl="/" />
                </SignedIn>
              </nav>
            </div>
          </header>
          {children}
        </body>
      </html>
    </ClerkProvider>
  );
}
