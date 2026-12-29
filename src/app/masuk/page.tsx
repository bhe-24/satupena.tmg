"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Eye, EyeOff, Loader2, LogIn } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { getAuthErrorMessage } from "@/lib/auth/errors";
import { resetPasswordSchema, signInSchema } from "@/types/database";
import { SatupenaLogo } from "@/components/brand/SatupenaLogo";
import { Button } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Alert } from "@/components/ui/Alert";

function MasukForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { signIn, resetPassword, firebaseUser, configured } = useAuth();

  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [showPassword, setShowPassword] = React.useState(false);
  const [fieldErrors, setFieldErrors] = React.useState<{
    email?: string;
    password?: string;
  }>({});
  const [error, setError] = React.useState<string | null>(null);
  const [submitting, setSubmitting] = React.useState(false);

  const [resetMode, setResetMode] = React.useState(false);
  const [resetEmail, setResetEmail] = React.useState("");
  const [resetMessage, setResetMessage] = React.useState<string | null>(null);
  const [resetError, setResetError] = React.useState<string | null>(null);
  const [resetLoading, setResetLoading] = React.useState(false);

  const rawNext = searchParams.get("next");
  const safeNext =
    rawNext && rawNext.startsWith("/") && !rawNext.startsWith("//")
      ? rawNext
      : "/portal";

  React.useEffect(() => {
    if (firebaseUser) {
      router.replace(safeNext);
    }
  }, [firebaseUser, router, safeNext]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setFieldErrors({});

    const parsed = signInSchema.safeParse({ email, password });
    if (!parsed.success) {
      const errs = parsed.error.flatten().fieldErrors;
      setFieldErrors({
        email: errs.email?.[0],
        password: errs.password?.[0],
      });
      return;
    }

    setSubmitting(true);
    try {
      await signIn(parsed.data.email, parsed.data.password);
      router.replace(safeNext);
    } catch (err) {
      setError(getAuthErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setResetError(null);
    setResetMessage(null);

    const parsed = resetPasswordSchema.safeParse({ email: resetEmail });
    if (!parsed.success) {
      setResetError(
        parsed.error.flatten().fieldErrors.email?.[0] ?? "Email tidak valid."
      );
      return;
    }

    setResetLoading(true);
    try {
      await resetPassword(parsed.data.email);
      setResetMessage(
        "Tautan pemulihan kata sandi telah dikirim ke email Anda."
      );
    } catch (err) {
      setResetError(getAuthErrorMessage(err));
    } finally {
      setResetLoading(false);
    }
  };

  return (
    <div className="mx-auto flex max-w-md flex-col px-4 py-12 sm:px-6 sm:py-16">
      <div className="mb-6 text-center">
        <div className="mb-4 flex justify-center">
          <SatupenaLogo size={44} showWordmark={false} />
        </div>
        <h1 className="font-serif text-3xl font-semibold tracking-tight text-navy-900">
          {resetMode ? "Atur Ulang Kata Sandi" : "Masuk ke Akun"}
        </h1>
        <p className="mt-1.5 text-sm text-ink-muted">
          {resetMode
            ? "Masukkan email terdaftar untuk menerima tautan pemulihan."
            : "Akses portal anggota, ruang karya, dan layanan Satupena Temanggung."}
        </p>
      </div>

      {!configured ? (
        <Alert variant="warning" title="Firebase belum dikonfigurasi" className="mb-4">
          Lengkapi variabel <code>NEXT_PUBLIC_FIREBASE_*</code> pada{" "}
          <code>.env.local</code> agar autentikasi dapat berjalan.
        </Alert>
      ) : null}

      <Card>
        <CardContent className="p-6">
          {resetMode ? (
            <form onSubmit={handleResetPassword} className="space-y-4" noValidate>
              {resetError ? <Alert variant="error">{resetError}</Alert> : null}
              {resetMessage ? <Alert variant="success">{resetMessage}</Alert> : null}

              <Input
                label="Email Terdaftar"
                type="email"
                autoComplete="email"
                placeholder="nama@email.com"
                value={resetEmail}
                onChange={(e) => setResetEmail(e.target.value)}
                required
              />

              <Button
                type="submit"
                className="w-full"
                disabled={resetLoading || !configured}
              >
                {resetLoading ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : null}
                Kirim Tautan Pemulihan
              </Button>

              <button
                type="button"
                onClick={() => {
                  setResetMode(false);
                  setResetError(null);
                  setResetMessage(null);
                }}
                className="w-full text-center text-sm font-medium text-navy-800 hover:underline underline-offset-4 cursor-pointer"
              >
                Kembali ke halaman masuk
              </button>
            </form>
          ) : (
            <form onSubmit={handleLogin} className="space-y-4" noValidate>
              {error ? <Alert variant="error">{error}</Alert> : null}

              <Input
                label="Email"
                type="email"
                autoComplete="email"
                placeholder="nama@email.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                error={fieldErrors.email}
                required
              />

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label
                    htmlFor="login-password"
                    className="block text-sm font-medium text-ink"
                  >
                    Kata Sandi
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setResetEmail(email);
                      setResetMode(true);
                    }}
                    className="text-xs font-medium text-navy-800 hover:underline underline-offset-4 cursor-pointer"
                  >
                    Lupa kata sandi?
                  </button>
                </div>
                <div className="relative">
                  <input
                    id="login-password"
                    type={showPassword ? "text" : "password"}
                    autoComplete="current-password"
                    placeholder="Masukkan kata sandi"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    aria-invalid={Boolean(fieldErrors.password)}
                    className="flex h-11 w-full rounded-lg border border-border-strong bg-surface pl-3.5 pr-11 text-sm text-ink placeholder:text-ink-muted/70 hover:border-navy-700/60 focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-navy-700"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={
                      showPassword ? "Sembunyikan kata sandi" : "Lihat kata sandi"
                    }
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1.5 text-ink-muted hover:text-navy-900 cursor-pointer"
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <Eye className="h-4 w-4" aria-hidden="true" />
                    )}
                  </button>
                </div>
                {fieldErrors.password ? (
                  <p className="text-xs font-medium text-red-700">
                    {fieldErrors.password}
                  </p>
                ) : null}
              </div>

              <Button
                type="submit"
                className="w-full"
                disabled={submitting || !configured}
              >
                {submitting ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                  <LogIn className="h-4 w-4" aria-hidden="true" />
                )}
                Masuk
              </Button>
            </form>
          )}
        </CardContent>
      </Card>

      <p className="mt-6 text-center text-sm text-ink-muted">
        Belum memiliki akun?{" "}
        <Link
          href="/bergabung"
          className="font-semibold text-navy-900 hover:underline underline-offset-4"
        >
          Daftar anggota baru
        </Link>
      </p>
    </div>
  );
}

export default function MasukPage() {
  return (
    <React.Suspense
      fallback={
        <div className="mx-auto max-w-md px-4 py-16 text-center text-sm text-ink-muted">
          Memuat halaman masuk...
        </div>
      }
    >
      <MasukForm />
    </React.Suspense>
  );
}
