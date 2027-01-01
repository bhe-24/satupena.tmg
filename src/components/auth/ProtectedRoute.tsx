"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Fingerprint, LogOut, ShieldAlert, UserPlus } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useAppMode } from "@/context/AppModeContext";
import { ROLE_LABELS, isAdminRole } from "@/lib/auth/permissions";
import {
  checkBiometricAvailability,
  clearBiometricSession,
  isBiometricLockEnabled,
  isBiometricUnlockedThisSession,
  isMemberSessionStale,
  markBiometricUnlockedThisSession,
  promptBiometricAuth,
  touchMemberActivity,
} from "@/lib/native/satupenaNative";
import type { UserRole } from "@/types/database";
import { LoadingState } from "@/components/ui/LoadingState";
import { Button, buttonClasses } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";

interface ProtectedRouteProps {
  children: React.ReactNode;
  allowedRoles?: readonly UserRole[];
}

export function ProtectedRoute({
  children,
  allowedRoles,
}: ProtectedRouteProps) {
  const {
    firebaseUser,
    sessionUid,
    profile,
    isAuthenticated,
    loading,
    signOut,
  } = useAuth();
  const { isAdminApp } = useAppMode();
  const pathname = usePathname();
  const router = useRouter();
  const inAdminZone = isAdminApp || pathname.startsWith("/admin");

  const [bioUnlocked, setBioUnlocked] = React.useState(false);
  const [bioError, setBioError] = React.useState<string | null>(null);
  const [bioBusy, setBioBusy] = React.useState(false);
  const [memberBioAvailable, setMemberBioAvailable] = React.useState(false);
  const autoPromptedRef = React.useRef(false);

  const hasTrustedCache = React.useMemo(() => {
    if (!isAuthenticated || firebaseUser || !loading) return false;
    if (inAdminZone) {
      return Boolean(
        profile &&
          isAdminRole(profile.role) &&
          profile.accountStatus === "ACTIVE"
      );
    }
    return true;
  }, [isAuthenticated, firebaseUser, loading, inAdminZone, profile]);

  const needsAdminBiometric = React.useMemo(() => {
    if (!inAdminZone || !sessionUid || bioUnlocked) return false;
    return (
      isBiometricLockEnabled(sessionUid) &&
      !isBiometricUnlockedThisSession(sessionUid)
    );
  }, [inAdminZone, sessionUid, bioUnlocked]);

  const needsMemberStaleReauth = React.useMemo(() => {
    if (inAdminZone || !sessionUid || bioUnlocked) return false;
    return (
      isMemberSessionStale(sessionUid) &&
      !isBiometricUnlockedThisSession(sessionUid)
    );
  }, [inAdminZone, sessionUid, bioUnlocked]);

  const needsBiometric = needsAdminBiometric || needsMemberStaleReauth;
  const memberBioOptIn = sessionUid ? isBiometricLockEnabled(sessionUid) : false;

  React.useEffect(() => {
    if (!loading && !firebaseUser) {
      if (inAdminZone) {
        router.replace("/admin/masuk");
      } else {
        const next = encodeURIComponent(pathname || "/portal");
        router.replace(`/masuk?next=${next}`);
      }
    }
  }, [loading, firebaseUser, pathname, router, inAdminZone]);

  React.useEffect(() => {
    if (inAdminZone || !needsMemberStaleReauth) return;
    let active = true;
    void checkBiometricAvailability().then((status) => {
      if (active) setMemberBioAvailable(status.available);
    });
    return () => {
      active = false;
    };
  }, [inAdminZone, needsMemberStaleReauth]);

  const handleBiometricUnlock = React.useCallback(async () => {
    if (!sessionUid) return;
    setBioBusy(true);
    setBioError(null);
    const res = await promptBiometricAuth({
      title: inAdminZone ? "Verifikasi Satupena Pengurus" : "Konfirmasi Keamanan Akun",
      subtitle: inAdminZone
        ? "Gunakan sidik jari atau wajah untuk membuka akun"
        : "Konfirmasi cepat untuk melanjutkan akun Anda",
    });
    setBioBusy(false);
    if (res.verified) {
      touchMemberActivity(sessionUid);
      markBiometricUnlockedThisSession(sessionUid);
      setBioUnlocked(true);
    } else if (res.error) {
      setBioError(res.error);
    }
  }, [sessionUid, inAdminZone]);

  React.useEffect(() => {
    if (!needsBiometric || autoPromptedRef.current || (loading && !hasTrustedCache)) return;
    // Di portal anggota, jangan memaksa popup biometrik otomatis kecuali pengguna mengaktifkan opsi biometrik
    if (!inAdminZone && !memberBioOptIn) return;
    autoPromptedRef.current = true;
    void promptBiometricAuth({
      title: inAdminZone ? "Verifikasi Satupena Pengurus" : "Konfirmasi Keamanan Akun",
      subtitle: "Tempelkan sidik jari atau pindai wajah Anda",
    }).then((res) => {
      if (res.verified && sessionUid) {
        touchMemberActivity(sessionUid);
        markBiometricUnlockedThisSession(sessionUid);
        setBioUnlocked(true);
      }
    });
  }, [needsBiometric, loading, hasTrustedCache, sessionUid, inAdminZone, memberBioOptIn]);

  const handleStrictLogout = async () => {
    if (sessionUid) {
      clearBiometricSession(sessionUid);
    }
    await signOut();
    router.replace(inAdminZone ? "/admin/masuk" : "/masuk");
  };

  if (loading && !hasTrustedCache) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6">
        <LoadingState label="Memverifikasi sesi akun..." />
      </div>
    );
  }

  if (!firebaseUser && !hasTrustedCache) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6">
        <LoadingState
          label={
            inAdminZone
              ? "Mengalihkan ke login Pengurus..."
              : "Mengalihkan ke halaman masuk..."
          }
        />
      </div>
    );
  }

  // PENOLAKAN KERAS untuk area Admin / Pengurus (tanpa fallback ke aplikasi publik)
  const roleAllowed =
    !allowedRoles ||
    allowedRoles.length === 0 ||
    (profile && allowedRoles.includes(profile.role));
  const staffAccountValid =
    !inAdminZone ||
    (profile && isAdminRole(profile.role) && profile.accountStatus === "ACTIVE");

  if (!staffAccountValid || !roleAllowed) {
    if (inAdminZone) {
      return (
        <div className="flex min-h-[75vh] items-center justify-center px-4 py-10">
          <Card className="w-full max-w-md border-rose-200 shadow-lg">
            <CardContent className="flex flex-col items-center p-6 text-center">
              <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-rose-100 text-rose-700">
                <ShieldAlert className="h-7 w-7" aria-hidden="true" />
              </div>
              <h1 className="text-xl font-extrabold text-ink">
                Akses Ditolak
              </h1>
              <p className="mt-2 text-[13.5px] leading-relaxed text-ink-muted">
                Akun <strong>{firebaseUser?.email ?? profile?.email ?? "Anda"}</strong> tidak terdaftar atau
                belum disetujui sebagai <strong>Pengurus / Administrator</strong>{" "}
                pada database Satupena Temanggung.
              </p>
              <p className="mt-1.5 text-xs text-rose-700">
                Status saat ini:{" "}
                <strong>
                  {profile ? ROLE_LABELS[profile.role] : "Tidak terdaftar di database"}
                </strong>
              </p>
              <div className="mt-6 flex w-full flex-col gap-2.5">
                <Button
                  type="button"
                  onClick={() => void handleStrictLogout()}
                  className="min-h-[46px] w-full bg-[#092f68] hover:bg-[#072452]"
                >
                  <LogOut className="h-4 w-4" aria-hidden="true" />
                  Keluar &amp; Kembali ke Login Pengurus
                </Button>
                <Link
                  href="/admin/daftar"
                  className={buttonClasses({
                    variant: "outline",
                    className: "min-h-[44px] w-full",
                  })}
                >
                  <UserPlus className="h-4 w-4" aria-hidden="true" />
                  Ajukan Pendaftaran Pengurus / Admin
                </Link>
              </div>
            </CardContent>
          </Card>
        </div>
      );
    }

    return (
      <div className="mx-auto max-w-lg px-4 py-16 sm:px-6">
        <Card>
          <CardContent className="flex flex-col items-center py-10 text-center">
            <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-amber-50 text-amber-700">
              <ShieldAlert className="h-6 w-6" aria-hidden="true" />
            </div>
            <h1 className="text-2xl font-extrabold text-ink">Akses Terbatas</h1>
            <p className="mt-2 text-sm text-ink-muted">
              Halaman ini hanya tersedia untuk peran tertentu. Peran Anda:{" "}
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

  // Gerbang Sidik Jari Pengurus, atau konfirmasi ringan setelah 2 bulan tidak dibuka untuk Anggota
  if (needsBiometric) {
    const showBioButton =
      inAdminZone || memberBioOptIn || memberBioAvailable;
    return (
      <div
        className={`flex min-h-screen items-center justify-center px-4 py-10 text-white ${
          inAdminZone ? "bg-[#092f68]" : "bg-[#0756a8]"
        }`}
      >
        <div className="w-full max-w-sm rounded-3xl border border-white/15 bg-white/10 p-6 text-center backdrop-blur-sm">
          <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-white p-2 shadow-md">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/images/logo-satupena-hd.png"
              alt="Logo Resmi Satupena Temanggung"
              className="h-full w-full object-contain"
            />
          </div>
          <p className="text-[11px] font-extrabold tracking-widest text-[#f0dfb9] uppercase">
            {inAdminZone ? "Satupena Pengurus" : "Satupena Temanggung"}
          </p>
          <h1 className="mt-1 text-xl font-extrabold">
            {inAdminZone ? "Verifikasi Biometrik" : "Konfirmasi Keamanan Akun"}
          </h1>
          <p className="mt-1 text-[13px] text-[#dbeeff]">
            {inAdminZone
              ? (profile?.displayName ?? firebaseUser?.email ?? profile?.email ?? "Pengguna")
              : "Sudah lebih dari 2 bulan sejak terakhir kali Anda membuka akun. Silakan konfirmasi singkat untuk melanjutkan."}
          </p>
          <span className="mt-2 inline-block rounded-full bg-white/15 px-3 py-0.5 text-[11px] font-bold text-[#f0dfb9]">
            {profile?.displayName ?? firebaseUser?.email ?? profile?.email ?? (inAdminZone ? "Pengurus" : "Anggota")}
          </span>

          {bioError ? (
            <p className="mt-4 rounded-xl bg-rose-500/20 p-2.5 text-xs text-rose-100">
              {bioError}
            </p>
          ) : null}

          {showBioButton ? (
            <button
              type="button"
              disabled={bioBusy}
              onClick={() => void handleBiometricUnlock()}
              className="mt-6 flex min-h-[52px] w-full items-center justify-center gap-2 rounded-2xl bg-white text-[14px] font-extrabold text-[#092f68] shadow-md cursor-pointer"
            >
              <Fingerprint className="h-5 w-5" aria-hidden="true" />
              {bioBusy
                ? "Memeriksa..."
                : inAdminZone
                  ? "Buka dengan Sidik Jari / Wajah"
                  : "Konfirmasi Cepat dengan Biometrik"}
            </button>
          ) : null}

          <button
            type="button"
            onClick={() => void handleStrictLogout()}
            className={
              showBioButton
                ? "mt-3 w-full py-2 text-xs font-semibold text-[#dbeeff] underline underline-offset-4 cursor-pointer"
                : "mt-6 flex min-h-[50px] w-full items-center justify-center rounded-2xl bg-white text-[14px] font-extrabold text-[#0756a8] shadow-md cursor-pointer"
            }
          >
            Masuk dengan Email &amp; Sandi
          </button>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
