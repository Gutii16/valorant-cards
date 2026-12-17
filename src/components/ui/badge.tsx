import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1.5 rounded-sm border px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-[0.12em] transition-colors",
  {
    variants: {
      variant: {
        default: "border-white/15 bg-white/5 text-slate-200",
        crimson: "border-crimson-500/40 bg-crimson-500/15 text-crimson-300",
        common: "border-slate-500/40 bg-slate-500/15 text-slate-300",
        uncommon: "border-emerald-500/40 bg-emerald-500/15 text-emerald-300",
        rare: "border-sky-500/40 bg-sky-500/15 text-sky-300",
        epic: "border-purple-500/40 bg-purple-500/15 text-purple-300",
        legendary:
          "border-crimson-500/70 bg-gradient-to-r from-crimson-600/30 to-amber-500/20 text-crimson-200 shadow-[0_0_14px_rgba(255,46,76,0.28)]",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  },
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />;
}
