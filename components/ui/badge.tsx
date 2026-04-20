import * as React from "react";

import { cn } from "@/lib/utils";

type BadgeProps = React.HTMLAttributes<HTMLSpanElement> & {
  tone?: "ok" | "warn" | "error" | "neutral";
};

const toneStyles: Record<NonNullable<BadgeProps["tone"]>, string> = {
  ok: "bg-emerald-500/20 text-emerald-300 border-emerald-500/30",
  warn: "bg-amber-500/20 text-amber-300 border-amber-500/30",
  error: "bg-red-500/20 text-red-300 border-red-500/30",
  neutral: "bg-slate-500/20 text-slate-300 border-slate-500/30"
};

export function Badge({ className, tone = "neutral", ...props }: BadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full border px-2.5 py-1 text-xs font-medium",
        toneStyles[tone],
        className
      )}
      {...props}
    />
  );
}
