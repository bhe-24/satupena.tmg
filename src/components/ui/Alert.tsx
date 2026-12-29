import { AlertCircle, CheckCircle2, Info, TriangleAlert } from "lucide-react";
import { cn } from "@/lib/utils";

type AlertVariant = "info" | "success" | "warning" | "error";

const styles: Record<AlertVariant, { box: string; icon: typeof Info }> = {
  info: {
    box: "border-[#d6eafa] bg-[#eaf4fc] text-[#0756a8]",
    icon: Info,
  },
  success: {
    box: "border-emerald-200 bg-emerald-50 text-emerald-900",
    icon: CheckCircle2,
  },
  warning: {
    box: "border-[#f0dfb9] bg-[#fff8e9] text-[#745a24]",
    icon: TriangleAlert,
  },
  error: {
    box: "border-red-200 bg-red-50 text-red-900",
    icon: AlertCircle,
  },
};

interface AlertProps {
  variant?: AlertVariant;
  title?: string;
  children: React.ReactNode;
  className?: string;
}

export function Alert({
  variant = "info",
  title,
  children,
  className,
}: AlertProps) {
  const { box, icon: Icon } = styles[variant];
  return (
    <div
      role={variant === "error" ? "alert" : "status"}
      className={cn(
        "flex items-start gap-3 rounded-xl border px-4 py-3 text-sm",
        box,
        className
      )}
    >
      <Icon className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
      <div className="min-w-0 space-y-0.5">
        {title ? <p className="font-bold">{title}</p> : null}
        <div className="text-[13px] leading-relaxed">{children}</div>
      </div>
    </div>
  );
}
