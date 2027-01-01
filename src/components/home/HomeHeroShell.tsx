"use client";

import Link from "next/link";
import {
  ArrowRight,
  Bell,
  BookOpenText,
  CalendarDays,
  Download,
  Info,
  Library,
  Newspaper,
  Smartphone,
  Users,
} from "lucide-react";
import { useAppMode } from "@/context/AppModeContext";
import { useAuth } from "@/context/AuthContext";
import { useNotifications } from "@/context/NotificationContext";

const WEB_QUICK_MENU = [
  { href: "/karya", label: "Ruang Karya", desc: "Puisi, cerpen & esai", icon: BookOpenText },
  { href: "/perpustakaan", label: "Perpustakaan", desc: "Koleksi buku digital", icon: Library },
  { href: "/kegiatan", label: "Agenda", desc: "Jadwal literasi", icon: CalendarDays },
  { href: "/anggota", label: "Anggota", desc: "Direktori penulis", icon: Users },
  { href: "/berita", label: "Berita", desc: "Kabar organisasi", icon: Newspaper },
  { href: "/informasi", label: "Informasi", desc: "Profil & layanan", icon: Info },
];

// Khusus aplikasi Android & mobile: 2x2 horizontal grid tanpa duplikasi bottom nav & tanpa teks terpotong
const APP_QUICK_MENU = [
  { href: "/perpustakaan", label: "Perpustakaan", desc: "Buku & arsip", icon: Library },
  { href: "/berita", label: "Berita", desc: "Kabar terbaru", icon: Newspaper },
  { href: "/portal/notifikasi", label: "Pengumuman", desc: "Info resmi", icon: Bell },
  { href: "/informasi", label: "Informasi", desc: "Profil & kontak", icon: Info },
];

export function HomeHeroShell() {
  const { isMemberApp, isWeb } = useAppMode();
  const { profile, member, firebaseUser, isAuthenticated, loading } = useAuth();
  const { unreadCount } = useNotifications();

  if (isMemberApp) {
    const rawName =
      profile?.displayName ||
      member?.fullName ||
      firebaseUser?.displayName ||
      profile?.email?.split("@")[0] ||
      firebaseUser?.email?.split("@")[0] ||
      "";
    const firstName = rawName.trim().split(/\s+/)[0] || "Sahabat Literasi";
    const statusLabel =
      member?.membershipStatus === "ACTIVE" ? "Anggota Aktif" : "Portal Anggota";

    return (
      <>
        {/* Kartu sapaan putih bersih — langsung tampil sesuai cache sesi tanpa kedipan */}
        <section className="rounded-2xl border border-border bg-white p-4 shadow-[0_2px_8px_rgba(9,42,82,0.04)]">
          {isAuthenticated ? (
            <>
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h1 className="truncate text-[19px] font-extrabold leading-snug tracking-tight text-ink">
                    Halo, {firstName}
                  </h1>
                  <p className="mt-1 text-[13px] leading-relaxed text-ink-muted">
                    Akses cepat perpustakaan, pengumuman resmi, dan kabar komunitas.
                  </p>
                </div>
                <Link
                  href="/portal"
                  className="shrink-0 rounded-full border border-[#cbdceb] bg-[#f4f9ff] px-2.5 py-1 text-[11px] font-bold text-[#0756a8]"
                >
                  {statusLabel}
                </Link>
              </div>
            </>
          ) : loading ? (
            <>
              <h1 className="text-[19px] font-extrabold leading-snug tracking-tight text-ink">
                Satupena Temanggung
              </h1>
              <p className="mt-1 text-[13px] leading-relaxed text-ink-muted">
                Akses cepat perpustakaan, pengumuman resmi, dan kabar komunitas.
              </p>
            </>
          ) : (
            <>
              <h1 className="text-[19px] font-extrabold leading-snug tracking-tight text-ink">
                Selamat Datang
              </h1>
              <p className="mt-1 text-[13px] leading-relaxed text-ink-muted">
                Akses cepat perpustakaan, pengumuman resmi, dan kabar komunitas.
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                <Link
                  href="/masuk"
                  className="inline-flex min-h-[42px] items-center rounded-[10px] bg-[#0756a8] px-4 text-[13px] font-extrabold text-white"
                >
                  Masuk Akun
                </Link>
                <Link
                  href="/bergabung"
                  className="inline-flex min-h-[42px] items-center rounded-[10px] border border-[#cbdceb] bg-[#f4f9ff] px-4 text-[13px] font-bold text-[#0756a8]"
                >
                  Daftar Anggota
                </Link>
              </div>
            </>
          )}
        </section>

        {/* Grid 2x2 horizontal lapang: nol teks terpotong & sangat mudah disentuh */}
        <section aria-label="Menu pintasan" className="mt-3.5">
          <div className="grid grid-cols-2 gap-2.5">
            {APP_QUICK_MENU.map(({ href, label, desc, icon: Icon }) => (
              <Link
                key={href}
                href={href}
                className="flex min-h-[64px] items-center gap-2 rounded-2xl border border-border bg-white px-2.5 py-2.5 text-left shadow-[0_2px_6px_rgba(9,42,82,0.03)] transition-colors active:bg-[#e8f2fb]"
              >
                <span className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#e8f2fb] to-[#d6eafa] text-[#0756a8]">
                  <Icon className="h-[18px] w-[18px]" aria-hidden="true" />
                  {href === "/portal/notifikasi" && unreadCount > 0 ? (
                    <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#e11d48] px-1 text-[9px] font-extrabold text-white">
                      {unreadCount > 9 ? "9+" : unreadCount}
                    </span>
                  ) : null}
                </span>
                <div className="min-w-0">
                  <p className="text-[12px] font-bold leading-tight text-ink">
                    {label}
                  </p>
                  <p className="mt-0.5 truncate text-[10.5px] leading-tight text-ink-muted">
                    {desc}
                  </p>
                </div>
              </Link>
            ))}
          </div>
        </section>
      </>
    );
  }

  // Mode Website: Informatif + CTA langsung Unduh APK Android resmi dari GitHub Releases
  return (
    <>
      <section className="relative overflow-hidden rounded-[18px] bg-gradient-to-br from-[#087fc3] via-[#0756a8] to-[#082c62] p-5 text-white shadow-[0_10px_28px_rgba(7,86,168,0.16)] sm:rounded-[22px] sm:p-8 lg:p-9">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-12 -top-12 h-48 w-48 rounded-full bg-[#19a9d6]/20"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-16 left-1/3 h-36 w-36 rounded-full bg-white/6"
        />

        <div className="relative grid items-center gap-6 lg:grid-cols-12">
          <div className="lg:col-span-8">
            <p className="text-[11px] font-extrabold tracking-[0.14em] text-[#bfeaff] uppercase">
              Perkumpulan Penulis Indonesia · Kab. Temanggung
            </p>
            <h1 className="mt-2 text-2xl font-extrabold leading-[1.18] tracking-tight sm:text-4xl lg:text-[42px]">
              Aksara Menghubungkan Kita
            </h1>
            <p className="mt-2.5 max-w-xl text-[14px] leading-relaxed text-[#dbeeff] sm:text-base">
              Portal resmi komunitas penulis Kabupaten Temanggung untuk membaca
              karya sastra, mengikuti kegiatan literasi, mengakses perpustakaan
              digital, dan mengunduh aplikasi Android resmi.
            </p>

            <div className="mt-5 flex flex-wrap gap-2.5">
              <Link
                href="/bergabung"
                className="inline-flex min-h-[44px] items-center gap-2 rounded-[11px] bg-white px-4 text-[13px] font-extrabold text-[#0756a8] shadow-xs transition-colors hover:bg-[#e8f2fb] sm:px-5 sm:text-sm"
              >
                Bergabung Anggota
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              {isWeb ? (
                <Link
                  href="/unduh"
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-[11px] border border-[#f0dfb9]/75 bg-[#fff8e9] px-4 text-[13px] font-extrabold text-[#745a24] transition-colors hover:bg-[#f9efd3] sm:px-5 sm:text-sm"
                >
                  <Download className="h-4 w-4" aria-hidden="true" />
                  Unduh Aplikasi (.APK)
                </Link>
              ) : null}
              <Link
                href="/karya"
                className="inline-flex min-h-[44px] items-center rounded-[11px] border border-white/25 bg-white/12 px-4 text-[13px] font-bold text-white transition-colors hover:bg-white/20 sm:text-sm"
              >
                Jelajahi Karya
              </Link>
            </div>
          </div>

          <div className="hidden lg:col-span-4 lg:flex lg:justify-end">
            <div className="w-full max-w-[270px] rounded-2xl border border-white/20 bg-white/10 p-5 text-center backdrop-blur-xs">
              <div className="mx-auto flex h-24 w-24 items-center justify-center rounded-[18px] border-2 border-white bg-white p-2 shadow-md">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/images/logo-satupena-hd.png"
                  alt="Logo Resmi Satupena Temanggung"
                  className="h-full w-full object-contain"
                />
              </div>
              <p className="mt-4 text-xs font-extrabold tracking-wide text-white uppercase">
                Satupena Temanggung
              </p>
              <p className="mt-0.5 text-[11px] font-medium text-[#d8e7f7]">
                Keanggotaan Gratis · Kartu QR 5 Tahun
              </p>
              <Link
                href="/unduh"
                className="mt-4 inline-flex items-center gap-1.5 rounded-full border border-white/30 bg-white/15 px-3 py-1 text-[11px] font-bold text-white hover:bg-white/25"
              >
                <Smartphone className="h-3.5 w-3.5" aria-hidden="true" />
                Tersedia Aplikasi Umum &amp; Pengurus
              </Link>
            </div>
          </div>
        </div>
      </section>

      <section aria-label="Menu utama" className="mt-4 sm:mt-5">
        <div className="grid grid-cols-2 gap-2.5 sm:hidden">
          {APP_QUICK_MENU.map(({ href, label, desc, icon: Icon }) => (
            <Link
              key={href}
              href={href}
              className="flex min-h-[64px] items-center gap-2 rounded-2xl border border-border bg-white px-2.5 py-2.5 text-left shadow-[0_2px_6px_rgba(9,42,82,0.03)]"
            >
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#e8f2fb] to-[#d6eafa] text-[#0756a8]">
                <Icon className="h-[18px] w-[18px]" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="text-[12px] font-bold leading-tight text-ink">
                  {label}
                </p>
                <p className="mt-0.5 truncate text-[10.5px] leading-tight text-ink-muted">
                  {desc}
                </p>
              </div>
            </Link>
          ))}
        </div>
        <div className="hidden sm:grid sm:grid-cols-6 sm:gap-3">
          {WEB_QUICK_MENU.map(({ href, label, desc, icon: Icon }) => (
            <Link
              key={href}
              href={href}
              className="group flex flex-col items-center rounded-2xl border border-border bg-white p-3.5 text-center shadow-[0_2px_6px_rgba(9,42,82,0.03)] transition-all hover:border-[#b7d3ec] hover:shadow-[0_6px_16px_rgba(7,86,168,0.08)]"
            >
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-[#e8f2fb] to-[#d6eafa] text-[#0756a8] transition-transform group-hover:scale-105">
                <Icon className="h-[19px] w-[19px]" aria-hidden="true" />
              </span>
              <span className="mt-2 text-xs font-extrabold leading-tight text-ink">
                {label}
              </span>
              <span className="mt-0.5 text-[11px] leading-tight text-ink-muted">
                {desc}
              </span>
            </Link>
          ))}
        </div>
      </section>
    </>
  );
}
