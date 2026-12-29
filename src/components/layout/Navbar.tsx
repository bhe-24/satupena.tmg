"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { LogOut, Menu, Search, Shield, UserRound, X } from "lucide-react";
import { SatupenaLogo } from "@/components/brand/SatupenaLogo";
import { useAuth } from "@/context/AuthContext";
import { isAdminRole } from "@/lib/auth/permissions";
import { cn } from "@/lib/utils";

const PRIMARY_LINKS = [
  { href: "/", label: "Beranda" },
  { href: "/karya", label: "Karya" },
  { href: "/kegiatan", label: "Kegiatan" },
  { href: "/anggota", label: "Anggota" },
  { href: "/perpustakaan", label: "Perpustakaan" },
  { href: "/berita", label: "Berita" },
  { href: "/tentang", label: "Tentang" },
];

const MOBILE_DRAWER_LINKS = [
  ...PRIMARY_LINKS,
  { href: "/pendaftaran", label: "Informasi Keanggotaan" },
  { href: "/kebijakan-privasi", label: "Kebijakan Privasi" },
];

export function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const { firebaseUser, profile, loading, signOut } = useAuth();
  const [menuOpen, setMenuOpen] = React.useState(false);

  const handleSignOut = async () => {
    await signOut();
    setMenuOpen(false);
    router.push("/");
  };

  const isActive = (href: string) =>
    href === "/" ? pathname === "/" : pathname.startsWith(href);

  const isAdmin = isAdminRole(profile?.role);

  return (
    <header className="sticky top-0 z-40 border-b border-white/10 bg-[#0756a8] text-white shadow-[0_2px_14px_rgba(7,86,168,0.18)] pt-safe">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
        <Link
          href="/"
          className="shrink-0 rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
          onClick={() => setMenuOpen(false)}
        >
          <SatupenaLogo size={38} inverted subtitle="Temanggung" />
        </Link>

        {/* Navigasi desktop */}
        <nav
          aria-label="Navigasi utama"
          className="hidden items-center gap-0.5 lg:flex"
        >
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

        {/* Aksi akun desktop */}
        <div className="hidden items-center gap-2 lg:flex">
          {loading ? (
            <div className="h-9 w-28 animate-pulse rounded-[10px] bg-white/15" />
          ) : firebaseUser ? (
            <>
              {isAdmin ? (
                <Link
                  href="/admin"
                  className="inline-flex h-9 items-center gap-1.5 rounded-[10px] border border-white/20 bg-[#092f68] px-3 text-xs font-bold text-white transition-colors hover:bg-[#082552]"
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

        {/* Tombol pencarian cepat & menu mobile/tablet */}
        <div className="flex items-center gap-2 lg:hidden">
          <Link
            href="/karya"
            aria-label="Cari karya"
            className="inline-flex h-10 w-10 items-center justify-center rounded-[10px] border border-white/20 text-white transition-colors hover:bg-white/15"
            onClick={() => setMenuOpen(false)}
          >
            <Search className="h-[18px] w-[18px]" aria-hidden="true" />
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
              <X className="h-5 w-5" aria-hidden="true" />
            ) : (
              <Menu className="h-5 w-5" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {/* Drawer menu mobile/tablet */}
      {menuOpen ? (
        <div
          id="mobile-nav-drawer"
          className="border-t border-border bg-white px-4 py-4 text-ink shadow-lg lg:hidden"
        >
          <nav aria-label="Menu seluler" className="grid gap-1">
            {MOBILE_DRAWER_LINKS.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                onClick={() => setMenuOpen(false)}
                className={cn(
                  "rounded-[11px] px-3.5 py-2.5 text-sm font-semibold transition-colors",
                  isActive(link.href)
                    ? "bg-[#e8f2fb] text-[#0756a8]"
                    : "text-ink-muted hover:bg-[#f5f8fc] hover:text-[#0756a8]"
                )}
              >
                {link.label}
              </Link>
            ))}
          </nav>

          <div className="mt-4 flex flex-wrap gap-2 border-t border-border pt-4">
            {firebaseUser ? (
              <>
                <Link
                  href="/portal"
                  onClick={() => setMenuOpen(false)}
                  className="inline-flex h-11 flex-1 items-center justify-center rounded-[11px] bg-gradient-to-r from-[#087fc3] to-[#0756a8] px-4 text-sm font-bold text-white"
                >
                  Portal Akun
                </Link>
                {isAdmin ? (
                  <Link
                    href="/admin"
                    onClick={() => setMenuOpen(false)}
                    className="inline-flex h-11 flex-1 items-center justify-center rounded-[11px] border border-[#cbdceb] bg-[#e8f2fb] px-4 text-sm font-bold text-[#0756a8]"
                  >
                    Admin
                  </Link>
                ) : null}
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-[11px] border border-border text-sm font-semibold text-ink-muted hover:bg-[#f5f8fc] hover:text-ink cursor-pointer"
                >
                  <LogOut className="h-4 w-4" aria-hidden="true" />
                  Keluar
                </button>
              </>
            ) : (
              <>
                <Link
                  href="/masuk"
                  onClick={() => setMenuOpen(false)}
                  className="inline-flex h-11 flex-1 items-center justify-center rounded-[11px] border border-[#cbdceb] bg-[#e8f2fb] px-4 text-sm font-bold text-[#0756a8]"
                >
                  Masuk
                </Link>
                <Link
                  href="/bergabung"
                  onClick={() => setMenuOpen(false)}
                  className="inline-flex h-11 flex-1 items-center justify-center rounded-[11px] bg-gradient-to-r from-[#087fc3] to-[#0756a8] px-4 text-sm font-bold text-white"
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
