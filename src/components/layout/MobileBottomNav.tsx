"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BookOpenText,
  CalendarDays,
  Home,
  LogIn,
  UserRound,
  Users,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { cn } from "@/lib/utils";

export function MobileBottomNav() {
  const pathname = usePathname();
  const { firebaseUser } = useAuth();

  const items = [
    { href: "/", label: "Beranda", icon: Home },
    { href: "/karya", label: "Karya", icon: BookOpenText },
    { href: "/anggota", label: "Anggota", icon: Users },
    { href: "/kegiatan", label: "Kegiatan", icon: CalendarDays },
    firebaseUser
      ? { href: "/portal", label: "Portal", icon: UserRound }
      : { href: "/masuk", label: "Masuk", icon: LogIn },
  ];

  return (
    <nav
      aria-label="Navigasi bawah seluler"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-surface/98 pb-safe lg:hidden"
    >
      <ul className="mx-auto grid max-w-lg grid-cols-5">
        {items.map(({ href, label, icon: Icon }) => {
          const active =
            href === "/" ? pathname === "/" : pathname.startsWith(href);
          return (
            <li key={href}>
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex flex-col items-center justify-center gap-1 py-2 text-[11px] font-medium transition-colors",
                  active
                    ? "text-navy-900"
                    : "text-ink-muted hover:text-navy-800"
                )}
              >
                <span
                  className={cn(
                    "flex h-7 w-10 items-center justify-center rounded-full transition-colors",
                    active ? "bg-navy-100 text-navy-900" : ""
                  )}
                >
                  <Icon className="h-[18px] w-[18px]" aria-hidden="true" />
                </span>
                <span>{label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
