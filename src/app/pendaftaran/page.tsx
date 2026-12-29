"use client";

import * as React from "react";
import Link from "next/link";
import {
  CheckCircle2,
  ClipboardCheck,
  Loader2,
  Upload,
} from "lucide-react";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import { useAuth } from "@/context/AuthContext";
import {
  getUserApplication,
  resubmitMembershipApplication,
  submitMembershipApplication,
} from "@/lib/membership/service";
import {
  membershipApplicationSchema,
  type ApplicationStatus,
  type MembershipApplicationDoc,
} from "@/types/database";
import { cn, formatDateID } from "@/lib/utils";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { Button, buttonClasses } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { LoadingState } from "@/components/ui/LoadingState";

const WRITING_FIELDS = [
  "Puisi",
  "Cerpen",
  "Esai",
  "Artikel",
  "Opini",
  "Resensi",
  "Prosa",
  "Cerita Rakyat",
  "Novel",
  "Jurnalistik",
  "Nonfiksi",
];

const APP_STATUS_LABELS: Record<ApplicationStatus, string> = {
  PENDING: "Menunggu Pemeriksaan",
  UNDER_REVIEW: "Sedang Ditinjau",
  NEEDS_CORRECTION: "Perlu Perbaikan",
  APPROVED: "Disetujui",
  REJECTED: "Belum Disetujui",
};

function PendaftaranContent() {
  const { firebaseUser, profile, member } = useAuth();
  const [existing, setExisting] =
    React.useState<MembershipApplicationDoc | null>(null);
  const [loading, setLoading] = React.useState(true);

  const [fullName, setFullName] = React.useState("");
  const [penName, setPenName] = React.useState("");
  const [birthPlace, setBirthPlace] = React.useState("");
  const [birthDate, setBirthDate] = React.useState("");
  const [address, setAddress] = React.useState("");
  const [whatsappNumber, setWhatsappNumber] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [writingFields, setWritingFields] = React.useState<string[]>([]);
  const [writingExperience, setWritingExperience] = React.useState("");
  const [reasonToJoin, setReasonToJoin] = React.useState("");
  const [termsAccepted, setTermsAccepted] = React.useState(false);
  const [privacyAccepted, setPrivacyAccepted] = React.useState(false);
  const [photoFile, setPhotoFile] = React.useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = React.useState<string | null>(null);

  const [errors, setErrors] = React.useState<Record<string, string>>({});
  const [submitError, setSubmitError] = React.useState<string | null>(null);
  const [submitting, setSubmitting] = React.useState(false);

  React.useEffect(() => {
    if (!firebaseUser) return;
    let active = true;
    getUserApplication(firebaseUser.uid)
      .then((app) => {
        if (!active) return;
        setExisting(app);
        if (app) {
          setFullName(app.personalData.fullName);
          setPenName(app.personalData.penName ?? "");
          setBirthPlace(app.personalData.birthPlace);
          setBirthDate(app.personalData.birthDate);
          setAddress(app.personalData.address);
          setWhatsappNumber(app.personalData.whatsappNumber);
          setEmail(app.personalData.email);
          setWritingFields(app.personalData.writingFields);
          setWritingExperience(app.personalData.writingExperience);
          setReasonToJoin(app.personalData.reasonToJoin);
          setPhotoPreview(app.personalData.profilePhotoUrl ?? null);
          setTermsAccepted(app.consents.membershipTermsAccepted);
          setPrivacyAccepted(app.consents.privacyPolicyAccepted);
        } else {
          setFullName(profile?.displayName ?? firebaseUser.displayName ?? "");
          setEmail(profile?.email ?? firebaseUser.email ?? "");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [firebaseUser, profile]);

  const toggleField = (field: string) => {
    setWritingFields((prev) =>
      prev.includes(field) ? prev.filter((f) => f !== field) : [...prev, field]
    );
  };

  const handlePhotoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      setSubmitError("Foto profil harus berformat JPEG, PNG, atau WebP.");
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      setSubmitError("Ukuran foto profil maksimal 2 MB.");
      return;
    }
    setSubmitError(null);
    setPhotoFile(file);
    setPhotoPreview(URL.createObjectURL(file));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser) return;
    setErrors({});
    setSubmitError(null);

    const parsed = membershipApplicationSchema.safeParse({
      fullName,
      penName: penName || undefined,
      birthPlace,
      birthDate,
      address,
      whatsappNumber,
      email,
      writingFields,
      writingExperience,
      reasonToJoin,
      membershipTermsAccepted: termsAccepted,
      privacyPolicyAccepted: privacyAccepted,
    });

    if (!parsed.success) {
      const fe = parsed.error.flatten().fieldErrors;
      const mapped: Record<string, string> = {};
      for (const [k, v] of Object.entries(fe)) {
        if (v?.[0]) mapped[k] = v[0];
      }
      setErrors(mapped);
      return;
    }

    setSubmitting(true);
    try {
      if (existing && existing.status === "NEEDS_CORRECTION") {
        await resubmitMembershipApplication({
          applicationId: existing.applicationId,
          uid: firebaseUser.uid,
          input: parsed.data,
          existingPhotoUrl: existing.personalData.profilePhotoUrl,
          profilePhotoFile: photoFile,
        });
        setExisting({ ...existing, status: "PENDING" });
      } else {
        const created = await submitMembershipApplication({
          uid: firebaseUser.uid,
          input: parsed.data,
          profilePhotoFile: photoFile,
        });
        setExisting(created);
      }
    } catch (err) {
      setSubmitError(
        err instanceof Error
          ? err.message
          : "Gagal mengirim formulir pendaftaran."
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
        <LoadingState label="Memeriksa status pendaftaran..." />
      </div>
    );
  }

  if (member) {
    return (
      <div className="mx-auto max-w-xl px-4 py-14 sm:px-6">
        <Card>
          <CardContent className="flex flex-col items-center p-8 text-center">
            <CheckCircle2 className="h-10 w-10 text-emerald-700" aria-hidden="true" />
            <h1 className="mt-3 font-serif text-2xl font-semibold text-navy-900">
              Anda Sudah Menjadi Anggota Resmi
            </h1>
            <p className="mt-2 font-mono text-sm font-semibold text-gold-700">
              {member.memberNumber}
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link href="/portal/kartu" className={buttonClasses({ variant: "primary" })}>
                Lihat Kartu Anggota
              </Link>
              <Link href="/portal" className={buttonClasses({ variant: "outline" })}>
                Portal Anggota
              </Link>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  const showStatusOnly =
    existing &&
    (existing.status === "PENDING" ||
      existing.status === "UNDER_REVIEW" ||
      existing.status === "APPROVED" ||
      existing.status === "REJECTED");

  if (showStatusOnly && existing) {
    return (
      <div className="mx-auto max-w-2xl space-y-6 px-4 py-12 sm:px-6">
        <Card>
          <CardContent className="space-y-4 p-6 sm:p-8">
            <div className="flex items-center justify-between gap-2">
              <span className="flex items-center gap-2 text-xs font-semibold tracking-wider text-gold-600 uppercase">
                <ClipboardCheck className="h-4 w-4" aria-hidden="true" />
                Status Pendaftaran
              </span>
              <Badge
                variant={
                  existing.status === "APPROVED"
                    ? "success"
                    : existing.status === "REJECTED"
                      ? "danger"
                      : "warning"
                }
              >
                {APP_STATUS_LABELS[existing.status]}
              </Badge>
            </div>
            <h1 className="font-serif text-2xl font-semibold text-navy-900">
              {existing.personalData.fullName}
            </h1>
            <dl className="grid gap-3 rounded-lg border border-border bg-paper p-4 text-sm sm:grid-cols-2">
              <div>
                <dt className="text-xs text-ink-muted">Nomor Registrasi</dt>
                <dd className="font-mono font-semibold text-navy-900">
                  {existing.registrationNumber}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-ink-muted">Tanggal Pengajuan</dt>
                <dd className="font-medium text-ink">
                  {formatDateID(existing.submissionDate)}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-ink-muted">Biaya Fase Awal</dt>
                <dd className="font-medium text-emerald-700">GRATIS</dd>
              </div>
              <div>
                <dt className="text-xs text-ink-muted">Bidang</dt>
                <dd className="text-ink">
                  {existing.personalData.writingFields.join(", ")}
                </dd>
              </div>
            </dl>
            {existing.reviewNotes ? (
              <Alert variant={existing.status === "REJECTED" ? "error" : "info"} title="Catatan Pemeriksa">
                {existing.reviewNotes}
              </Alert>
            ) : null}
            <div className="pt-2">
              <Link href="/portal" className={buttonClasses({ variant: "outline" })}>
                Kembali ke Portal Akun
              </Link>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6 px-4 py-10 sm:px-6 sm:py-14">
      <header>
        <p className="text-xs font-semibold tracking-wider text-gold-600 uppercase">
          Pendaftaran Resmi &bull; Gratis Fase Awal
        </p>
        <h1 className="mt-1 font-serif text-3xl font-semibold text-navy-900">
          {existing?.status === "NEEDS_CORRECTION"
            ? "Perbaiki Data Pendaftaran"
            : "Formulir Pendaftaran Anggota"}
        </h1>
        <p className="mt-2 text-sm text-ink-muted">
          Data pribadi dijaga secara tertutup dan hanya digunakan untuk
          verifikasi keanggotaan Satupena Temanggung.
        </p>
      </header>

      {existing?.status === "NEEDS_CORRECTION" && existing.reviewNotes ? (
        <Alert variant="warning" title="Perlu Perbaikan dari Administrator">
          {existing.reviewNotes}
        </Alert>
      ) : null}

      <Card>
        <CardContent className="p-6 sm:p-8">
          <form onSubmit={handleSubmit} className="space-y-5" noValidate>
            {submitError ? <Alert variant="error">{submitError}</Alert> : null}

            <div className="grid gap-4 sm:grid-cols-2">
              <Input
                label="Nama Lengkap"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                error={errors.fullName}
                required
              />
              <Input
                label="Nama Pena (opsional)"
                value={penName}
                onChange={(e) => setPenName(e.target.value)}
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <Input
                label="Tempat Lahir"
                value={birthPlace}
                onChange={(e) => setBirthPlace(e.target.value)}
                error={errors.birthPlace}
                required
              />
              <Input
                label="Tanggal Lahir"
                type="date"
                value={birthDate}
                onChange={(e) => setBirthDate(e.target.value)}
                error={errors.birthDate}
                required
              />
            </div>

            <Input
              label="Alamat Domisili"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              error={errors.address}
              required
            />

            <div className="grid gap-4 sm:grid-cols-2">
              <Input
                label="Nomor WhatsApp"
                placeholder="08xxxxxxxxxx"
                value={whatsappNumber}
                onChange={(e) => setWhatsappNumber(e.target.value)}
                error={errors.whatsappNumber}
                required
              />
              <Input
                label="Email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                error={errors.email}
                required
              />
            </div>

            {/* Foto Profil */}
            <div className="space-y-2">
              <span className="block text-sm font-medium text-ink">
                Foto Profil (JPEG/PNG/WebP, maks 2 MB)
              </span>
              <div className="flex items-center gap-4">
                {photoPreview ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={photoPreview}
                    alt="Pratinjau foto"
                    className="h-16 w-16 rounded-xl border border-border object-cover"
                  />
                ) : null}
                <label className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-lg border border-border-strong bg-surface px-4 text-xs font-medium text-navy-900 hover:bg-navy-50">
                  <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                  Pilih Foto
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={handlePhotoChange}
                    className="sr-only"
                  />
                </label>
              </div>
            </div>

            {/* Bidang Kepenulisan */}
            <div className="space-y-2">
              <span className="block text-sm font-medium text-ink">
                Bidang Kepenulisan
              </span>
              <div className="flex flex-wrap gap-2">
                {WRITING_FIELDS.map((field) => {
                  const selected = writingFields.includes(field);
                  return (
                    <button
                      key={field}
                      type="button"
                      onClick={() => toggleField(field)}
                      className={cn(
                        "rounded-full border px-3 py-1.5 text-xs font-medium cursor-pointer transition-colors",
                        selected
                          ? "border-navy-900 bg-navy-900 text-white"
                          : "border-border bg-surface text-ink-muted hover:text-navy-900"
                      )}
                    >
                      {field}
                    </button>
                  );
                })}
              </div>
              {errors.writingFields ? (
                <p className="text-xs font-medium text-red-700">
                  {errors.writingFields}
                </p>
              ) : null}
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="writing-exp"
                className="block text-sm font-medium text-ink"
              >
                Pengalaman Menulis
              </label>
              <textarea
                id="writing-exp"
                rows={3}
                value={writingExperience}
                onChange={(e) => setWritingExperience(e.target.value)}
                placeholder="Ceritakan singkat karya, media, atau komunitas yang pernah diikuti."
                className="w-full rounded-lg border border-border-strong bg-surface p-3 text-sm text-ink placeholder:text-ink-muted/70 focus-visible:outline-2 focus-visible:outline-navy-700"
                required
              />
              {errors.writingExperience ? (
                <p className="text-xs font-medium text-red-700">
                  {errors.writingExperience}
                </p>
              ) : null}
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="reason-join"
                className="block text-sm font-medium text-ink"
              >
                Alasan Bergabung
              </label>
              <textarea
                id="reason-join"
                rows={3}
                value={reasonToJoin}
                onChange={(e) => setReasonToJoin(e.target.value)}
                placeholder="Apa harapan dan kontribusi yang ingin Anda bangun bersama Satupena?"
                className="w-full rounded-lg border border-border-strong bg-surface p-3 text-sm text-ink placeholder:text-ink-muted/70 focus-visible:outline-2 focus-visible:outline-navy-700"
                required
              />
              {errors.reasonToJoin ? (
                <p className="text-xs font-medium text-red-700">
                  {errors.reasonToJoin}
                </p>
              ) : null}
            </div>

            <div className="space-y-2.5 border-t border-border pt-4">
              <label className="flex items-start gap-2.5 text-sm text-ink-muted cursor-pointer">
                <input
                  type="checkbox"
                  checked={termsAccepted}
                  onChange={(e) => setTermsAccepted(e.target.checked)}
                  className="mt-1 h-4 w-4 accent-navy-900"
                />
                <span>
                  Saya menyetujui ketentuan keanggotaan Satupena Temanggung.
                </span>
              </label>
              {errors.membershipTermsAccepted ? (
                <p className="text-xs font-medium text-red-700">
                  {errors.membershipTermsAccepted}
                </p>
              ) : null}

              <label className="flex items-start gap-2.5 text-sm text-ink-muted cursor-pointer">
                <input
                  type="checkbox"
                  checked={privacyAccepted}
                  onChange={(e) => setPrivacyAccepted(e.target.checked)}
                  className="mt-1 h-4 w-4 accent-navy-900"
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
              {errors.privacyPolicyAccepted ? (
                <p className="text-xs font-medium text-red-700">
                  {errors.privacyPolicyAccepted}
                </p>
              ) : null}
            </div>

            <Button type="submit" className="w-full" disabled={submitting}>
              {submitting ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : null}
              {existing?.status === "NEEDS_CORRECTION"
                ? "Kirim Ulang Perbaikan"
                : "Kirim Pendaftaran Anggota"}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}

export default function PendaftaranPage() {
  return (
    <ProtectedRoute>
      <PendaftaranContent />
    </ProtectedRoute>
  );
}
