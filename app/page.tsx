import type { Metadata } from "next";
import Link from "next/link";
import { AlertTriangle, CheckCircle2, Clock3, Globe2, MailWarning, Shield } from "lucide-react";

import { PricingTable } from "@/components/pricing-table";

export const metadata: Metadata = {
  title: "DNS Health Monitor for propagation and email DNS",
  description:
    "Watch propagation, MX, SPF, DKIM, and DMARC every 15 minutes with alerts the moment DNS regresses."
};

const faqs = [
  {
    q: "What exactly gets monitored?",
    a: "Each domain is checked for propagation consistency, MX records, SPF policy, DKIM TXT records on common selectors, and DMARC policy validity every 15 minutes."
  },
  {
    q: "When do alerts trigger?",
    a: "Only on regressions. If a check moved from healthy to failing, we notify immediately so you avoid alert fatigue."
  },
  {
    q: "Who is this built for?",
    a: "Indie founders and solo DevOps owners running a small domain portfolio that still needs reliable email deliverability and DNS uptime."
  },
  {
    q: "Do you support staging domains?",
    a: "Yes. Any valid domain can be added, including internal staging hostnames with public DNS records."
  }
];

export default function HomePage() {
  return (
    <main>
      <section className="section-wrap py-20 sm:py-24">
        <div className="grid gap-12 lg:grid-cols-[1.2fr_1fr] lg:items-center">
          <div className="space-y-6">
            <p className="inline-flex rounded-full border border-blue-500/40 bg-blue-500/10 px-3 py-1 text-xs font-medium uppercase tracking-wide text-blue-300">
              Monitoring for domain owners who ship fast
            </p>
            <h1 className="text-4xl font-semibold leading-tight text-slate-100 sm:text-5xl">
              DNS Health Monitor
              <span className="mt-2 block text-3xl text-slate-300 sm:text-4xl">
                Continuous checks on propagation, MX, SPF, and DMARC.
              </span>
            </h1>
            <p className="max-w-2xl text-lg text-slate-300">
              Add your domains once. Every 15 minutes we verify DNS consistency and email authentication records. If
              anything regresses, your inbox gets an actionable alert before customers experience deliverability issues.
            </p>
            <div className="flex flex-col gap-3 sm:flex-row">
              <Link
                href="/dashboard"
                className="inline-flex h-11 items-center justify-center rounded-md bg-blue-600 px-5 text-sm font-medium text-white transition-colors hover:bg-blue-500"
              >
                Open Dashboard
              </Link>
              <a
                href="#pricing"
                className="inline-flex h-11 items-center justify-center rounded-md border border-slate-700 px-5 text-sm font-medium text-slate-200 transition-colors hover:bg-slate-800"
              >
                View Pricing
              </a>
            </div>
          </div>
          <div className="rounded-2xl border border-slate-800 bg-[linear-gradient(140deg,rgba(15,23,42,0.9),rgba(14,116,144,0.16))] p-6">
            <div className="space-y-4 text-sm text-slate-200">
              <div className="flex items-start gap-3">
                <Clock3 className="mt-0.5 h-4 w-4 text-cyan-300" />
                <p>
                  <span className="font-semibold text-slate-100">15-minute monitoring cycle</span> keeps your DNS
                  signal fresh during migrations.
                </p>
              </div>
              <div className="flex items-start gap-3">
                <Globe2 className="mt-0.5 h-4 w-4 text-emerald-300" />
                <p>
                  <span className="font-semibold text-slate-100">Propagation confidence</span> from multiple public
                  resolvers in one view.
                </p>
              </div>
              <div className="flex items-start gap-3">
                <MailWarning className="mt-0.5 h-4 w-4 text-amber-300" />
                <p>
                  <span className="font-semibold text-slate-100">Email stack checks</span> verify MX, SPF, DKIM,
                  and DMARC continuously.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="section-wrap py-10 sm:py-14">
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-5">
            <AlertTriangle className="h-5 w-5 text-red-400" />
            <h2 className="mt-4 text-base font-semibold text-slate-100">The problem</h2>
            <p className="mt-2 text-sm text-slate-400">
              DNS dashboards are fragmented. You can check propagation in one place and SPF/DMARC elsewhere, but
              nobody alerts you when they drift apart.
            </p>
          </div>
          <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-5">
            <Shield className="h-5 w-5 text-cyan-400" />
            <h2 className="mt-4 text-base font-semibold text-slate-100">The solution</h2>
            <p className="mt-2 text-sm text-slate-400">
              DNS Health Monitor runs all critical DNS checks together and flags regressions only, so you can react
              fast without noise.
            </p>
          </div>
          <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-5">
            <CheckCircle2 className="h-5 w-5 text-emerald-400" />
            <h2 className="mt-4 text-base font-semibold text-slate-100">Why it works</h2>
            <p className="mt-2 text-sm text-slate-400">
              Solo teams monitoring 3-5 domains get one practical control panel, historical trend visibility, and
              immediate email alerts for actionable failures.
            </p>
          </div>
        </div>
      </section>

      <section id="pricing" className="section-wrap py-16 sm:py-20">
        <PricingTable />
      </section>

      <section className="section-wrap py-16 sm:py-20">
        <div className="max-w-3xl space-y-4">
          <h2 className="text-2xl font-semibold text-slate-100">Frequently asked questions</h2>
          {faqs.map((item) => (
            <div key={item.q} className="rounded-xl border border-slate-800 bg-slate-900/40 p-5">
              <h3 className="text-base font-semibold text-slate-100">{item.q}</h3>
              <p className="mt-2 text-sm text-slate-400">{item.a}</p>
            </div>
          ))}
        </div>
      </section>
    </main>
  );
}
