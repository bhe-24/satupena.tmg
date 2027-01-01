"use client";

import * as React from "react";
import { detectAppMode } from "@/lib/platform";

const SPLASH_SESSION_KEY = "satupena_launch_splash_seen";

function isForcePreviewSplash(): boolean {
  try {
    return new URLSearchParams(window.location.search).get("splash") === "1";
  } catch {
    return false;
  }
}

function shouldShowLaunchSplash(): boolean {
  if (typeof window === "undefined") {
    return false;
  }
  if (isForcePreviewSplash()) {
    return true;
  }
  const mode = detectAppMode();
  const isStandalone =
    typeof window.matchMedia === "function" &&
    window.matchMedia("(display-mode: standalone)").matches;

  if (mode === "web" && !isStandalone) {
    return false;
  }

  try {
    return window.sessionStorage.getItem(SPLASH_SESSION_KEY) !== "1";
  } catch {
    return true;
  }
}

function clearBootDatasetFlag() {
  if (typeof document !== "undefined") {
    delete document.documentElement.dataset.launchSplash;
  }
}

export function AppLaunchSplash() {
  const [phase, setPhase] = React.useState<"hidden" | "showing" | "fading">(
    "hidden"
  );
  const [progress, setProgress] = React.useState(0);
  const [isAdmin, setIsAdmin] = React.useState(false);

  React.useEffect(() => {
    let rafStartId: number | null = null;
    let rafAnimId: number | null = null;
    let fadeTimerId: ReturnType<typeof setTimeout> | null = null;
    let hideTimerId: ReturnType<typeof setTimeout> | null = null;
    let cancelled = false;

    if (!shouldShowLaunchSplash()) {
      clearBootDatasetFlag();
      return;
    }

    const adminMode = detectAppMode() === "admin";
    const reducedMotion =
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const durationMs = reducedMotion ? 450 : 1350;

    rafStartId = window.requestAnimationFrame(() => {
      if (cancelled) return;
      setIsAdmin(adminMode);
      setPhase("showing");
      setProgress(12);

      const startedAt = performance.now();
      const tick = (now: number) => {
        if (cancelled) return;
        const elapsed = now - startedAt;
        const t = Math.min(1, elapsed / durationMs);
        const eased = 1 - Math.pow(1 - t, 2.2);
        const nextProgress = 12 + eased * 88;
        setProgress(nextProgress);

        if (t < 1) {
          rafAnimId = window.requestAnimationFrame(tick);
        } else {
          try {
            window.sessionStorage.setItem(SPLASH_SESSION_KEY, "1");
          } catch {
            // Abaikan bila sessionStorage dibatasi
          }
          clearBootDatasetFlag();
          fadeTimerId = setTimeout(() => {
            if (cancelled) return;
            setPhase("fading");
            hideTimerId = setTimeout(() => {
              if (cancelled) return;
              setPhase("hidden");
            }, 340);
          }, 120);
        }
      };

      rafAnimId = window.requestAnimationFrame(tick);
    });

    return () => {
      cancelled = true;
      if (rafStartId !== null) window.cancelAnimationFrame(rafStartId);
      if (rafAnimId !== null) window.cancelAnimationFrame(rafAnimId);
      if (fadeTimerId !== null) clearTimeout(fadeTimerId);
      if (hideTimerId !== null) clearTimeout(hideTimerId);
      clearBootDatasetFlag();
    };
  }, []);

  if (phase === "hidden") {
    return null;
  }

  return (
    <div
      role="status"
      aria-label="Memuat aplikasi Satupena"
      aria-live="polite"
      className={`fixed inset-0 z-[100] flex flex-col justify-between overflow-hidden bg-gradient-to-b from-[#0b4bb8] via-[#073a99] to-[#051d62] text-white transition-opacity duration-300 ${
        phase === "fading" ? "pointer-events-none opacity-0" : "opacity-100"
      }`}
    >
      {/* Latar kolase foto literasi Indonesia dengan nuansa biru yang memudar ke bawah */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-[47%] overflow-hidden bg-[#0a54c2]"
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/images/splash-literasi-collage.webp"
          alt=""
          className="h-full w-full object-cover object-center opacity-65 saturate-75"
        />
        <div className="absolute inset-0 bg-[#0b57c8]/45" />
        <div className="absolute inset-0 bg-gradient-to-b from-[#0c56c8]/25 via-[#0744a8]/60 via-70% to-[#073a99]" />
      </div>

      {/* Dekorasi pendar lembut di latar bawah */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-24 -left-16 h-64 w-64 rounded-full bg-[#19a9d6]/18 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-20 bottom-16 h-56 w-56 rounded-full bg-[#38bdf8]/12 blur-3xl"
      />

      {/* Konten Tengah */}
      <div className="relative z-10 flex flex-1 flex-col items-center justify-center px-7 pt-[28vh] text-center">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/images/logo-satupena-white.png"
          alt="Logo Satupena"
          className="h-24 w-24 object-contain drop-shadow-[0_8px_24px_rgba(0,0,0,0.22)]"
        />
        <p className="mt-3 text-[13px] font-extrabold tracking-[0.22em] text-white uppercase">
          {isAdmin ? "SATUPENA PENGURUS" : "SATUPENA"}
        </p>

        <h1 className="mt-6 text-[23px] font-bold leading-snug tracking-tight text-white">
          {isAdmin
            ? "Selamat Datang di Satupena Pengurus"
            : "Selamat Datang di Satupena"}
        </h1>
        <p className="mt-2.5 max-w-[300px] text-[13px] leading-relaxed text-[#dbeeff]/90">
          {isAdmin
            ? "Aplikasi ini berada di bawah naungan Satupena Kabupaten Temanggung untuk pengelolaan keanggotaan, moderasi karya, agenda literasi, serta penerbitan kartu dan sertifikat."
            : "Aplikasi ini berada di bawah naungan Perkumpulan Penulis Indonesia (Satupena) Kabupaten Temanggung sebagai ruang literasi digital, publikasi karya, perpustakaan, dan kegiatan anggota."}
        </p>
      </div>

      {/* Indikator Loading Cepat di Bagian Bawah (menggantikan tombol Let's Go) */}
      <div className="relative z-10 mx-auto w-full max-w-[300px] px-4 pb-10 pt-4">
        <div className="overflow-hidden rounded-full border border-white/20 bg-white/14 p-1.5 shadow-[0_10px_28px_rgba(3,17,56,0.32)] backdrop-blur-xs">
          <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#041a52]/55">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#18b8e8] via-[#22d3ee] to-[#7dd3fc] transition-[width] duration-75 ease-out"
              style={{ width: `${Math.round(progress)}%` }}
            />
          </div>
        </div>
        <div className="mt-2.5 flex items-center justify-center gap-2 text-[11.5px] font-semibold tracking-wide text-[#bfeaff]">
          <span
            aria-hidden="true"
            className="h-1.5 w-1.5 animate-pulse rounded-full bg-[#22d3ee]"
          />
          <span>
            {isAdmin ? "Memuat ruang pengurus..." : "Memuat ruang literasi..."}
          </span>
        </div>
      </div>
    </div>
  );
}
