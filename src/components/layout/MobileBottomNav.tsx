"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BookOpenText,
  CalendarDays,
  FileCheck2,
  Home,
  LayoutDashboard,
  Settings,
  UserRound,
  Users,
  type LucideIcon,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useAppMode } from "@/context/AppModeContext";
import { useLanguage } from "@/context/LanguageContext";
import { useNotifications } from "@/context/NotificationContext";
import { cn } from "@/lib/utils";

interface BottomNavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  exact?: boolean;
  matchPrefix?: string[];
  showBadge?: boolean;
}

export function MobileBottomNav() {
  const pathname = usePathname();
  const { isAuthenticated } = useAuth();
  const { isAdminApp } = useAppMode();
  const { t } = useLanguage();
  const { unreadCount } = useNotifications();

  // Sembunyikan navigasi bawah pada layar masuk/daftar khusus Pengurus & Admin
  if (pathname.startsWith("/admin/masuk") || pathname.startsWith("/admin/daftar")) {
    return null;
  }

  const inAdminZone = isAdminApp || pathname.startsWith("/admin");

  const adminItems: BottomNavItem[] = [
    { href: "/admin", label: "Ringkasan", icon: LayoutDashboard, exact: true },
    { href: "/admin/anggota", label: "Anggota", icon: Users },
    { href: "/admin/agenda", label: "Kegiatan", icon: CalendarDays },
    { href: "/admin/moderasi", label: "Moderasi", icon: FileCheck2 },
    { href: "/admin/pengaturan", label: "Pengaturan", icon: Settings },
  ];

  const memberItems: BottomNavItem[] = [
    { href: "/", label: t.nav.home, icon: Home, exact: true },
    { href: "/karya", label: t.nav.works, icon: BookOpenText },
    { href: "/kegiatan", label: t.nav.events, icon: CalendarDays },
    { href: "/anggota", label: t.nav.members, icon: Users },
    {
      href: isAuthenticated ? "/portal" : "/masuk",
      label: t.nav.account,
      icon: UserRound,
      matchPrefix: isAuthenticated ? ["/portal"] : ["/masuk", "/bergabung"],
      showBadge: true,
    },
  ];

  const items = inAdminZone ? adminItems : memberItems;

  return (
    <nav
      aria-label={inAdminZone ? "Navigasi bawah pengurus" : "Navigasi bawah aplikasi"}
      className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-white shadow-[0_-1px_8px_rgba(9,42,82,0.06)] pb-safe lg:hidden"
    >
      <ul className="mx-auto grid max-w-lg grid-cols-5">
        {items.map((item) => {
          const Icon = item.icon;
          const active = item.exact
            ? pathname === item.href
            : item.matchPrefix
              ? item.matchPrefix.some((p) => pathname.startsWith(p))
              : pathname.startsWith(item.href);

          return (
            <li key={item.label}>
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex min-h-[56px] flex-col items-center justify-center gap-0.5 py-1 text-[11px] transition-colors",
                  active
                    ? inAdminZone
                      ? "font-extrabold text-[#092f68]"
                      : "font-extrabold text-[#0756a8]"
                    : "font-medium text-[#64748b] hover:text-[#0756a8]"
                )}
              >
                <span
                  className={cn(
                    "relative flex h-7 w-12 items-center justify-center rounded-full transition-colors",
                    active
                      ? inAdminZone
                        ? "bg-[#e3eaf5] text-[#092f68]"
                        : "bg-[#e3f1fc] text-[#0756a8]"
                      : ""
                  )}
                >
                  <Icon className="h-[19px] w-[19px]" aria-hidden="true" />
                  {item.showBadge && unreadCount > 0 ? (
                    <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#e11d48] px-1 text-[9px] font-extrabold text-white">
                      {unreadCount > 9 ? "9+" : unreadCount}
                    </span>
                  ) : null}
                </span>
                <span className="leading-tight">{item.label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
