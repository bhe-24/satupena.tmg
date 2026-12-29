"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  ArrowLeft,
  Bell,
  Download,
  LogOut,
  Menu,
  Search,
  Shield,
  UserRound,
  X,
} from "lucide-react";
import { SatupenaLogo } from "@/components/brand/SatupenaLogo";
import { useAuth } from "@/context/AuthContext";
import { useAppMode } from "@/context/AppModeContext";
import { useNotifications } from "@/context/NotificationContext";
import { isAdminRole } from "@/lib/auth/permissions";
import { cn } from "@/lib/utils";

const PRIMARY_LINKS = [
  { href: "/", label: "Beranda" },
  { href: "/karya", label: "Karya" },
  { href: "/kegiatan", label: "Kegiatan" },
  { href: "/anggota", label: "Anggota" },
  { href: "/perpustakaan", label: "Perpustakaan" },
  { href: "/berita", label: "Berita" },
  { href: "/informasi", label: "Informasi" },
];

const MOBILE_DRAWER_WEB_LINKS = [
  ...PRIMARY_LINKS,
  { href: "/unduh", label: "Unduh Aplikasi APK" },
  { href: "/tentang", label: "Tentang" },
  { href: "/pendaftaran", label: "Info Keanggotaan" },
  { href: "/kebijakan-privasi", label: "Kebijakan Privasi" },
];

const MOBILE_DRAWER_MEMBER_LINKS = [
  { href: "/perpustakaan", label: "Perpustakaan" },
  { href: "/berita", label: "Berita & Kabar" },
  { href: "/portal/notifikasi", label: "Pengumuman" },
  { href: "/portal/kontribusi", label: "Kontribusi Saya" },
  { href: "/informasi", label: "Informasi Organisasi" },
  { href: "/tentang", label: "Tentang Satupena" },
  { href: "/pendaftaran", label: "Info Keanggotaan" },
  { href: "/kebijakan-privasi", label: "Kebijakan Privasi" },
];

const MOBILE_DRAWER_ADMIN_LINKS = [
  { href: "/admin", label: "Ringkasan" },
  { href: "/admin/pendaftaran", label: "Verifikasi Pendaftar" },
  { href: "/admin/anggota", label: "Kelola Anggota" },
  { href: "/admin/moderasi", label: "Moderasi Karya" },
  { href: "/admin/agenda", label: "Kegiatan & Presensi" },
  { href: "/admin/sertifikat", label: "Sertifikat Digital" },
  { href: "/admin/notifikasi", label: "Pusat Pengumuman" },
  { href: "/admin/kontribusi", label: "Kontribusi Anggota" },
  { href: "/admin/buku", label: "Buku & Arsip" },
  { href: "/admin/berita", label: "Kelola Berita" },
  { href: "/admin/laporan", label: "Laporan Operasional" },
  { href: "/admin/struktur", label: "Struktur Pengurus" },
  { href: "/admin/dokumentasi", label: "Dokumentasi" },
  { href: "/admin/audit", label: "Audit Log" },
  { href: "/admin/pengaturan", label: "Pengaturan" },
  { href: "/admin/developer", label: "Konsol Developer" },
];

function getMobileHeaderMeta(pathname: string): { title: string; parentHref: string } {
  if (pathname === "/karya") return { title: "Ruang Karya", parentHref: "/" };
  if (pathname.startsWith("/karya/")) return { title: "Detail Karya", parentHref: "/karya" };
  if (pathname === "/kegiatan") return { title: "Agenda Kegiatan", parentHref: "/" };
  if (pathname.startsWith("/kegiatan/")) return { title: "Detail Kegiatan", parentHref: "/kegiatan" };
  if (pathname === "/anggota") return { title: "Direktori Anggota", parentHref: "/" };
  if (pathname.startsWith("/anggota/")) return { title: "Profil Penulis", parentHref: "/anggota" };
  if (pathname === "/perpustakaan") return { title: "Perpustakaan & Arsip", parentHref: "/" };
  if (pathname.startsWith("/perpustakaan/")) return { title: "Detail Buku", parentHref: "/perpustakaan" };
  if (pathname === "/berita") return { title: "Berita & Kabar", parentHref: "/" };
  if (pathname.startsWith("/berita/")) return { title: "Detail Berita", parentHref: "/berita" };
  if (pathname === "/tentang") return { title: "Tentang Satupena", parentHref: "/" };
  if (pathname === "/informasi") return { title: "Informasi Organisasi", parentHref: "/" };
  if (pathname === "/unduh") return { title: "Unduh Aplikasi Android", parentHref: "/" };
  if (pathname === "/pendaftaran") return { title: "Info Keanggotaan", parentHref: "/" };
  if (pathname === "/kebijakan-privasi") return { title: "Kebijakan Privasi", parentHref: "/informasi" };
  if (pathname === "/masuk") return { title: "Masuk Akun", parentHref: "/" };
  if (pathname === "/bergabung") return { title: "Daftar Anggota", parentHref: "/" };
  if (pathname === "/offline") return { title: "Sedang Luring", parentHref: "/" };
  if (pathname.startsWith("/verifikasi/sertifikat/"))
    return { title: "Verifikasi Sertifikat", parentHref: "/" };
  if (pathname.startsWith("/verifikasi/")) return { title: "Verifikasi Kartu", parentHref: "/" };

  if (pathname === "/portal") return { title: "Akun & Kartu", parentHref: "/" };
  if (pathname === "/portal/kartu") return { title: "Kartu Anggota", parentHref: "/portal" };
  if (pathname === "/portal/karya") return { title: "Karya Saya", parentHref: "/portal" };
  if (pathname === "/portal/karya/tulis") return { title: "Tulis Karya", parentHref: "/portal/karya" };
  if (pathname === "/portal/kegiatan") return { title: "Kegiatan & Sertifikat", parentHref: "/portal" };
  if (pathname === "/portal/notifikasi") return { title: "Pengumuman & Notifikasi", parentHref: "/portal" };
  if (pathname === "/portal/kontribusi") return { title: "Riwayat Kontribusi", parentHref: "/portal" };
  if (pathname === "/portal/profil") return { title: "Profil & Akun", parentHref: "/portal" };

  if (pathname === "/admin") return { title: "Satupena Pengurus", parentHref: "/admin" };
  if (pathname === "/admin/pendaftaran") return { title: "Verifikasi Pendaftar", parentHref: "/admin" };
  if (pathname === "/admin/anggota") return { title: "Anggota & Perpanjangan", parentHref: "/admin" };
  if (pathname === "/admin/moderasi") return { title: "Moderasi Karya", parentHref: "/admin" };
  if (pathname === "/admin/berita") return { title: "Kelola Berita", parentHref: "/admin" };
  if (pathname === "/admin/agenda") return { title: "Kegiatan & Presensi", parentHref: "/admin" };
  if (pathname === "/admin/sertifikat") return { title: "Sertifikat Digital", parentHref: "/admin" };
  if (pathname === "/admin/buku") return { title: "Buku & Arsip", parentHref: "/admin" };
  if (pathname === "/admin/struktur") return { title: "Struktur Pengurus", parentHref: "/admin" };
  if (pathname === "/admin/dokumentasi") return { title: "Dokumentasi", parentHref: "/admin" };
  if (pathname === "/admin/notifikasi") return { title: "Pusat Pengumuman", parentHref: "/admin" };
  if (pathname === "/admin/kontribusi") return { title: "Kontribusi Anggota", parentHref: "/admin" };
  if (pathname === "/admin/laporan") return { title: "Laporan Operasional", parentHref: "/admin" };
  if (pathname === "/admin/audit") return { title: "Audit Log", parentHref: "/admin" };
  if (pathname === "/admin/pengaturan") return { title: "Pengaturan Sistem", parentHref: "/admin" };
  if (pathname === "/admin/developer") return { title: "Konsol Developer", parentHref: "/admin" };

  return { title: "Satupena Temanggung", parentHref: "/" };
}

export function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const { firebaseUser, profile, loading, signOut } = useAuth();
  const { isAdminApp, isMemberApp, isWeb } = useAppMode();
  const { unreadCount } = useNotifications();
  const [menuOpen, setMenuOpen] = React.useState(false);

  const inAdminZone = isAdminApp || pathname.startsWith("/admin");
  const isAdmin = isAdminRole(profile?.role);
  const isRootHome = inAdminZone ? pathname === "/admin" : pathname === "/";
  const mobileMeta = getMobileHeaderMeta(pathname);

  const handleSignOut = async () => {
    await signOut();
    setMenuOpen(false);
    router.push(isAdminApp ? "/admin" : "/");
  };

  const isActive = (href: string) => {
    if (href === "/") return pathname === "/";
    if (href === "/admin") return pathname === "/admin";
    return pathname.startsWith(href);
  };

  const handleMobileBack = () => {
    setMenuOpen(false);
    if (typeof window !== "undefined" && window.history.length > 1) {
      router.back();
    } else {
      router.push(mobileMeta.parentHref);
    }
  };

  const drawerLinks = inAdminZone
    ? MOBILE_DRAWER_ADMIN_LINKS
    : isMemberApp
      ? MOBILE_DRAWER_MEMBER_LINKS
      : MOBILE_DRAWER_WEB_LINKS;

  return (
    <header
      className={cn(
        "sticky top-0 z-40 border-b border-white/10 text-white pt-safe transition-colors",
        inAdminZone
          ? "bg-[#092f68] shadow-[0_2px_12px_rgba(9,47,104,0.28)]"
          : "bg-[#0756a8] shadow-[0_2px_12px_rgba(7,86,168,0.16)]"
      )}
    >
      {/* Header Mobile: seamless menempel hingga kamera depan / status bar */}
      <div
        className={cn(
          "mx-auto flex max-w-6xl items-center justify-between gap-2 px-3.5 lg:hidden",
          isRootHome ? "h-14" : "h-[52px]"
        )}
      >
        {isRootHome ? (
          <>
            <Link
              href={inAdminZone ? "/admin" : "/"}
              className="shrink-0 rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
              onClick={() => setMenuOpen(false)}
            >
              <SatupenaLogo
                size={34}
                inverted
                subtitle={inAdminZone ? "Pengurus" : "Temanggung"}
              />
            </Link>
            <div className="flex items-center gap-1.5">
              {!inAdminZone ? (
                <Link
                  href="/karya"
                  aria-label="Cari karya"
                  className="inline-flex h-10 w-10 items-center justify-center rounded-[10px] border border-white/20 text-white transition-colors hover:bg-white/15"
                  onClick={() => setMenuOpen(false)}
                >
                  <Search className="h-[18px] w-[18px]" aria-hidden="true" />
                </Link>
              ) : null}
              <Link
                href={inAdminZone ? "/admin/notifikasi" : "/portal/notifikasi"}
                aria-label="Notifikasi dan pengumuman"
                className="relative inline-flex h-10 w-10 items-center justify-center rounded-[10px] border border-white/20 text-white transition-colors hover:bg-white/15"
                onClick={() => setMenuOpen(false)}
              >
                <Bell className="h-[18px] w-[18px]" aria-hidden="true" />
                {unreadCount > 0 ? (
                  <span
                    className={cn(
                      "absolute -right-1 -top-1 flex min-w-[18px] h-[18px] items-center justify-center rounded-full bg-[#e11d48] px-1 text-[10px] font-extrabold text-white ring-2",
                      inAdminZone ? "ring-[#092f68]" : "ring-[#0756a8]"
                    )}
                  >
                    {unreadCount > 9 ? "9+" : unreadCount}
                  </span>
                ) : null}
              </Link>
              <button
                type="button"
                onClick={() => setMenuOpen((prev) => !prev)}
                aria-expanded={menuOpen}
                aria-controls="mobile-nav-drawer"
                aria-label={menuOpen ? "Tutup menu navigasi" : "Buka menu navigasi"}
                className="inline-flex h-10 w-10 items-center justify-center rounded-[10px] border border-white/25 text-white transition-colors hover:bg-white/15 cursor-pointer"
              >
                {menuOpen ? (
                  <X className="h-[19px] w-[19px]" aria-hidden="true" />
                ) : (
                  <Menu className="h-[19px] w-[19px]" aria-hidden="true" />
                )}
              </button>
            </div>
          </>
        ) : (
          <>
            <div className="flex min-w-0 items-center gap-2">
              <button
                type="button"
                onClick={handleMobileBack}
                aria-label="Kembali"
                className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] text-white transition-colors hover:bg-white/15 active:bg-white/25 cursor-pointer"
              >
                <ArrowLeft className="h-5 w-5" aria-hidden="true" />
              </button>
              <span className="truncate text-[16px] font-extrabold tracking-tight text-white">
                {mobileMeta.title}
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              {!inAdminZone && isMemberApp ? (
                <Link
                  href="/portal/notifikasi"
                  aria-label="Pengumuman dan notifikasi"
                  className="relative inline-flex h-10 w-10 items-center justify-center rounded-[10px] border border-white/20 text-white"
                >
                  <Bell className="h-[18px] w-[18px]" aria-hidden="true" />
                  {unreadCount > 0 ? (
                    <span className="absolute -right-1 -top-1 flex min-w-[18px] h-[18px] items-center justify-center rounded-full bg-[#e11d48] px-1 text-[10px] font-extrabold text-white ring-2 ring-[#0756a8]">
                      {unreadCount > 9 ? "9+" : unreadCount}
                    </span>
                  ) : null}
                </Link>
              ) : null}
              <button
                type="button"
                onClick={() => setMenuOpen((prev) => !prev)}
                aria-expanded={menuOpen}
                aria-controls="mobile-nav-drawer"
                aria-label={menuOpen ? "Tutup menu navigasi" : "Buka menu navigasi"}
                className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] border border-white/25 text-white transition-colors hover:bg-white/15 cursor-pointer"
              >
                {menuOpen ? (
                  <X className="h-[19px] w-[19px]" aria-hidden="true" />
                ) : (
                  <Menu className="h-[19px] w-[19px]" aria-hidden="true" />
                )}
              </button>
            </div>
          </>
        )}
      </div>

      {/* Header Desktop penuh */}
      <div className="mx-auto hidden h-16 max-w-6xl items-center justify-between gap-3 px-6 lg:flex">
        <Link
          href={inAdminZone ? "/admin" : "/"}
          className="shrink-0 rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
        >
          <SatupenaLogo
            size={38}
            inverted
            subtitle={inAdminZone ? "Pengurus & Admin" : "Temanggung"}
          />
        </Link>

        <nav aria-label="Navigasi utama" className="flex items-center gap-0.5">
          {PRIMARY_LINKS.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className={cn(
                "rounded-[10px] px-3 py-2 text-[13px] transition-colors",
                isActive(link.href)
                  ? "bg-white/18 font-semibold text-white"
                  : "font-medium text-[#d8e7f7] hover:bg-white/10 hover:text-white"
              )}
            >
              {link.label}
            </Link>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          {isWeb && !inAdminZone ? (
            <Link
              href="/unduh"
              className="inline-flex h-9 items-center gap-1.5 rounded-[10px] border border-white/25 bg-white/10 px-3 text-xs font-bold text-white transition-colors hover:bg-white/20"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              Unduh APK
            </Link>
          ) : null}

          {loading ? (
            <div className="h-9 w-28 animate-pulse rounded-[10px] bg-white/15" />
          ) : firebaseUser ? (
            <>
              <Link
                href="/portal/notifikasi"
                aria-label="Notifikasi"
                className="relative inline-flex h-9 w-9 items-center justify-center rounded-[10px] border border-white/20 text-white hover:bg-white/15"
              >
                <Bell className="h-4 w-4" aria-hidden="true" />
                {unreadCount > 0 ? (
                  <span className="absolute -right-1 -top-1 flex min-w-[16px] h-[16px] items-center justify-center rounded-full bg-[#e11d48] px-1 text-[9px] font-extrabold text-white">
                    {unreadCount > 9 ? "9+" : unreadCount}
                  </span>
                ) : null}
              </Link>
              {isAdmin && !isMemberApp ? (
                <Link
                  href="/admin"
                  className="inline-flex h-9 items-center gap-1.5 rounded-[10px] border border-white/20 bg-[#082552] px-3 text-xs font-bold text-white transition-colors hover:bg-[#061b3d]"
                >
                  <Shield className="h-3.5 w-3.5" aria-hidden="true" />
                  Admin
                </Link>
              ) : null}
              <Link
                href="/portal"
                className="inline-flex h-9 items-center gap-1.5 rounded-[10px] bg-white px-3.5 text-xs font-bold text-[#0756a8] transition-colors hover:bg-[#e8f2fb]"
              >
                <UserRound className="h-3.5 w-3.5" aria-hidden="true" />
                Portal
              </Link>
              <button
                type="button"
                onClick={handleSignOut}
                aria-label="Keluar dari akun"
                className="inline-flex h-9 items-center gap-1.5 rounded-[10px] px-2.5 text-xs font-semibold text-[#dbeeff] transition-colors hover:bg-white/12 hover:text-white cursor-pointer"
              >
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                Keluar
              </button>
            </>
          ) : (
            <>
              <Link
                href="/masuk"
                className="inline-flex h-9 items-center rounded-[10px] px-3 text-xs font-bold text-white transition-colors hover:bg-white/12"
              >
                Masuk
              </Link>
              <Link
                href="/bergabung"
                className="inline-flex h-9 items-center rounded-[10px] bg-white px-3.5 text-xs font-bold text-[#0756a8] transition-colors hover:bg-[#e8f2fb]"
              >
                Bergabung
              </Link>
            </>
          )}
        </div>
      </div>

      {/* Drawer menu mobile/tablet */}
      {menuOpen ? (
        <div
          id="mobile-nav-drawer"
          className="max-h-[75vh] overflow-y-auto border-t border-border bg-white px-3.5 py-3 text-ink shadow-lg lg:hidden"
        >
          <nav aria-label="Menu seluler" className="grid grid-cols-2 gap-1.5">
            {drawerLinks.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                onClick={() => setMenuOpen(false)}
                className={cn(
                  "flex min-h-[42px] items-center rounded-[10px] px-3 py-2 text-[13px] font-semibold transition-colors",
                  isActive(link.href)
                    ? inAdminZone
                      ? "bg-[#e5ecf6] text-[#092f68]"
                      : "bg-[#e8f2fb] text-[#0756a8]"
                    : "text-ink-muted hover:bg-[#f5f8fc] hover:text-[#0756a8]"
                )}
              >
                {link.label}
              </Link>
            ))}
          </nav>

          <div className="mt-3 flex flex-wrap gap-2 border-t border-border pt-3">
            {firebaseUser ? (
              <>
                <Link
                  href="/portal"
                  onClick={() => setMenuOpen(false)}
                  className="inline-flex h-11 flex-1 items-center justify-center rounded-[10px] bg-gradient-to-r from-[#087fc3] to-[#0756a8] px-3.5 text-[13px] font-bold text-white"
                >
                  Akun Saya
                </Link>
                {isAdmin && !isMemberApp ? (
                  <Link
                    href="/admin"
                    onClick={() => setMenuOpen(false)}
                    className="inline-flex h-11 flex-1 items-center justify-center rounded-[10px] border border-[#cbdceb] bg-[#e5ecf6] px-3.5 text-[13px] font-bold text-[#092f68]"
                  >
                    Pengurus
                  </Link>
                ) : null}
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-[10px] border border-border text-[13px] font-semibold text-ink-muted hover:bg-[#f5f8fc] hover:text-ink cursor-pointer"
                >
                  <LogOut className="h-4 w-4" aria-hidden="true" />
                  Keluar Akun
                </button>
              </>
            ) : (
              <>
                <Link
                  href="/masuk"
                  onClick={() => setMenuOpen(false)}
                  className="inline-flex h-11 flex-1 items-center justify-center rounded-[10px] border border-[#cbdceb] bg-[#e8f2fb] px-3.5 text-[13px] font-bold text-[#0756a8]"
                >
                  Masuk
                </Link>
                <Link
                  href="/bergabung"
                  onClick={() => setMenuOpen(false)}
                  className="inline-flex h-11 flex-1 items-center justify-center rounded-[10px] bg-gradient-to-r from-[#087fc3] to-[#0756a8] px-3.5 text-[13px] font-bold text-white"
                >
                  Bergabung
                </Link>
              </>
            )}
          </div>
        </div>
      ) : null}
    </header>
  );
}
