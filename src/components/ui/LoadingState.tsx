import { Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

interface LoadingStateProps {
  label?: string;
  className?: string;
}

export function LoadingState({
  label = "Memuat data...",
  className,
}: LoadingStateProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={cn(
        "flex items-center justify-center gap-2.5 rounded-xl border border-border bg-surface px-6 py-10 text-sm text-ink-muted",
        className
      )}
    >
      <Loader2 className="h-4 w-4 animate-spin text-navy-800" aria-hidden="true" />
      <span>{label}</span>
    </div>
  );
}
