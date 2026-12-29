"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  BadgeCheck,
  BookOpen,
  CreditCard,
  Loader2,
  UserPlus,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { getAuthErrorMessage } from "@/lib/auth/errors";
import { signUpSchema } from "@/types/database";
import { SatupenaLogo } from "@/components/brand/SatupenaLogo";
import { Button } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Alert } from "@/components/ui/Alert";

const BENEFITS = [
  {
    icon: BadgeCheck,
    title: "Gratis pada Fase Awal",
    desc: "Tidak ada biaya pendaftaran maupun iuran wajib untuk keanggotaan awal.",
  },
  {
    icon: CreditCard,
    title: "Kartu Anggota Digital 5 Tahun",
    desc: "Nomor resmi STP-TMG dengan kode QR verifikasi keaslian keanggotaan.",
  },
  {
    icon: BookOpen,
    title: "Ruang Publikasi Karya",
    desc: "Kirim puisi, cerpen, esai, hingga cerita rakyat langsung dari portal.",
  },
];

export default function BergabungPage() {
  const router = useRouter();
  const { signUp, firebaseUser, configured } = useAuth();

  const [fullName, setFullName] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [confirmPassword, setConfirmPassword] = React.useState("");
  const [acceptTerms, setAcceptTerms] = React.useState(false);
  const [acceptPrivacy, setAcceptPrivacy] = React.useState(false);
  const [fieldErrors, setFieldErrors] = React.useState<Record<string, string>>(
    {}
  );
  const [error, setError] = React.useState<string | null>(null);
  const [submitting, setSubmitting] = React.useState(false);

  React.useEffect(() => {
    if (firebaseUser) {
      router.replace("/portal");
    }
  }, [firebaseUser, router]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setFieldErrors({});

    const parsed = signUpSchema.safeParse({
      fullName,
      email,
      password,
      confirmPassword,
      acceptTerms,
      acceptPrivacy,
    });

    if (!parsed.success) {
      const errs = parsed.error.flatten().fieldErrors;
      const mapped: Record<string, string> = {};
      for (const [k, v] of Object.entries(errs)) {
        if (v?.[0]) mapped[k] = v[0];
      }
      setFieldErrors(mapped);
      return;
    }

    setSubmitting(true);
    try {
      await signUp({
        fullName: parsed.data.fullName,
        email: parsed.data.email,
        password: parsed.data.password,
      });
      router.replace("/portal");
    } catch (err) {
      setError(getAuthErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 sm:py-14">
      <div className="grid items-start gap-8 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-5">
          <SatupenaLogo size={42} showWordmark={false} />
          <div>
            <p className="text-xs font-semibold tracking-wider text-gold-600 uppercase">
              Keanggotaan Satupena Temanggung
            </p>
            <h1 className="mt-2 font-serif text-3xl font-semibold tracking-tight text-navy-900 sm:text-4xl">
              Bergabung dengan Komunitas Penulis
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-ink-muted">
              Buat akun terlebih dahulu untuk melanjutkan pengisian formulir
              pendaftaran resmi, memantau status verifikasi, dan mengakses ruang
              anggota.
            </p>
          </div>

          <div className="space-y-3">
            {BENEFITS.map(({ icon: Icon, title, desc }) => (
              <div
                key={title}
                className="flex items-start gap-3 rounded-xl border border-border bg-surface p-4"
              >
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-navy-50 text-navy-800">
                  <Icon className="h-4 w-4" aria-hidden="true" />
                </span>
                <div>
                  <h2 className="text-sm font-semibold text-navy-900">
                    {title}
                  </h2>
                  <p className="mt-0.5 text-xs leading-relaxed text-ink-muted">
                    {desc}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-7">
          {!configured ? (
            <Alert variant="warning" title="Firebase belum dikonfigurasi" className="mb-4">
              Lengkapi variabel <code>NEXT_PUBLIC_FIREBASE_*</code> pada{" "}
              <code>.env.local</code> agar pendaftaran akun dapat berjalan.
            </Alert>
          ) : null}

          <Card>
            <CardContent className="p-6 sm:p-7">
              <h2 className="font-serif text-xl font-semibold text-navy-900">
                Buat Akun Calon Anggota
              </h2>
              <p className="mt-1 text-sm text-ink-muted">
                Formulir verifikasi keanggotaan lengkap akan dibuka pada Tahap 3
                di dalam portal akun Anda.
              </p>

              <form onSubmit={handleSubmit} className="mt-6 space-y-4" noValidate>
                {error ? <Alert variant="error">{error}</Alert> : null}

                <Input
                  label="Nama Lengkap"
                  autoComplete="name"
                  placeholder="Sesuai identitas resmi"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  error={fieldErrors.fullName}
                  required
                />

                <Input
                  label="Email Aktif"
                  type="email"
                  autoComplete="email"
                  placeholder="nama@email.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  error={fieldErrors.email}
                  required
                />

                <div className="grid gap-4 sm:grid-cols-2">
                  <Input
                    label="Kata Sandi"
                    type="password"
                    autoComplete="new-password"
                    placeholder="Minimal 8 karakter"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    error={fieldErrors.password}
                    required
                  />
                  <Input
                    label="Konfirmasi Kata Sandi"
                    type="password"
                    autoComplete="new-password"
                    placeholder="Ulangi kata sandi"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    error={fieldErrors.confirmPassword}
                    required
                  />
                </div>

                <div className="space-y-3 pt-1">
                  <label className="flex items-start gap-2.5 text-sm text-ink-muted cursor-pointer">
                    <input
                      type="checkbox"
                      checked={acceptTerms}
                      onChange={(e) => setAcceptTerms(e.target.checked)}
                      className="mt-1 h-4 w-4 rounded border-border-strong accent-navy-900"
                    />
                    <span>
                      Saya menyetujui ketentuan keanggotaan dan kode etik
                      Satupena Temanggung.
                    </span>
                  </label>
                  {fieldErrors.acceptTerms ? (
                    <p className="text-xs font-medium text-red-700">
                      {fieldErrors.acceptTerms}
                    </p>
                  ) : null}

                  <label className="flex items-start gap-2.5 text-sm text-ink-muted cursor-pointer">
                    <input
                      type="checkbox"
                      checked={acceptPrivacy}
                      onChange={(e) => setAcceptPrivacy(e.target.checked)}
                      className="mt-1 h-4 w-4 rounded border-border-strong accent-navy-900"
                    />
                    <span>
                      Saya menyetujui pengelolaan data pribadi sesuai{" "}
                      <Link
                        href="/kebijakan-privasi"
                        className="font-medium text-navy-900 underline underline-offset-4"
                      >
                        Kebijakan Privasi
                      </Link>
                      .
                    </span>
                  </label>
                  {fieldErrors.acceptPrivacy ? (
                    <p className="text-xs font-medium text-red-700">
                      {fieldErrors.acceptPrivacy}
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
                    <UserPlus className="h-4 w-4" aria-hidden="true" />
                  )}
                  Buat Akun &amp; Lanjutkan
                </Button>
              </form>

              <p className="mt-5 text-center text-sm text-ink-muted">
                Sudah memiliki akun?{" "}
                <Link
                  href="/masuk"
                  className="font-semibold text-navy-900 hover:underline underline-offset-4"
                >
                  Masuk di sini
                </Link>
              </p>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
