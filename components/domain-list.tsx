"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { PlusCircle } from "lucide-react";

import { DnsStatusCard, type DomainCardData } from "@/components/dns-status-card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

type DomainsResponse = {
  domains: DomainCardData[];
};

const domainRegex = /^(?!-)(?:[a-z0-9-]{1,63}\.)+[a-z]{2,63}$/i;

export function DomainList() {
  const [domains, setDomains] = useState<DomainCardData[]>([]);
  const [domainInput, setDomainInput] = useState("");
  const [emailInput, setEmailInput] = useState("");
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busyDomain, setBusyDomain] = useState<{ id: string; mode: "check" | "delete" } | null>(null);

  const hasDomains = useMemo(() => domains.length > 0, [domains]);

  const loadDomains = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      const res = await fetch("/api/domains", { method: "GET", cache: "no-store" });
      const data = (await res.json()) as DomainsResponse & { error?: string };

      if (!res.ok) {
        throw new Error(data.error ?? "Could not load domains.");
      }

      setDomains(data.domains);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Could not load domains.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadDomains();
  }, [loadDomains]);

  async function addDomain(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const normalizedDomain = domainInput
      .trim()
      .toLowerCase()
      .replace(/^https?:\/\//, "")
      .replace(/\/.+$/, "");

    if (!domainRegex.test(normalizedDomain)) {
      setError("Please enter a valid domain (example.com).");
      return;
    }

    if (!emailInput.includes("@")) {
      setError("Please provide a valid alert email address.");
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      const res = await fetch("/api/domains", {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          domain: normalizedDomain,
          alertEmail: emailInput.trim().toLowerCase()
        })
      });

      const data = (await res.json()) as { error?: string };

      if (!res.ok) {
        throw new Error(data.error ?? "Could not add domain.");
      }

      setDomainInput("");
      await loadDomains();
    } catch (addError) {
      setError(addError instanceof Error ? addError.message : "Could not add domain.");
    } finally {
      setSubmitting(false);
    }
  }

  async function runCheck(domainId: string) {
    setBusyDomain({ id: domainId, mode: "check" });
    setError(null);

    try {
      const res = await fetch("/api/dns-check", {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({ domainId })
      });

      const data = (await res.json()) as { error?: string };

      if (!res.ok) {
        throw new Error(data.error ?? "Could not run DNS check.");
      }

      await loadDomains();
    } catch (checkError) {
      setError(checkError instanceof Error ? checkError.message : "Could not run DNS check.");
    } finally {
      setBusyDomain(null);
    }
  }

  async function removeDomain(domainId: string) {
    setBusyDomain({ id: domainId, mode: "delete" });
    setError(null);

    try {
      const res = await fetch("/api/domains", {
        method: "DELETE",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({ domainId })
      });

      const data = (await res.json()) as { error?: string };

      if (!res.ok) {
        throw new Error(data.error ?? "Could not remove domain.");
      }

      await loadDomains();
    } catch (deleteError) {
      setError(deleteError instanceof Error ? deleteError.message : "Could not remove domain.");
    } finally {
      setBusyDomain(null);
    }
  }

  return (
    <section className="space-y-6">
      <form onSubmit={addDomain} className="grid gap-3 rounded-xl border border-slate-800 bg-slate-900/40 p-4 md:grid-cols-4">
        <div className="md:col-span-2">
          <label htmlFor="domain" className="mb-1 block text-xs font-medium text-slate-400">
            Domain
          </label>
          <Input
            id="domain"
            placeholder="example.com"
            value={domainInput}
            onChange={(event) => setDomainInput(event.target.value)}
            required
          />
        </div>
        <div>
          <label htmlFor="alertEmail" className="mb-1 block text-xs font-medium text-slate-400">
            Alert email
          </label>
          <Input
            id="alertEmail"
            type="email"
            placeholder="alerts@yourcompany.com"
            value={emailInput}
            onChange={(event) => setEmailInput(event.target.value)}
            required
          />
        </div>
        <div className="flex items-end">
          <Button type="submit" className="w-full" disabled={submitting}>
            <PlusCircle className="mr-2 h-4 w-4" />
            {submitting ? "Adding..." : "Add domain"}
          </Button>
        </div>
      </form>

      {error ? <p className="rounded-md border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-300">{error}</p> : null}

      {loading ? (
        <p className="text-sm text-slate-400">Loading monitored domains...</p>
      ) : hasDomains ? (
        <div className="grid gap-4 lg:grid-cols-2">
          {domains.map((domain) => (
            <DnsStatusCard
              key={domain.id}
              domain={domain}
              loadingCheck={busyDomain?.id === domain.id && busyDomain.mode === "check"}
              deleting={busyDomain?.id === domain.id && busyDomain.mode === "delete"}
              onRunCheck={runCheck}
              onDelete={removeDomain}
            />
          ))}
        </div>
      ) : (
        <div className="rounded-xl border border-slate-800 bg-slate-900/40 p-6 text-sm text-slate-400">
          No domains added yet. Add your first domain to start continuous checks.
        </div>
      )}
    </section>
  );
}
