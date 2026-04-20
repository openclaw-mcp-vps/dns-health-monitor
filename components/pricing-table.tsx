"use client";

import { useState } from "react";
import { CheckCircle2, ShieldCheck, Zap } from "lucide-react";
import { SignInButton, useAuth, useUser } from "@clerk/nextjs";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

declare global {
  interface Window {
    LemonSqueezy?: {
      Url?: {
        Open: (url: string) => void;
      };
    };
    createLemonSqueezy?: () => void;
  }
}

type PricingTableProps = {
  compact?: boolean;
};

const FEATURES = [
  "Monitor up to 10 domains in one workspace",
  "15-minute checks across propagation, MX, SPF, DKIM, and DMARC",
  "Regression-only alerts sent instantly to your inbox",
  "Manual checks anytime before DNS cutovers",
  "30-day rolling history for each domain"
];

export function PricingTable({ compact = false }: PricingTableProps) {
  const { isSignedIn } = useAuth();
  const { user } = useUser();

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function launchCheckout() {
    setLoading(true);
    setError(null);

    try {
      const res = await fetch("/api/checkout", {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          email: user?.primaryEmailAddress?.emailAddress
        })
      });

      const data = (await res.json()) as { checkoutUrl?: string; error?: string };

      if (!res.ok || !data.checkoutUrl) {
        throw new Error(data.error ?? "Could not start checkout.");
      }

      if (typeof window !== "undefined") {
        window.createLemonSqueezy?.();
        if (window.LemonSqueezy?.Url?.Open) {
          window.LemonSqueezy.Url.Open(data.checkoutUrl);
          return;
        }
        window.location.href = data.checkoutUrl;
      }
    } catch (checkoutError) {
      setError(checkoutError instanceof Error ? checkoutError.message : "Could not start checkout.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <Card className={compact ? "max-w-xl" : "w-full max-w-3xl"}>
      <CardHeader>
        <CardTitle className="text-2xl">Simple pricing for solo operators</CardTitle>
        <CardDescription>
          {compact
            ? "Unlock monitoring and alerts immediately after checkout."
            : "One plan, no usage traps: $7/month for 10 actively monitored domains."}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="flex flex-col gap-4 rounded-lg border border-slate-800 bg-slate-950/60 p-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-4xl font-semibold text-slate-100">
              $7<span className="text-base font-normal text-slate-400">/mo</span>
            </p>
            <p className="mt-2 text-sm text-slate-400">Includes 10 domains and unlimited manual checks.</p>
          </div>
          {isSignedIn ? (
            <Button onClick={launchCheckout} disabled={loading} className="w-full sm:w-auto">
              {loading ? "Opening checkout..." : "Start with Lemon Squeezy"}
            </Button>
          ) : (
            <SignInButton mode="modal">
              <button
                type="button"
                className="w-full rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-blue-500 sm:w-auto"
              >
                Sign in to purchase
              </button>
            </SignInButton>
          )}
        </div>
        {error ? <p className="text-sm text-red-400">{error}</p> : null}

        <div className="grid gap-3 sm:grid-cols-2">
          {FEATURES.map((feature, index) => (
            <div key={feature} className="flex items-start gap-3 rounded-md border border-slate-800 bg-slate-900/40 p-3">
              {index === 0 ? (
                <ShieldCheck className="mt-0.5 h-4 w-4 text-cyan-400" />
              ) : index === 1 ? (
                <Zap className="mt-0.5 h-4 w-4 text-emerald-400" />
              ) : (
                <CheckCircle2 className="mt-0.5 h-4 w-4 text-blue-400" />
              )}
              <p className="text-sm text-slate-300">{feature}</p>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
