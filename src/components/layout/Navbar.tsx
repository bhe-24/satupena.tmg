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
import { useHeaderSearchContext } from "@/context/HeaderSearchContext";
import { useLanguage, type Dictionary } from "@/context/LanguageContext";
import { useNotifications } from "@/context/NotificationContext";
import { isAdminRole } from "@/lib/auth/permissions";
import { cn } from "@/lib/utils";

const MOBILE_DRAWER_ADMIN_LINKS = [
  { href: "/admin", label: "Ringkasan" },
  { href: "/admin/pendaftaran", label: "Pendaftaran" },
  { href: "/admin/anggota", label: "Anggota" },
  { href: "/admin/moderasi", label: "Moderasi" },
  { href: "/admin/agenda", label: "Kegiatan" },
  { href: "/admin/sertifikat", label: "Sertifikat" },
  { href: "/admin/notifikasi", label: "Pengumuman" },
  { href: "/admin/kontribusi", label: "Kontribusi" },
  { href: "/admin/buku", label: "Buku & Arsip" },
  { href: "/admin/berita", label: "Berita" },
  { href: "/admin/laporan", label: "Laporan" },
  { href: "/admin/struktur", label: "Struktur" },
  { href: "/admin/dokumentasi", label: "Dokumentasi" },
  { href: "/admin/audit", label: "Audit Log" },
  { href: "/admin/pengaturan", label: "Pengaturan" },
  { href: "/admin/developer", label: "Developer" },
];

function getMobileHeaderMeta(
  pathname: string,
  t: Dictionary
): { title: string; parentHref: string } {
  if (pathname === "/karya") return { title: t.nav.works, parentHref: "/" };
  if (pathname.startsWith("/karya/")) return { title: "Detail Karya", parentHref: "/karya" };
  if (pathname === "/kegiatan") return { title: t.nav.events, parentHref: "/" };
  if (pathname.startsWith("/kegiatan/")) return { title: "Detail Kegiatan", parentHref: "/kegiatan" };
  if (pathname === "/anggota") return { title: t.nav.members, parentHref: "/" };
  if (pathname.startsWith("/anggota/")) return { title: "Profil Penulis", parentHref: "/anggota" };
  if (pathname === "/perpustakaan") return { title: t.nav.library, parentHref: "/" };
  if (pathname.startsWith("/perpustakaan/")) return { title: "Detail Buku", parentHref: "/perpustakaan" };
  if (pathname === "/berita") return { title: t.nav.news, parentHref: "/" };
  if (pathname.startsWith("/berita/")) return { title: "Detail Berita", parentHref: "/berita" };
  if (pathname === "/tentang") return { title: t.footer.about, parentHref: "/" };
  if (pathname === "/informasi") return { title: t.nav.info, parentHref: "/" };
  if (pathname === "/unduh") return { title: t.nav.downloadApk, parentHref: "/" };
  if (pathname === "/pendaftaran") return { title: "Keanggotaan", parentHref: "/" };
  if (pathname === "/kebijakan-privasi") return { title: t.portal.privacyPolicy, parentHref: "/informasi" };
  if (pathname === "/masuk") return { title: t.nav.login, parentHref: "/" };
  if (pathname === "/bergabung") return { title: t.nav.join, parentHref: "/" };
  if (pathname === "/offline") return { title: "Luring", parentHref: "/" };
  if (pathname.startsWith("/verifikasi/sertifikat/"))
    return { title: "Sertifikat", parentHref: "/" };
  if (pathname.startsWith("/verifikasi/")) return { title: "Verifikasi", parentHref: "/" };

  if (pathname === "/portal") return { title: t.nav.account, parentHref: "/" };
  if (pathname === "/portal/kartu") return { title: t.portal.memberCard, parentHref: "/portal" };
  if (pathname === "/portal/karya") return { title: t.portal.myWorks, parentHref: "/portal" };
  if (pathname === "/portal/karya/tulis") return { title: "Tulis Karya", parentHref: "/portal/karya" };
  if (pathname === "/portal/kegiatan") return { title: t.portal.eventsAndCerts, parentHref: "/portal" };
  if (pathname === "/portal/notifikasi") return { title: t.portal.announcements, parentHref: "/portal" };
  if (pathname === "/portal/kontribusi") return { title: t.portal.contributions, parentHref: "/portal" };
  if (pathname === "/portal/profil") return { title: t.portal.myProfile, parentHref: "/portal" };

  if (pathname === "/admin") return { title: "Pengurus", parentHref: "/admin" };
  if (pathname === "/admin/pendaftaran") return { title: "Pendaftaran", parentHref: "/admin" };
  if (pathname === "/admin/anggota") return { title: "Anggota", parentHref: "/admin" };
  if (pathname === "/admin/moderasi") return { title: "Moderasi", parentHref: "/admin" };
  if (pathname === "/admin/berita") return { title: "Berita", parentHref: "/admin" };
  if (pathname === "/admin/agenda") return { title: "Kegiatan", parentHref: "/admin" };
  if (pathname === "/admin/sertifikat") return { title: "Sertifikat", parentHref: "/admin" };
  if (pathname === "/admin/buku") return { title: "Buku & Arsip", parentHref: "/admin" };
  if (pathname === "/admin/struktur") return { title: "Struktur", parentHref: "/admin" };
  if (pathname === "/admin/dokumentasi") return { title: "Dokumentasi", parentHref: "/admin" };
  if (pathname === "/admin/notifikasi") return { title: "Pengumuman", parentHref: "/admin" };
  if (pathname === "/admin/kontribusi") return { title: "Kontribusi", parentHref: "/admin" };
  if (pathname === "/admin/laporan") return { title: "Laporan", parentHref: "/admin" };
  if (pathname === "/admin/audit") return { title: "Audit Log", parentHref: "/admin" };
  if (pathname === "/admin/pengaturan") return { title: "Pengaturan", parentHref: "/admin" };
  if (pathname === "/admin/developer") return { title: "Developer", parentHref: "/admin" };

  return { title: "Satupena", parentHref: "/" };
}

export function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const { isAuthenticated, profile, loading, signOut } = useAuth();
  const { isAdminApp, isMemberApp, isWeb } = useAppMode();
  const { t } = useLanguage();
  const { unreadCount } = useNotifications();
  const headerSearch = useHeaderSearchContext();
  const [menuOpen, setMenuOpen] = React.useState(false);

  const PRIMARY_LINKS = [
    { href: "/", label: t.nav.home },
    { href: "/karya", label: t.nav.works },
    { href: "/kegiatan", label: t.nav.events },
    { href: "/anggota", label: t.nav.members },
    { href: "/perpustakaan", label: t.nav.library },
    { href: "/berita", label: t.nav.news },
    { href: "/informasi", label: t.nav.info },
  ];

  const MOBILE_DRAWER_WEB_LINKS = [
    ...PRIMARY_LINKS,
    { href: "/unduh", label: t.nav.downloadApk },
    { href: "/tentang", label: t.footer.about },
    { href: "/pendaftaran", label: "Info Keanggotaan" },
    { href: "/kebijakan-privasi", label: t.portal.privacyPolicy },
  ];

  // Layar autentikasi khusus Pengurus/Admin tampil penuh tanpa navbar
  if (pathname.startsWith("/admin/masuk") || pathname.startsWith("/admin/daftar")) {
    return null;
  }

  const inAdminZone = isAdminApp || pathname.startsWith("/admin");
  const isNativeApp = isMemberApp || isAdminApp;
  const isAdmin = isAdminRole(profile?.role);
  const isRootHome = inAdminZone ? pathname === "/admin" : pathname === "/";
  const isPortalHub = pathname === "/portal";
  const mobileMeta = getMobileHeaderMeta(pathname, t);

  const handleSignOut = async () => {
    await signOut();
    setMenuOpen(false);
    router.push(inAdminZone ? "/admin/masuk" : "/");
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
    : MOBILE_DRAWER_WEB_LINKS;

  return (
    <header
      className={cn(
        "sticky top-0 z-40 border-b border-white/10 text-white pt-safe transition-colors",
        inAdminZone
          ? "bg-[#092f68] shadow-[0_2px_10px_rgba(9,47,104,0.22)]"
          : "bg-[#0756a8] shadow-[0_2px_10px_rgba(7,86,168,0.16)]",
        isPortalHub && "hidden lg:block"
      )}
    >
      {/* Header Mobile: bersih, tidak ramai, judul singkat tanpa terpotong */}
      <div
        className={cn(
          "mx-auto flex max-w-6xl items-center justify-between gap-2 px-3.5 lg:hidden",
          isRootHome ? "h-14" : "h-12"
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
                size={32}
                inverted
                subtitle={inAdminZone ? "Pengurus" : "Temanggung"}
              />
            </Link>
            <div className="flex items-center gap-1.5">
              {!inAdminZone ? (
                <Link
                  href="/karya?cari=1"
                  aria-label="Cari karya"
                  className="inline-flex h-9 w-9 items-center justify-center rounded-[10px] border border-white/20 text-white transition-colors hover:bg-white/15"
                  onClick={() => setMenuOpen(false)}
                >
                  <Search className="h-[18px] w-[18px]" aria-hidden="true" />
                </Link>
              ) : null}
              <Link
                href={inAdminZone ? "/admin/notifikasi" : "/portal/notifikasi"}
                aria-label="Pengumuman dan notifikasi"
                className="relative inline-flex h-9 w-9 items-center justify-center rounded-[10px] border border-white/20 text-white transition-colors hover:bg-white/15"
                onClick={() => setMenuOpen(false)}
              >
                <Bell className="h-[18px] w-[18px]" aria-hidden="true" />
                {unreadCount > 0 ? (
                  <span
                    className={cn(
                      "absolute -right-1 -top-1 flex h-[17px] min-w-[17px] items-center justify-center rounded-full bg-[#e11d48] px-1 text-[10px] font-extrabold text-white ring-2",
                      inAdminZone ? "ring-[#092f68]" : "ring-[#0756a8]"
                    )}
                  >
                    {unreadCount > 9 ? "9+" : unreadCount}
                  </span>
                ) : null}
              </Link>
              {!isNativeApp ? (
                <button
                  type="button"
                  onClick={() => setMenuOpen((prev) => !prev)}
                  aria-expanded={menuOpen}
                  aria-controls="mobile-nav-drawer"
                  aria-label={menuOpen ? "Tutup menu navigasi" : "Buka menu navigasi"}
                  className="inline-flex h-9 w-9 items-center justify-center rounded-[10px] border border-white/25 text-white transition-colors hover:bg-white/15 cursor-pointer"
                >
                  {menuOpen ? (
                    <X className="h-[18px] w-[18px]" aria-hidden="true" />
                  ) : (
                    <Menu className="h-[18px] w-[18px]" aria-hidden="true" />
                  )}
                </button>
              ) : null}
            </div>
          </>
        ) : headerSearch.config && headerSearch.open ? (
          <div className="flex w-full items-center gap-1.5">
            <button
              type="button"
              onClick={() => headerSearch.setOpen(false)}
              aria-label="Tutup pencarian"
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] text-white transition-colors hover:bg-white/15 cursor-pointer"
            >
              <ArrowLeft className="h-5 w-5" aria-hidden="true" />
            </button>
            <input
              type="search"
              autoFocus
              value={headerSearch.query}
              onChange={(e) => headerSearch.setQuery(e.target.value)}
              placeholder={headerSearch.config.placeholder}
              aria-label={headerSearch.config.ariaLabel || headerSearch.config.placeholder}
              className="h-9 min-w-0 flex-1 rounded-xl bg-white/18 px-3 text-[13.5px] font-medium text-white placeholder:text-white/75 focus:bg-white/25 focus:outline-none"
            />
            <button
              type="button"
              onClick={() => {
                if (headerSearch.query) headerSearch.setQuery("");
                else headerSearch.setOpen(false);
              }}
              aria-label={headerSearch.query ? "Hapus kata kunci" : "Tutup pencarian"}
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] text-white transition-colors hover:bg-white/15 cursor-pointer"
            >
              <X className="h-[18px] w-[18px]" aria-hidden="true" />
            </button>
          </div>
        ) : (
          <>
            <div className="flex min-w-0 items-center gap-2">
              <button
                type="button"
                onClick={handleMobileBack}
                aria-label="Kembali"
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] text-white transition-colors hover:bg-white/15 active:bg-white/25 cursor-pointer"
              >
                <ArrowLeft className="h-5 w-5" aria-hidden="true" />
              </button>
              <span className="truncate text-[16px] font-extrabold tracking-tight text-white">
                {mobileMeta.title}
              </span>
            </div>
            <div className="flex shrink-0 items-center gap-1.5">
              {headerSearch.config ? (
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    headerSearch.setOpen(true);
                  }}
                  aria-label="Buka pencarian"
                  className="inline-flex h-9 w-9 items-center justify-center rounded-[10px] border border-white/20 text-white transition-colors hover:bg-white/15 cursor-pointer"
                >
                  <Search className="h-[18px] w-[18px]" aria-hidden="true" />
                </button>
              ) : null}
              {!isNativeApp ? (
                <button
                  type="button"
                  onClick={() => setMenuOpen((prev) => !prev)}
                  aria-expanded={menuOpen}
                  aria-controls="mobile-nav-drawer"
                  aria-label={menuOpen ? "Tutup menu navigasi" : "Buka menu navigasi"}
                  className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] border border-white/25 text-white transition-colors hover:bg-white/15 cursor-pointer"
                >
                  {menuOpen ? (
                    <X className="h-[18px] w-[18px]" aria-hidden="true" />
                  ) : (
                    <Menu className="h-[18px] w-[18px]" aria-hidden="true" />
                  )}
                </button>
              ) : null}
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
              {t.nav.downloadApk}
            </Link>
          ) : null}

          {loading && !isAuthenticated ? (
            <div className="h-9 w-28 animate-pulse rounded-[10px] bg-white/15" />
          ) : isAuthenticated ? (
            <>
              <Link
                href={inAdminZone ? "/admin/notifikasi" : "/portal/notifikasi"}
                aria-label="Notifikasi"
                className="relative inline-flex h-9 w-9 items-center justify-center rounded-[10px] border border-white/20 text-white hover:bg-white/15"
              >
                <Bell className="h-4 w-4" aria-hidden="true" />
                {unreadCount > 0 ? (
                  <span className="absolute -right-1 -top-1 flex h-[16px] min-w-[16px] items-center justify-center rounded-full bg-[#e11d48] px-1 text-[9px] font-extrabold text-white">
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
                  {t.nav.admin}
                </Link>
              ) : null}
              {!inAdminZone ? (
                <Link
                  href="/portal"
                  className="inline-flex h-9 items-center gap-1.5 rounded-[10px] bg-white px-3.5 text-xs font-bold text-[#0756a8] transition-colors hover:bg-[#e8f2fb]"
                >
                  <UserRound className="h-3.5 w-3.5" aria-hidden="true" />
                  {t.nav.portal}
                </Link>
              ) : null}
              <button
                type="button"
                onClick={handleSignOut}
                aria-label="Keluar dari akun"
                className="inline-flex h-9 items-center gap-1.5 rounded-[10px] px-2.5 text-xs font-semibold text-[#dbeeff] transition-colors hover:bg-white/12 hover:text-white cursor-pointer"
              >
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                {t.nav.logout}
              </button>
            </>
          ) : (
            <>
              <Link
                href="/masuk"
                className="inline-flex h-9 items-center rounded-[10px] px-3 text-xs font-bold text-white transition-colors hover:bg-white/12"
              >
                {t.nav.login}
              </Link>
              <Link
                href="/bergabung"
                className="inline-flex h-9 items-center rounded-[10px] bg-white px-3.5 text-xs font-bold text-[#0756a8] transition-colors hover:bg-[#e8f2fb]"
              >
                {t.nav.join}
              </Link>
            </>
          )}
        </div>
      </div>

      {/* Drawer menu mobile khusus browser Web */}
      {menuOpen && !isNativeApp ? (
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
            {isAuthenticated ? (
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
