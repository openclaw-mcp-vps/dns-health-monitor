import Link from "next/link";
import { ArrowRight, BellRing, Globe, ShieldCheck } from "lucide-react";
import { AccessRequestForm } from "@/components/access-request-form";
import { PricingTable } from "@/components/pricing-table";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

const faq = [
  {
    q: "How is this different from free DNS tools?",
    a: "Free checkers are point-in-time snapshots. DNS Health Monitor runs checks every 15 minutes and alerts you when your records regress so you can act before users or inbox providers notice."
  },
  {
    q: "What exactly is monitored?",
    a: "We continuously test propagation from multiple resolvers, MX availability, and whether SPF, DKIM, and DMARC records are valid and still present."
  },
  {
    q: "How do I access the dashboard after paying?",
    a: "Checkout is completed on Stripe. After payment, you receive a secure access link by email. Opening the link sets a browser cookie that unlocks your dashboard."
  },
  {
    q: "Who is this plan designed for?",
    a: "Indie founders and solo DevOps operators managing a small portfolio of production domains who need confidence without enterprise tooling overhead."
  }
];

export default function HomePage() {
  return (
    <main className="mx-auto max-w-6xl px-4 pb-20 pt-8 sm:px-6 lg:px-8">
      <header className="mb-12 flex items-center justify-between">
        <p className="text-sm font-semibold tracking-wide text-[#7ee787]">DNS HEALTH MONITOR</p>
        <Link href="/dashboard" className="text-sm text-[#8b949e] transition hover:text-[#e6edf3]">
          Dashboard
        </Link>
      </header>

      <section className="grid gap-8 lg:grid-cols-[1.1fr_0.9fr]">
        <div className="space-y-6">
          <p className="inline-flex rounded-full border border-[#58a6ff]/40 bg-[#17223a] px-3 py-1 text-xs font-semibold text-[#79c0ff]">
            Continuous DNS checks every 15 minutes
          </p>
          <h1 className="text-4xl font-semibold tracking-tight text-[#e6edf3] sm:text-5xl">
            DNS Health Monitor for propagation, MX, SPF, DKIM, and DMARC
          </h1>
          <p className="max-w-2xl text-base leading-relaxed text-[#8b949e] sm:text-lg">
            Add your domains once and get nonstop DNS health visibility with instant regression alerts. Built for solo operators who cannot afford silent mail-auth or propagation failures.
          </p>
          <div className="flex flex-wrap gap-3">
            <Link href="/dashboard">
              <Button size="lg">
                Open Dashboard
                <ArrowRight className="ml-2 h-4 w-4" />
              </Button>
            </Link>
            <a href="#pricing">
              <Button size="lg" variant="secondary">
                View Pricing
              </Button>
            </a>
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="rounded-lg border border-[#30363d] bg-[#161b22] p-3 text-sm text-[#c9d1d9]">3-5 domain portfolio focus</div>
            <div className="rounded-lg border border-[#30363d] bg-[#161b22] p-3 text-sm text-[#c9d1d9]">Email alerts on regression</div>
            <div className="rounded-lg border border-[#30363d] bg-[#161b22] p-3 text-sm text-[#c9d1d9]">Historical trend visibility</div>
          </div>
        </div>

        <Card className="border-[#58a6ff]/40 bg-gradient-to-b from-[#17223a] to-[#111827]">
          <CardHeader>
            <CardTitle className="text-xl">Problem this solves</CardTitle>
            <CardDescription>DNS failures usually surface only after deliverability or downtime incidents.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4 text-sm text-[#c9d1d9]">
            <p className="flex gap-2">
              <BellRing className="mt-0.5 h-4 w-4 text-[#f2cc60]" />
              Records drift quietly during DNS provider changes, registrar updates, or accidental edits.
            </p>
            <p className="flex gap-2">
              <Globe className="mt-0.5 h-4 w-4 text-[#79c0ff]" />
              Public propagation can be inconsistent across resolvers long after local checks look fine.
            </p>
            <p className="flex gap-2">
              <ShieldCheck className="mt-0.5 h-4 w-4 text-[#7ee787]" />
              Mail-auth regressions (SPF/DKIM/DMARC) silently hurt inbox placement and trust.
            </p>
          </CardContent>
        </Card>
      </section>

      <section className="mt-16 grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle>1. Add domains</CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-[#8b949e]">Track all production domains from a single dashboard.</CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>2. Automated checks</CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-[#8b949e]">
            Every 15 minutes we verify propagation and core email-auth DNS records.
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>3. React fast</CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-[#8b949e]">
            Instant alert emails and trend history make root-cause analysis much faster.
          </CardContent>
        </Card>
      </section>

      <section id="pricing" className="mt-16 grid gap-8 lg:grid-cols-[1.05fr_0.95fr]">
        <div className="space-y-4">
          <h2 className="text-3xl font-semibold tracking-tight text-[#e6edf3]">Simple pricing for independent operators</h2>
          <p className="text-[#8b949e]">
            No seat tiers, no overcomplicated limits. One plan gives you continuous DNS confidence for your core domain set.
          </p>
          <AccessRequestForm />
        </div>
        <PricingTable />
      </section>

      <section className="mt-16">
        <h2 className="text-3xl font-semibold tracking-tight text-[#e6edf3]">Frequently asked questions</h2>
        <div className="mt-6 grid gap-4 md:grid-cols-2">
          {faq.map((item) => (
            <Card key={item.q}>
              <CardHeader>
                <CardTitle className="text-base">{item.q}</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm leading-relaxed text-[#8b949e]">{item.a}</p>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>
    </main>
  );
}
