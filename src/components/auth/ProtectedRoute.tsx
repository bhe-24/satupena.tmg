"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ShieldAlert } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { ROLE_LABELS } from "@/lib/auth/permissions";
import type { UserRole } from "@/types/database";
import { LoadingState } from "@/components/ui/LoadingState";
import { buttonClasses } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";

interface ProtectedRouteProps {
  children: React.ReactNode;
  allowedRoles?: readonly UserRole[];
}

export function ProtectedRoute({
  children,
  allowedRoles,
}: ProtectedRouteProps) {
  const { firebaseUser, profile, loading } = useAuth();
  const pathname = usePathname();
  const router = useRouter();

  React.useEffect(() => {
    if (!loading && !firebaseUser) {
      const next = encodeURIComponent(pathname || "/portal");
      router.replace(`/masuk?next=${next}`);
    }
  }, [loading, firebaseUser, pathname, router]);

  if (loading) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6">
        <LoadingState label="Memverifikasi sesi akun..." />
      </div>
    );
  }

  if (!firebaseUser) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6">
        <LoadingState label="Mengalihkan ke halaman masuk..." />
      </div>
    );
  }

  if (
    allowedRoles &&
    allowedRoles.length > 0 &&
    (!profile || !allowedRoles.includes(profile.role))
  ) {
    return (
      <div className="mx-auto max-w-lg px-4 py-16 sm:px-6">
        <Card>
          <CardContent className="flex flex-col items-center py-10 text-center">
            <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-amber-50 text-amber-700">
              <ShieldAlert className="h-6 w-6" aria-hidden="true" />
            </div>
            <h1 className="font-serif text-2xl font-semibold text-navy-900">
              Akses Terbatas
            </h1>
            <p className="mt-2 text-sm text-ink-muted">
              Halaman ini hanya tersedia untuk peran pengurus tertentu. Peran
              akun Anda saat ini:{" "}
              <strong className="text-ink">
                {profile ? ROLE_LABELS[profile.role] : "Tidak diketahui"}
              </strong>
              .
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <Link href="/portal" className={buttonClasses({ variant: "primary" })}>
                Ke Portal Akun
              </Link>
              <Link href="/" className={buttonClasses({ variant: "outline" })}>
                Kembali ke Beranda
              </Link>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return <>{children}</>;
}
