import { Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

const features = [
  "Monitor up to 10 domains",
  "DNS checks every 15 minutes",
  "Propagation checks across major public resolvers",
  "MX, SPF, DKIM, DMARC validation",
  "Immediate regression alert emails",
  "Historical health charts and status timeline"
];

export function PricingTable() {
  return (
    <Card className="relative overflow-hidden">
      <div className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-[#58a6ff]/20 blur-3xl" />
      <CardHeader className="relative space-y-3">
        <p className="inline-flex w-fit rounded-full border border-[#3fb950]/30 bg-[#1a3d2b] px-3 py-1 text-xs font-semibold text-[#7ee787]">
          BEST FOR SOLO OPS
        </p>
        <CardTitle className="text-2xl">$7/month</CardTitle>
        <CardDescription>One simple plan for operators running a handful of production domains.</CardDescription>
      </CardHeader>
      <CardContent className="relative space-y-6">
        <ul className="space-y-3 text-sm text-[#c9d1d9]">
          {features.map((feature) => (
            <li key={feature} className="flex items-start gap-2">
              <Check className="mt-0.5 h-4 w-4 text-[#3fb950]" />
              {feature}
            </li>
          ))}
        </ul>

        <div className="space-y-2">
          <a href={process.env.NEXT_PUBLIC_STRIPE_PAYMENT_LINK} target="_blank" rel="noreferrer">
            <Button size="lg" className="w-full">
              Start Monitoring With Stripe Checkout
            </Button>
          </a>
          <p className="text-xs text-[#8b949e]">Secure hosted Stripe checkout. You receive an email access link right after payment.</p>
        </div>
      </CardContent>
    </Card>
  );
}
