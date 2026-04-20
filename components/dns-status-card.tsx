"use client";

import { AlertTriangle, Globe2, MailCheck, RefreshCw, ShieldCheck, ShieldX, Trash2 } from "lucide-react";
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export type DomainHistoryPoint = {
  checkedAt: string;
  overallOk: boolean;
};

export type DomainCardData = {
  id: string;
  domain: string;
  alertEmail: string;
  createdAt: string;
  latestCheck: {
    checkedAt: string;
    propagationOk: boolean;
    mxOk: boolean;
    spfOk: boolean;
    dkimOk: boolean;
    dmarcOk: boolean;
    overallOk: boolean;
  } | null;
  history: DomainHistoryPoint[];
};

type DnsStatusCardProps = {
  domain: DomainCardData;
  loadingCheck: boolean;
  deleting: boolean;
  onRunCheck: (domainId: string) => void;
  onDelete: (domainId: string) => void;
};

function boolTone(value: boolean | null | undefined) {
  if (value === true) {
    return "ok" as const;
  }
  if (value === false) {
    return "error" as const;
  }
  return "neutral" as const;
}

function formatTime(value: string) {
  return new Intl.DateTimeFormat("en-US", {
    dateStyle: "medium",
    timeStyle: "short"
  }).format(new Date(value));
}

export function DnsStatusCard({ domain, loadingCheck, deleting, onRunCheck, onDelete }: DnsStatusCardProps) {
  const latest = domain.latestCheck;
  const chartData = domain.history.map((point) => ({
    t: new Date(point.checkedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
    ok: point.overallOk ? 1 : 0
  }));

  return (
    <Card>
      <CardHeader>
        <div className="flex items-start justify-between gap-2">
          <div>
            <CardTitle className="flex items-center gap-2 text-base">
              <Globe2 className="h-4 w-4 text-cyan-300" />
              {domain.domain}
            </CardTitle>
            <CardDescription className="mt-1">Alerts: {domain.alertEmail}</CardDescription>
          </div>
          <Badge tone={boolTone(latest?.overallOk)}>
            {latest?.overallOk ? (
              <>
                <ShieldCheck className="mr-1 h-3.5 w-3.5" /> Healthy
              </>
            ) : latest ? (
              <>
                <ShieldX className="mr-1 h-3.5 w-3.5" /> Issues found
              </>
            ) : (
              "Pending first check"
            )}
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid grid-cols-2 gap-2 text-xs sm:grid-cols-5">
          <Badge tone={boolTone(latest?.propagationOk)}>Propagation</Badge>
          <Badge tone={boolTone(latest?.mxOk)}>MX</Badge>
          <Badge tone={boolTone(latest?.spfOk)}>SPF</Badge>
          <Badge tone={boolTone(latest?.dkimOk)}>DKIM</Badge>
          <Badge tone={boolTone(latest?.dmarcOk)}>DMARC</Badge>
        </div>

        <div className="h-28 rounded-lg border border-slate-800 bg-slate-950/60 p-2">
          {chartData.length > 1 ? (
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1f2937" />
                <XAxis dataKey="t" tick={{ fill: "#94a3b8", fontSize: 10 }} tickLine={false} axisLine={false} />
                <YAxis
                  domain={[0, 1]}
                  ticks={[0, 1]}
                  tickFormatter={(v) => (v === 1 ? "OK" : "Fail")}
                  tick={{ fill: "#94a3b8", fontSize: 10 }}
                  tickLine={false}
                  axisLine={false}
                  width={28}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#020617",
                    borderColor: "#334155",
                    color: "#e2e8f0"
                  }}
                />
                <Line type="monotone" dataKey="ok" stroke="#22c55e" strokeWidth={2} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          ) : (
            <div className="flex h-full items-center justify-center text-xs text-slate-500">
              Trend appears after at least two checks.
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs text-slate-500">
            {latest ? (
              <>Last checked {formatTime(latest.checkedAt)}</>
            ) : (
              <span className="inline-flex items-center gap-1">
                <AlertTriangle className="h-3.5 w-3.5" /> Waiting for initial check
              </span>
            )}
          </p>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={() => onRunCheck(domain.id)} disabled={loadingCheck}>
              <RefreshCw className="mr-1 h-3.5 w-3.5" />
              {loadingCheck ? "Checking..." : "Run check"}
            </Button>
            <Button variant="danger" size="sm" onClick={() => onDelete(domain.id)} disabled={deleting}>
              <Trash2 className="mr-1 h-3.5 w-3.5" />
              {deleting ? "Removing..." : "Remove"}
            </Button>
          </div>
        </div>

        <div className="rounded-md border border-slate-800 bg-slate-900/50 p-3 text-xs text-slate-400">
          <p className="inline-flex items-center gap-1 text-slate-300">
            <MailCheck className="h-3.5 w-3.5 text-cyan-300" />
            Regression alerts go to {domain.alertEmail}
          </p>
        </div>
      </CardContent>
    </Card>
  );
}
