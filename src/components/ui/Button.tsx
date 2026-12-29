import * as React from "react";
import { cn } from "@/lib/utils";

type ButtonVariant = "primary" | "secondary" | "outline" | "ghost" | "danger";
type ButtonSize = "sm" | "md" | "lg";

const variantClasses: Record<ButtonVariant, string> = {
  primary:
    "bg-gradient-to-r from-[#087fc3] to-[#0756a8] text-white hover:from-[#0772b0] hover:to-[#064a92] active:from-[#066399] active:to-[#053f7d] border border-transparent shadow-[0_2px_10px_rgba(7,86,168,0.18)]",
  secondary:
    "bg-[#e8f2fb] text-[#0756a8] hover:bg-[#d6eafa] active:bg-[#c6e0f7] border border-[#cbdceb]",
  outline:
    "bg-white text-[#0756a8] hover:bg-[#f5f8fc] active:bg-[#e8f2fb] border border-[#cbdceb]",
  ghost:
    "bg-transparent text-[#43556b] hover:bg-[#edf2f8] hover:text-[#14263b] active:bg-[#e4ebf2] border border-transparent",
  danger:
    "bg-red-700 text-white hover:bg-red-800 active:bg-red-900 border border-red-700",
};

const sizeClasses: Record<ButtonSize, string> = {
  sm: "h-9 px-3.5 text-xs gap-1.5",
  md: "h-11 px-5 text-sm gap-2",
  lg: "h-12 px-6 text-sm gap-2.5",
};

export function buttonClasses({
  variant = "primary",
  size = "md",
  className,
}: {
  variant?: ButtonVariant;
  size?: ButtonSize;
  className?: string;
} = {}) {
  return cn(
    "inline-flex items-center justify-center rounded-[11px] font-bold whitespace-nowrap transition-all duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#087fc3] disabled:pointer-events-none disabled:opacity-55 cursor-pointer",
    variantClasses[variant],
    sizeClasses[size],
    className
  );
}

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = "primary", size = "md", type = "button", ...props }, ref) => {
    return (
      <button
        ref={ref}
        type={type}
        className={buttonClasses({ variant, size, className })}
        {...props}
      />
    );
  }
);
Button.displayName = "Button";
