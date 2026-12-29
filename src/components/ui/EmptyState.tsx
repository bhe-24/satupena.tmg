import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

interface EmptyStateProps {
  icon: LucideIcon;
  title: string;
  description: string;
  action?: React.ReactNode;
  className?: string;
}

export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  className,
}: EmptyStateProps) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center rounded-xl border border-dashed border-[#cbdceb] bg-surface px-4 py-6 text-center sm:rounded-2xl sm:px-6 sm:py-9",
        className
      )}
    >
      <div className="mb-2.5 flex h-10 w-10 items-center justify-center rounded-xl bg-[#e8f2fb] text-[#0756a8] sm:mb-3 sm:h-11 sm:w-11 sm:rounded-2xl">
        <Icon className="h-[18px] w-[18px] sm:h-5 sm:w-5" aria-hidden="true" />
      </div>
      <h3 className="text-[13px] font-bold text-ink sm:text-sm">{title}</h3>
      <p className="mt-1 max-w-md text-xs leading-relaxed text-ink-muted sm:text-[13px]">
        {description}
      </p>
      {action ? <div className="mt-3.5 sm:mt-5">{action}</div> : null}
    </div>
  );
}
