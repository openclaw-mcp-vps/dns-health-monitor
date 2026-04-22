"use client";

import { useEffect, useMemo, useState } from "react";
import { Area, AreaChart, ResponsiveContainer, Tooltip, XAxis } from "recharts";
import { Activity, CircleAlert, Loader2, Plus, RefreshCcw, Trash2 } from "lucide-react";
import { DnsStatusCard } from "@/components/dns-status-card";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

interface DomainItem {
  id: number;
  domain: string;
  createdAt: string;
  latestCheck: {
    id: number;
    checkedAt: string;
    status: "healthy" | "degraded" | "failed";
    propagationOk: boolean;
    mxOk: boolean;
    spfOk: boolean;
    dkimOk: boolean;
    dmarcOk: boolean;
    error: string | null;
  } | null;
  history: {
    id: number;
    checkedAt: string;
    score: number;
    status: "healthy" | "degraded" | "failed";
  }[];
}

interface DomainApiPayload {
  domains: DomainItem[];
}

function statusToScore(status: "healthy" | "degraded" | "failed"): number {
  if (status === "healthy") return 100;
  if (status === "degraded") return 55;
  return 10;
}

export function DomainList() {
  const [domains, setDomains] = useState<DomainItem[]>([]);
  const [newDomain, setNewDomain] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [workingDomainId, setWorkingDomainId] = useState<number | null>(null);

  const summary = useMemo(() => {
    const healthy = domains.filter((domain) => domain.latestCheck?.status === "healthy").length;
    const degraded = domains.filter((domain) => domain.latestCheck?.status === "degraded").length;
    const failed = domains.filter((domain) => domain.latestCheck?.status === "failed").length;

    return { healthy, degraded, failed };
  }, [domains]);

  async function fetchDomains() {
    try {
      setError(null);
      const response = await fetch("/api/domains", { cache: "no-store" });
      if (!response.ok) {
        throw new Error("Failed to fetch domains");
      }
      const payload = (await response.json()) as DomainApiPayload;
      setDomains(payload.domains);
    } catch (fetchError) {
      setError(fetchError instanceof Error ? fetchError.message : "Failed to load domains");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void fetchDomains();
  }, []);

  async function addDomain() {
    setSubmitting(true);
    setError(null);

    try {
      const response = await fetch("/api/domains", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ domain: newDomain })
      });

      if (!response.ok) {
        const payload = (await response.json().catch(() => ({}))) as { error?: string };
        throw new Error(payload.error ?? "Could not add domain");
      }

      setNewDomain("");
      await fetchDomains();
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "Could not add domain");
    } finally {
      setSubmitting(false);
    }
  }

  async function deleteDomain(domainId: number) {
    setWorkingDomainId(domainId);
    setError(null);

    try {
      const response = await fetch(`/api/domains?id=${domainId}`, { method: "DELETE" });
      if (!response.ok) {
        throw new Error("Could not remove domain");
      }
      await fetchDomains();
    } catch (deleteError) {
      setError(deleteError instanceof Error ? deleteError.message : "Could not remove domain");
    } finally {
      setWorkingDomainId(null);
    }
  }

  async function runCheck(domainId: number) {
    setWorkingDomainId(domainId);
    setError(null);

    try {
      const response = await fetch("/api/dns-check", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ domainId })
      });

      if (!response.ok) {
        const payload = (await response.json().catch(() => ({}))) as { error?: string };
        throw new Error(payload.error ?? "Could not run check");
      }

      await fetchDomains();
    } catch (runError) {
      setError(runError instanceof Error ? runError.message : "Could not run check");
    } finally {
      setWorkingDomainId(null);
    }
  }

  return (
    <div className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle>Healthy</CardTitle>
            <CardDescription>All required records pass.</CardDescription>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-semibold text-[#7ee787]">{summary.healthy}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Degraded</CardTitle>
            <CardDescription>Some checks are failing.</CardDescription>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-semibold text-[#f2cc60]">{summary.degraded}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Failed</CardTitle>
            <CardDescription>Critical DNS issues found.</CardDescription>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-semibold text-[#ff7b72]">{summary.failed}</p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Plus className="h-4 w-4 text-[#58a6ff]" />
            Add Domain
          </CardTitle>
          <CardDescription>Track propagation and email-auth health every 15 minutes.</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex flex-col gap-3 sm:flex-row">
            <Input
              placeholder="example.com"
              value={newDomain}
              onChange={(event) => setNewDomain(event.target.value)}
              autoComplete="off"
            />
            <Button onClick={addDomain} disabled={submitting || newDomain.trim().length === 0}>
              {submitting ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Adding
                </>
              ) : (
                "Add domain"
              )}
            </Button>
          </div>
        </CardContent>
      </Card>

      {error ? (
        <div className="rounded-lg border border-[#f85149] bg-[#2d1515] p-3 text-sm text-[#ff7b72]">
          <p className="flex items-center gap-2">
            <CircleAlert className="h-4 w-4" />
            {error}
          </p>
        </div>
      ) : null}

      {loading ? (
        <Card>
          <CardContent className="flex items-center gap-2 py-6 text-sm text-[#8b949e]">
            <Loader2 className="h-4 w-4 animate-spin" />
            Loading monitored domains...
          </CardContent>
        </Card>
      ) : null}

      {!loading && domains.length === 0 ? (
        <Card>
          <CardContent className="py-10 text-center">
            <Activity className="mx-auto h-6 w-6 text-[#8b949e]" />
            <p className="mt-3 text-sm text-[#8b949e]">No domains yet. Add your first domain to start continuous DNS monitoring.</p>
          </CardContent>
        </Card>
      ) : null}

      <div className="space-y-4">
        {domains.map((domain) => (
          <Card key={domain.id}>
            <CardHeader className="pb-4">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div>
                  <CardTitle>{domain.domain}</CardTitle>
                  <CardDescription>Added {new Date(domain.createdAt).toLocaleDateString()}</CardDescription>
                </div>
                <div className="flex gap-2">
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => runCheck(domain.id)}
                    disabled={workingDomainId === domain.id}
                  >
                    {workingDomainId === domain.id ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <RefreshCcw className="h-4 w-4" />
                    )}
                  </Button>
                  <Button
                    variant="danger"
                    size="sm"
                    onClick={() => deleteDomain(domain.id)}
                    disabled={workingDomainId === domain.id}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <DnsStatusCard latestCheck={domain.latestCheck} />

              <div className="rounded-lg border border-[#30363d] bg-[#0d1117] p-4">
                <p className="mb-3 text-sm font-medium text-[#e6edf3]">Health trend</p>
                <div className="h-48 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart
                      data={domain.history
                        .slice()
                        .reverse()
                        .map((entry) => ({
                          label: new Date(entry.checkedAt).toLocaleTimeString([], {
                            hour: "2-digit",
                            minute: "2-digit"
                          }),
                          score: entry.score
                        }))}
                    >
                      <defs>
                        <linearGradient id={`score-${domain.id}`} x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#58a6ff" stopOpacity={0.45} />
                          <stop offset="95%" stopColor="#58a6ff" stopOpacity={0} />
                        </linearGradient>
                      </defs>
                      <XAxis
                        dataKey="label"
                        tick={{ fill: "#8b949e", fontSize: 11 }}
                        axisLine={{ stroke: "#30363d" }}
                        tickLine={false}
                      />
                      <Tooltip
                        contentStyle={{
                          background: "#161b22",
                          border: "1px solid #30363d",
                          borderRadius: "8px",
                          color: "#e6edf3"
                        }}
                      />
                      <Area
                        type="monotone"
                        dataKey="score"
                        stroke="#58a6ff"
                        strokeWidth={2}
                        fill={`url(#score-${domain.id})`}
                        isAnimationActive={false}
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
                <p className="mt-2 text-xs text-[#8b949e]">
                  Score maps checks to 100 (healthy), 55 (degraded), and 10 (failed).
                </p>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}

export function mapHistoryScores(domains: DomainItem[]): DomainItem[] {
  return domains.map((domain) => ({
    ...domain,
    history: domain.history.map((entry) => ({
      ...entry,
      score: statusToScore(entry.status)
    }))
  }));
}
