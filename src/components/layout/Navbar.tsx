"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { LogOut, Menu, Shield, UserRound, X } from "lucide-react";
import { SatupenaLogo } from "@/components/brand/SatupenaLogo";
import { Button, buttonClasses } from "@/components/ui/Button";
import { useAuth } from "@/context/AuthContext";
import { isAdminRole } from "@/lib/auth/permissions";
import { cn } from "@/lib/utils";

const PRIMARY_LINKS = [
  { href: "/", label: "Beranda" },
  { href: "/tentang", label: "Tentang" },
  { href: "/karya", label: "Karya" },
  { href: "/anggota", label: "Anggota" },
  { href: "/kegiatan", label: "Kegiatan" },
  { href: "/perpustakaan", label: "Perpustakaan" },
];

const MOBILE_DRAWER_LINKS = [
  ...PRIMARY_LINKS,
  { href: "/berita", label: "Berita & Informasi" },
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
    <header className="sticky top-0 z-40 border-b border-border bg-surface/95 backdrop-blur-xs pt-safe">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
        <Link
          href="/"
          className="shrink-0 rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy-700"
          onClick={() => setMenuOpen(false)}
        >
          <SatupenaLogo size={38} />
        </Link>

        {/* Navigasi desktop */}
        <nav
          aria-label="Navigasi utama"
          className="hidden items-center gap-1 lg:flex"
        >
          {PRIMARY_LINKS.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className={cn(
                "rounded-md px-3 py-2 text-sm font-medium transition-colors",
                isActive(link.href)
                  ? "bg-navy-50 text-navy-900"
                  : "text-ink-muted hover:bg-surface-muted hover:text-navy-900"
              )}
            >
              {link.label}
            </Link>
          ))}
        </nav>

        {/* Aksi akun desktop */}
        <div className="hidden items-center gap-2 lg:flex">
          {loading ? (
            <div className="h-9 w-28 animate-pulse rounded-lg bg-surface-muted" />
          ) : firebaseUser ? (
            <>
              {isAdmin ? (
                <Link
                  href="/admin"
                  className={buttonClasses({ variant: "outline", size: "sm" })}
                >
                  <Shield className="h-3.5 w-3.5" aria-hidden="true" />
                  Admin
                </Link>
              ) : null}
              <Link
                href="/portal"
                className={buttonClasses({ variant: "primary", size: "sm" })}
              >
                <UserRound className="h-3.5 w-3.5" aria-hidden="true" />
                Portal
              </Link>
              <Button
                variant="ghost"
                size="sm"
                onClick={handleSignOut}
                aria-label="Keluar dari akun"
              >
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                Keluar
              </Button>
            </>
          ) : (
            <>
              <Link
                href="/masuk"
                className={buttonClasses({ variant: "ghost", size: "sm" })}
              >
                Masuk
              </Link>
              <Link
                href="/bergabung"
                className={buttonClasses({ variant: "primary", size: "sm" })}
              >
                Bergabung
              </Link>
            </>
          )}
        </div>

        {/* Tombol menu mobile/tablet */}
        <button
          type="button"
          onClick={() => setMenuOpen((prev) => !prev)}
          aria-expanded={menuOpen}
          aria-controls="mobile-nav-drawer"
          aria-label={menuOpen ? "Tutup menu navigasi" : "Buka menu navigasi"}
          className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-border text-navy-900 hover:bg-surface-muted lg:hidden"
        >
          {menuOpen ? (
            <X className="h-5 w-5" aria-hidden="true" />
          ) : (
            <Menu className="h-5 w-5" aria-hidden="true" />
          )}
        </button>
      </div>

      {/* Drawer menu mobile/tablet */}
      {menuOpen ? (
        <div
          id="mobile-nav-drawer"
          className="border-t border-border bg-surface px-4 py-4 shadow-sm lg:hidden"
        >
          <nav aria-label="Menu seluler" className="grid gap-1">
            {MOBILE_DRAWER_LINKS.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                onClick={() => setMenuOpen(false)}
                className={cn(
                  "rounded-lg px-3.5 py-2.5 text-sm font-medium transition-colors",
                  isActive(link.href)
                    ? "bg-navy-50 text-navy-900"
                    : "text-ink-muted hover:bg-surface-muted hover:text-navy-900"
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
                  className={buttonClasses({
                    variant: "primary",
                    className: "flex-1",
                  })}
                >
                  Portal Akun
                </Link>
                {isAdmin ? (
                  <Link
                    href="/admin"
                    onClick={() => setMenuOpen(false)}
                    className={buttonClasses({
                      variant: "outline",
                      className: "flex-1",
                    })}
                  >
                    Admin
                  </Link>
                ) : null}
                <Button
                  variant="ghost"
                  onClick={handleSignOut}
                  className="w-full"
                >
                  <LogOut className="h-4 w-4" aria-hidden="true" />
                  Keluar
                </Button>
              </>
            ) : (
              <>
                <Link
                  href="/masuk"
                  onClick={() => setMenuOpen(false)}
                  className={buttonClasses({
                    variant: "outline",
                    className: "flex-1",
                  })}
                >
                  Masuk
                </Link>
                <Link
                  href="/bergabung"
                  onClick={() => setMenuOpen(false)}
                  className={buttonClasses({
                    variant: "primary",
                    className: "flex-1",
                  })}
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
