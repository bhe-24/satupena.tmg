"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Eye,
  EyeOff,
  Fingerprint,
  Loader2,
  MailCheck,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";
import { Capacitor } from "@capacitor/core";
import { sendEmailVerification, signInWithEmailAndPassword } from "firebase/auth";
import { useAuth } from "@/context/AuthContext";
import { getFirebaseAuth } from "@/lib/firebase/client";
import { getAuthErrorMessage } from "@/lib/auth/errors";
import { ROLE_LABELS, isAdminRole } from "@/lib/auth/permissions";
import { APP_VERSION } from "@/lib/platform";
import {
  OUTDATED_APK_MESSAGE,
  checkBiometricAvailability,
  getNativeAppDiagnostics,
  isBiometricLockEnabled,
  markBiometricUnlockedThisSession,
  promptBiometricAuth,
  setBiometricLockEnabled,
} from "@/lib/native/satupenaNative";
import { verifyStaffAccountAccess } from "@/lib/phase2/staff-auth";
import type { UserRole } from "@/types/database";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";

export default function AdminMasukPage() {
  const router = useRouter();
  const { signOut, refreshProfile, isAuthenticated, profile } = useAuth();

  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [showPassword, setShowPassword] = React.useState(false);
  const [submitting, setSubmitting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [emailPendingUser, setEmailPendingUser] = React.useState(false);
  const [resentMsg, setResentMsg] = React.useState<string | null>(null);

  const [bioSetupUid, setBioSetupUid] = React.useState<string | null>(null);
  const [bioSetupRole, setBioSetupRole] = React.useState<UserRole | null>(null);
  const [bioBusy, setBioBusy] = React.useState(false);
  const [pluginOutdated, setPluginOutdated] = React.useState(false);

  React.useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;
    let active = true;
    void getNativeAppDiagnostics().then((diag) => {
      if (active && diag.isNative && !diag.pluginAvailable) {
        setPluginOutdated(true);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  React.useEffect(() => {
    if (
      !submitting &&
      !bioSetupUid &&
      !emailPendingUser &&
      isAuthenticated &&
      profile &&
      isAdminRole(profile.role) &&
      profile.accountStatus === "ACTIVE"
    ) {
      router.replace("/admin");
    }
  }, [
    submitting,
    bioSetupUid,
    emailPendingUser,
    isAuthenticated,
    profile,
    router,
  ]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setResentMsg(null);
    setEmailPendingUser(false);

    const auth = getFirebaseAuth();
    if (!auth) {
      setError("Firebase belum dikonfigurasi.");
      return;
    }

    setSubmitting(true);
    try {
      const cred = await signInWithEmailAndPassword(
        auth,
        email.trim().toLowerCase(),
        password
      );
      const check = await verifyStaffAccountAccess(cred.user.uid);

      if (!check.allowed || !check.role) {
        await signOut();
        setError(
          check.reason ||
            "Akses ditolak: akun ini tidak terdaftar sebagai Pengurus atau Admin."
        );
        return;
      }

      // Pengurus (Editor / Pengelola Konten) wajib verifikasi email
      if (
        (check.role === "EDITOR" || check.role === "CONTENT_MANAGER") &&
        !cred.user.emailVerified
      ) {
        setEmailPendingUser(true);
        setError(
          "Email akun Pengurus Anda belum diverifikasi. Silakan buka tautan verifikasi di kotak masuk email Anda."
        );
        return;
      }

      await refreshProfile();

      // Jika Admin/Super Admin dan biometrik perangkat tersedia tapi belum aktif, tawarkan aktivasi
      if (
        (check.role === "ADMIN" || check.role === "SUPER_ADMIN") &&
        !isBiometricLockEnabled(cred.user.uid)
      ) {
        const bio = await checkBiometricAvailability();
        if (bio.available) {
          setBioSetupUid(cred.user.uid);
          setBioSetupRole(check.role);
          return;
        }
      }

      markBiometricUnlockedThisSession(cred.user.uid);
      router.replace("/admin");
    } catch (err) {
      setError(getAuthErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleResendVerification = async () => {
    const auth = getFirebaseAuth();
    if (!auth?.currentUser) return;
    try {
      await sendEmailVerification(auth.currentUser);
      setResentMsg(
        "Email verifikasi baru telah dikirim. Periksa kotak masuk atau folder spam."
      );
      await signOut();
      setEmailPendingUser(false);
    } catch {
      setError("Gagal mengirim ulang email verifikasi. Coba beberapa saat lagi.");
    }
  };

  const handleEnableBiometric = async () => {
    if (!bioSetupUid) return;
    setBioBusy(true);
    const res = await promptBiometricAuth({
      title: "Aktifkan Sidik Jari / Wajah",
      subtitle: "Untuk masuk cepat ke Satupena Pengurus",
    });
    setBioBusy(false);
    if (res.verified) {
      setBiometricLockEnabled(bioSetupUid, true);
      markBiometricUnlockedThisSession(bioSetupUid);
      router.replace("/admin");
    } else if (res.error) {
      setError(res.error);
    }
  };

  const handleSkipBiometric = () => {
    if (!bioSetupUid) return;
    markBiometricUnlockedThisSession(bioSetupUid);
    router.replace("/admin");
  };

  if (bioSetupUid) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#092f68] px-4 py-10 text-white">
        <div className="w-full max-w-sm rounded-3xl border border-white/15 bg-white p-6 text-center text-ink shadow-2xl">
          <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#e8eff8] text-[#092f68]">
            <Fingerprint className="h-7 w-7" aria-hidden="true" />
          </div>
          <h1 className="text-xl font-extrabold text-ink">
            Aktifkan Sidik Jari / Wajah?
          </h1>
          <p className="mt-1.5 text-[13px] leading-relaxed text-ink-muted">
            Akun <strong>{bioSetupRole ? ROLE_LABELS[bioSetupRole] : "Admin"}</strong>{" "}
            berhasil diverifikasi. Aktifkan masuk cepat dengan sidik jari/wajah
            perangkat untuk keamanan ekstra.
          </p>
          {error ? (
            <Alert variant="error" className="mt-3 text-left">
              {error}
            </Alert>
          ) : null}
          <div className="mt-5 space-y-2.5">
            <Button
              type="button"
              disabled={bioBusy}
              onClick={() => void handleEnableBiometric()}
              className="min-h-[48px] w-full bg-[#092f68] hover:bg-[#072452]"
            >
              <Fingerprint className="h-4.5 w-4.5" aria-hidden="true" />
              {bioBusy ? "Memindai..." : "Aktifkan Sidik Jari / Wajah"}
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={handleSkipBiometric}
              className="min-h-[44px] w-full"
            >
              Lewati &amp; Masuk Langsung
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-gradient-to-b from-[#092f68] via-[#092f68] to-[#061e44] px-4 pt-[calc(2rem+var(--safe-top))] pb-[calc(2rem+var(--safe-bottom))] text-white">
      <div className="w-full max-w-md space-y-5">
        <div className="text-center">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl border-2 border-white/80 bg-white p-2 shadow-lg">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/images/logo-satupena-hd.png"
              alt="Logo Resmi Satupena Temanggung"
              className="h-full w-full object-contain"
            />
          </div>
          <p className="mt-3 text-[11px] font-extrabold tracking-[0.16em] text-[#f0dfb9] uppercase">
            Akses Khusus Internal
          </p>
          <h1 className="mt-1 text-2xl font-extrabold tracking-tight">
            Satupena Pengurus
          </h1>
          <p className="mt-1 text-[13px] text-[#c8d9ef]">
            Portal Pengurus, Editor, Administrator &amp; Developer
          </p>
        </div>

        <div className="rounded-3xl bg-white p-6 text-ink shadow-2xl">
          <form onSubmit={handleLogin} className="space-y-4">
            {pluginOutdated ? (
              <Alert variant="warning">
                <p className="font-semibold">{OUTDATED_APK_MESSAGE}</p>
                <Link
                  href="/unduh"
                  className="mt-2 inline-flex min-h-[36px] items-center rounded-lg bg-[#092f68] px-3 text-xs font-bold text-white"
                >
                  Unduh &amp; Perbarui APK {APP_VERSION}
                </Link>
              </Alert>
            ) : null}

            {error ? (
              <div className="rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-[13px] text-rose-800">
                <div className="flex items-start gap-2">
                  <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-rose-700" aria-hidden="true" />
                  <p className="font-semibold leading-relaxed">{error}</p>
                </div>
                {emailPendingUser ? (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => void handleResendVerification()}
                    className="mt-2.5 min-h-[38px]"
                  >
                    <MailCheck className="h-4 w-4" aria-hidden="true" />
                    Kirim Ulang Email Verifikasi
                  </Button>
                ) : null}
              </div>
            ) : null}

            {resentMsg ? <Alert variant="success">{resentMsg}</Alert> : null}

            <Input
              label="Email Pengurus / Admin"
              type="email"
              autoComplete="email"
              placeholder="pengurus@satupena.id"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />

            <div className="space-y-1.5">
              <label
                htmlFor="admin-password"
                className="block text-sm font-semibold text-ink"
              >
                Kata Sandi
              </label>
              <div className="relative">
                <input
                  id="admin-password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  placeholder="Masukkan kata sandi"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="flex min-h-[44px] w-full rounded-[11px] border border-[#dce5ee] bg-white pl-3.5 pr-11 text-sm text-ink placeholder:text-[#8492a3] focus-visible:outline-2 focus-visible:outline-[#092f68]"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((p) => !p)}
                  aria-label={showPassword ? "Sembunyikan sandi" : "Lihat sandi"}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1.5 text-ink-muted cursor-pointer"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Eye className="h-4 w-4" aria-hidden="true" />
                  )}
                </button>
              </div>
            </div>

            <Button
              type="submit"
              disabled={submitting}
              className="min-h-[48px] w-full bg-[#092f68] text-[14px] hover:bg-[#072452]"
            >
              {submitting ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <ShieldCheck className="h-4.5 w-4.5" aria-hidden="true" />
              )}
              Masuk Panel Pengurus
            </Button>
          </form>

          <div className="mt-5 border-t border-border pt-4 text-center text-[13px] text-ink-muted">
            Belum terdaftar sebagai pengurus atau admin?{" "}
            <Link
              href="/admin/daftar"
              className="font-bold text-[#092f68] hover:underline underline-offset-4"
            >
              Daftar di sini
            </Link>
          </div>
        </div>

        <p className="text-center text-[11px] text-[#9fb8d8]">
          Akun anggota biasa tidak dapat masuk ke aplikasi Satupena Pengurus.
        </p>
      </div>
    </div>
  );
}
