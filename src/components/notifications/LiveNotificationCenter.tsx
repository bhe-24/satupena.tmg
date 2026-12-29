"use client";

import Link from "next/link";
import { BellRing, X } from "lucide-react";
import { useNotifications } from "@/context/NotificationContext";

export function LiveNotificationCenter() {
  const { activeToast, dismissToast } = useNotifications();

  if (!activeToast) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed inset-x-3 top-[calc(env(safe-area-inset-top)+0.65rem)] z-[60] mx-auto max-w-md animate-in fade-in slide-in-from-top-3 duration-200"
    >
      <div className="flex items-start gap-3 rounded-2xl border border-[#b7d3ec] bg-white p-3.5 text-ink shadow-[0_14px_38px_rgba(7,86,168,0.22)]">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#0756a8] text-white">
          <BellRing className="h-5 w-5" aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[13px] font-extrabold leading-snug text-ink">
            {activeToast.title}
          </p>
          <p className="mt-0.5 text-xs leading-relaxed text-ink-muted line-clamp-2">
            {activeToast.message}
          </p>
          {activeToast.href ? (
            <Link
              href={activeToast.href}
              onClick={dismissToast}
              className="mt-1.5 inline-block text-xs font-bold text-[#0756a8] hover:underline underline-offset-4"
            >
              Buka sekarang
            </Link>
          ) : null}
        </div>
        <button
          type="button"
          onClick={dismissToast}
          aria-label="Tutup pemberitahuan"
          className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-ink-muted hover:bg-surface-muted hover:text-ink cursor-pointer"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
