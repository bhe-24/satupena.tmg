"use client";

import * as React from "react";
import { Sparkles, X } from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";

const DISMISS_PREFIX = "satupena_newyear_dismissed_";
const listeners = new Set<() => void>();

function subscribe(callback: () => void): () => void {
  listeners.add(callback);
  const onStorage = (e: StorageEvent) => {
    if (e.key?.startsWith(DISMISS_PREFIX)) callback();
  };
  if (typeof window !== "undefined") {
    window.addEventListener("storage", onStorage);
  }
  return () => {
    listeners.delete(callback);
    if (typeof window !== "undefined") {
      window.removeEventListener("storage", onStorage);
    }
  };
}

function getClientBannerYear(): number | null {
  if (typeof window === "undefined") return null;
  const now = new Date();
  const isNewYearWeek =
    now.getMonth() === 0 && now.getDate() >= 1 && now.getDate() <= 7;
  if (!isNewYearWeek) return null;
  const year = now.getFullYear();
  try {
    if (window.localStorage.getItem(`${DISMISS_PREFIX}${year}`) === "1") {
      return null;
    }
  } catch {
    // Tampilkan bila storage tidak tersedia
  }
  return year;
}

/**
 * Menampilkan ucapan Selamat Tahun Baru secara otomatis setiap 1–7 Januari
 * mengikuti tahun berjalan pada perangkat pengguna.
 */
export function NewYearBanner() {
  const { t } = useLanguage();
  const bannerYear = React.useSyncExternalStore(
    subscribe,
    getClientBannerYear,
    () => null
  );

  if (!bannerYear) return null;

  const handleDismiss = () => {
    try {
      window.localStorage.setItem(`${DISMISS_PREFIX}${bannerYear}`, "1");
    } catch {
      // Abaikan storage error
    }
    listeners.forEach((cb) => cb());
  };

  return (
    <div
      role="status"
      aria-live="polite"
      className="relative mb-3 overflow-hidden rounded-2xl border border-[#d4ad52]/55 bg-gradient-to-r from-[#082c62] via-[#0756a8] to-[#087fc3] px-3.5 py-3 text-white shadow-[0_8px_22px_rgba(7,86,168,0.18)] sm:mb-4 sm:px-4 sm:py-3.5"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-6 -top-8 h-24 w-24 rounded-full bg-[#d4ad52]/20"
      />
      <div className="relative flex items-start gap-3">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#f0dfb9]/40 bg-[#fff8e9]/15 text-[#f0dfb9]">
          <Sparkles className="h-4.5 w-4.5" aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1 pr-1">
          <p className="text-[13.5px] font-extrabold leading-tight tracking-tight text-[#fff8e9] sm:text-[14.5px]">
            {t.newYear.title(bannerYear)}
          </p>
          <p className="mt-0.5 text-[11.5px] leading-relaxed text-[#dbeeff] sm:text-[12.5px]">
            {t.newYear.message}
          </p>
        </div>
        <button
          type="button"
          onClick={handleDismiss}
          aria-label={t.newYear.closeAria}
          className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-white/80 transition-colors hover:bg-white/15 hover:text-white cursor-pointer"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
