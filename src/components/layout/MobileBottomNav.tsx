"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BookOpenText,
  CalendarDays,
  Home,
  UserRound,
  Users,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { cn } from "@/lib/utils";

export function MobileBottomNav() {
  const pathname = usePathname();
  const { firebaseUser } = useAuth();

  // Sesuai pedoman mockup: bottom nav hanya untuk area publik & anggota, bukan admin
  if (pathname.startsWith("/admin")) {
    return null;
  }

  const items = [
    { href: "/", label: "Beranda", icon: Home },
    { href: "/karya", label: "Karya", icon: BookOpenText },
    { href: "/kegiatan", label: "Kegiatan", icon: CalendarDays },
    { href: "/anggota", label: "Anggota", icon: Users },
    {
      href: firebaseUser ? "/portal" : "/masuk",
      label: "Profil",
      icon: UserRound,
      matchPrefix: firebaseUser ? ["/portal"] : ["/masuk", "/bergabung"],
    },
  ];

  return (
    <nav
      aria-label="Navigasi bawah seluler"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-white/98 backdrop-blur-xs pb-safe lg:hidden"
    >
      <ul className="mx-auto grid max-w-lg grid-cols-5">
        {items.map(({ href, label, icon: Icon, matchPrefix }) => {
          const active =
            href === "/"
              ? pathname === "/"
              : matchPrefix
                ? matchPrefix.some((p) => pathname.startsWith(p))
                : pathname.startsWith(href);
          return (
            <li key={label}>
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex flex-col items-center justify-center gap-0.5 py-2 text-[10px] transition-colors",
                  active
                    ? "font-extrabold text-[#0756a8]"
                    : "font-medium text-[#8492a3] hover:text-[#0756a8]"
                )}
              >
                <span
                  className={cn(
                    "flex h-7 w-11 items-center justify-center rounded-full transition-colors",
                    active ? "bg-[#e3f1fc] text-[#0756a8]" : ""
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
