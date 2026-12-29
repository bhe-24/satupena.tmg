import * as React from "react";
import { cn } from "@/lib/utils";

type BadgeVariant = "navy" | "gold" | "neutral" | "success" | "warning" | "danger";

const variantStyles: Record<BadgeVariant, string> = {
  navy: "bg-[#eaf4fc] text-[#0756a8] border-[#d6eafa]",
  gold: "bg-[#fff8e9] text-[#745a24] border-[#f0dfb9]",
  neutral: "bg-surface-muted text-ink-muted border-border",
  success: "bg-emerald-50 text-emerald-800 border-emerald-200",
  warning: "bg-amber-50 text-amber-800 border-amber-200",
  danger: "bg-red-50 text-red-800 border-red-200",
};

interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: BadgeVariant;
}

export function Badge({
  className,
  variant = "neutral",
  ...props
}: BadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-bold whitespace-nowrap",
        variantStyles[variant],
        className
      )}
      {...props}
    />
  );
}
