"use client";

import { useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useUser } from "@clerk/nextjs";
import { Lock, RefreshCw } from "lucide-react";

import { PricingTable } from "@/components/pricing-table";
import { Button } from "@/components/ui/button";

export function PaywallGate() {
  const router = useRouter();
  const params = useSearchParams();
  const { user } = useUser();

  const [syncing, setSyncing] = useState(false);
  const [message, setMessage] = useState<string | null>(
    params.get("checkout") === "success"
      ? "Purchase detected. Click refresh access to activate your dashboard cookie."
      : null
  );

  const userEmail = useMemo(() => user?.primaryEmailAddress?.emailAddress ?? null, [user]);

  async function syncAccess() {
    setSyncing(true);
    setMessage(null);

    try {
      const res = await fetch("/api/access/sync", {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({ email: userEmail })
      });

      const data = (await res.json()) as { ok?: boolean; error?: string };

      if (!res.ok || !data.ok) {
        throw new Error(data.error ?? "No active subscription found yet.");
      }

      setMessage("Access granted. Loading your dashboard...");
      router.refresh();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not sync access.");
    } finally {
      setSyncing(false);
    }
  }

  return (
    <section className="space-y-6">
      <div className="rounded-xl border border-slate-800 bg-slate-900/40 p-5">
        <div className="flex items-center gap-2 text-slate-100">
          <Lock className="h-4 w-4 text-amber-400" />
          <h2 className="text-lg font-semibold">Dashboard locked</h2>
        </div>
        <p className="mt-2 text-sm text-slate-400">
          DNS checks and alerting are available after purchase. Checkout first, then refresh access once Lemon
          Squeezy redirects you back.
        </p>
        <div className="mt-4">
          <Button variant="outline" onClick={syncAccess} disabled={syncing}>
            <RefreshCw className="mr-2 h-4 w-4" />
            {syncing ? "Refreshing access..." : "I completed checkout — refresh access"}
          </Button>
        </div>
        {message ? <p className="mt-3 text-sm text-slate-300">{message}</p> : null}
      </div>
      <PricingTable compact />
    </section>
  );
}
