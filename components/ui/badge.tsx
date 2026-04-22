import { cva, type VariantProps } from "class-variance-authority";
import type { HTMLAttributes } from "react";
import { cn } from "@/lib/utils";

const badgeVariants = cva("inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold", {
  variants: {
    variant: {
      healthy: "bg-[#1a3d2b] text-[#7ee787]",
      degraded: "bg-[#3d341a] text-[#f2cc60]",
      failed: "bg-[#3d1d1a] text-[#ff7b72]",
      neutral: "bg-[#1f2937] text-[#8b949e]"
    }
  },
  defaultVariants: {
    variant: "neutral"
  }
});

export interface BadgeProps extends HTMLAttributes<HTMLSpanElement>, VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ variant, className }))} {...props} />;
}
