"use client";

import * as React from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  ArrowLeft,
  CalendarDays,
  CheckCircle2,
  Clock,
  Loader2,
  MapPin,
  QrCode,
  Share2,
  Users,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { getEventById } from "@/lib/firebase/queries";
import { registerEventPhase2 } from "@/lib/phase2/service";
import {
  EVENT_PARTICIPANT_TYPE_LABELS,
  EVENT_STATUS_LABELS,
  type EventDoc,
  type EventRegistrationDoc,
} from "@/types/database";
import { formatDateID } from "@/lib/utils";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { Button, buttonClasses } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { Input } from "@/components/ui/Input";
import { LoadingState } from "@/components/ui/LoadingState";

function KegiatanDetailInner() {
  const params = useParams<{ eventId: string }>();
  const { firebaseUser, profile } = useAuth();

  const [event, setEvent] = React.useState<EventDoc | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [name, setName] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [phone, setPhone] = React.useState("");
  const [submitting, setSubmitting] = React.useState(false);
  const [registration, setRegistration] =
    React.useState<EventRegistrationDoc | null>(null);
  const [qrUrl, setQrUrl] = React.useState<string | null>(null);
  const [shareNote, setShareNote] = React.useState<string | null>(null);
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);

  const [nowMs, setNowMs] = React.useState<number | null>(null);

  React.useEffect(() => {
    let active = true;
    getEventById(params.eventId)
      .then((res) => {
        if (active) {
          setEvent(res);
          setNowMs(Date.now());
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [params.eventId]);

  const resolvedName = name || profile?.displayName || firebaseUser?.displayName || "";
  const resolvedEmail = email || profile?.email || firebaseUser?.email || "";

  const handleShare = async () => {
    if (!event) return;
    const url = window.location.href;
    const text = `${event.title} — ${formatDateID(event.date)} di ${event.location}`;
    try {
      if (navigator.share) {
        await navigator.share({ title: event.title, text, url });
      } else {
        await navigator.clipboard.writeText(`${text}\n${url}`);
        setShareNote("Tautan kegiatan berhasil disalin.");
        setTimeout(() => setShareNote(null), 3000);
      }
    } catch {
      // Pengguna membatalkan dialog berbagi
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!event) return;
    setErrorMsg(null);

    if (resolvedName.trim().length < 2) {
      setErrorMsg("Nama lengkap peserta wajib diisi.");
      return;
    }
    if (!resolvedEmail.includes("@")) {
      setErrorMsg("Alamat email valid wajib diisi.");
      return;
    }

    setSubmitting(true);
    try {
      const reg = await registerEventPhase2({
        event,
        userId: firebaseUser?.uid ?? null,
        isGuest: !firebaseUser,
        attendeeName: resolvedName.trim(),
        attendeeEmail: resolvedEmail.trim(),
        attendeePhone: phone.trim(),
      });
      setRegistration(reg);
      if (reg.status === "REGISTERED") {
        setEvent((prev) =>
          prev
            ? { ...prev, registeredCount: (prev.registeredCount ?? 0) + 1 }
            : prev
        );
      }
      if (reg.checkInToken) {
        const QRCode = await import("qrcode");
        const dataUrl = await QRCode.toDataURL(reg.checkInToken, {
          width: 240,
          margin: 1,
          color: { dark: "#082C62", light: "#FFFFFF" },
        });
        setQrUrl(dataUrl);
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Gagal mendaftar kegiatan."
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6">
        <LoadingState label="Memuat detail kegiatan..." />
      </div>
    );
  }

  if (!event) {
    return (
      <div className="mx-auto max-w-2xl px-3.5 py-8 sm:px-6 sm:py-12">
        <EmptyState
          icon={CalendarDays}
          title="Kegiatan tidak ditemukan"
          description="Agenda ini belum tersedia atau telah dihapus."
          action={
            <Link
              href="/kegiatan"
              className={buttonClasses({ variant: "primary", size: "sm" })}
            >
              Kembali ke Agenda
            </Link>
          }
        />
      </div>
    );
  }

  const participantType = event.participantType ?? "PUBLIC_ALLOWED";
  const membersOnly = participantType === "MEMBERS_ONLY";
  const deadlinePassed =
    Boolean(event.registrationDeadline) &&
    nowMs !== null &&
    new Date(event.registrationDeadline!).getTime() < nowMs;
  const isFull =
    typeof event.quota === "number" &&
    event.quota > 0 &&
    (event.registeredCount ?? 0) >= event.quota;
  const canRegister =
    event.registrationStatus === "OPEN" && !deadlinePassed && !event.archived;
  const quotaPct =
    event.quota && event.quota > 0
      ? Math.min(100, Math.round(((event.registeredCount ?? 0) / event.quota) * 100))
      : 0;

  return (
    <div className="mx-auto max-w-5xl space-y-4 px-3.5 py-4 pb-10 sm:space-y-6 sm:px-6 sm:py-8">
      <div className="flex items-center justify-between gap-2">
        <Link
          href="/kegiatan"
          className="inline-flex min-h-[40px] items-center gap-1.5 text-[13px] font-semibold text-navy-800 hover:underline underline-offset-4"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Semua Kegiatan
        </Link>
        <Button variant="outline" size="sm" onClick={handleShare}>
          <Share2 className="h-4 w-4" aria-hidden="true" />
          Bagikan
        </Button>
      </div>

      {shareNote ? <Alert variant="success">{shareNote}</Alert> : null}

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="space-y-5 lg:col-span-7">
          {event.poster ? (
            <div className="overflow-hidden rounded-2xl border border-border bg-surface-muted">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={event.poster}
                alt={event.title}
                className="max-h-96 w-full object-cover"
              />
            </div>
          ) : null}

          <div>
            <div className="flex flex-wrap items-center gap-2">
              <Badge
                variant={event.registrationStatus === "OPEN" ? "success" : "gold"}
              >
                {EVENT_STATUS_LABELS[event.registrationStatus]}
              </Badge>
              <Badge variant="navy">
                {EVENT_PARTICIPANT_TYPE_LABELS[participantType]}
              </Badge>
              {event.enableCertificate ? (
                <Badge variant="gold">Tersedia E-Sertifikat</Badge>
              ) : null}
            </div>
            <h1 className="mt-2.5 text-2xl font-extrabold text-ink sm:text-3xl">
              {event.title}
            </h1>
            <p className="mt-1 text-[13.5px] text-ink-muted">
              Penyelenggara: <strong className="text-ink">{event.organizer}</strong>
            </p>
          </div>

          <div className="grid gap-3 rounded-2xl border border-border bg-surface p-4 sm:grid-cols-2">
            <div className="flex items-start gap-2.5 text-[13.5px]">
              <CalendarDays className="mt-0.5 h-4 w-4 text-navy-800" aria-hidden="true" />
              <div>
                <p className="text-xs text-ink-muted">Tanggal</p>
                <p className="font-semibold text-ink">{formatDateID(event.date)}</p>
              </div>
            </div>
            {event.timeLabel ? (
              <div className="flex items-start gap-2.5 text-[13.5px]">
                <Clock className="mt-0.5 h-4 w-4 text-navy-800" aria-hidden="true" />
                <div>
                  <p className="text-xs text-ink-muted">Waktu</p>
                  <p className="font-semibold text-ink">{event.timeLabel}</p>
                </div>
              </div>
            ) : null}
            <div className="flex items-start gap-2.5 text-[13.5px]">
              <MapPin className="mt-0.5 h-4 w-4 text-navy-800" aria-hidden="true" />
              <div>
                <p className="text-xs text-ink-muted">Lokasi</p>
                <p className="font-semibold text-ink">{event.location}</p>
              </div>
            </div>
            {event.quota ? (
              <div className="space-y-1 text-[13.5px]">
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-1.5 text-xs text-ink-muted">
                    <Users className="h-3.5 w-3.5 text-navy-800" aria-hidden="true" />
                    Kuota Peserta
                  </span>
                  <span className="font-mono text-xs font-bold text-ink">
                    {event.registeredCount ?? 0} / {event.quota}
                  </span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-surface-muted">
                  <div
                    className={`h-full rounded-full ${isFull ? "bg-rose-600" : "bg-[#0756a8]"}`}
                    style={{ width: `${quotaPct}%` }}
                  />
                </div>
              </div>
            ) : null}
            {event.registrationDeadline ? (
              <div className="sm:col-span-2 text-xs text-ink-muted">
                Batas akhir pendaftaran:{" "}
                <strong className={deadlinePassed ? "text-rose-700" : "text-ink"}>
                  {formatDateID(event.registrationDeadline)}
                </strong>
              </div>
            ) : null}
          </div>

          <div className="reading-prose whitespace-pre-line">{event.description}</div>

          {event.cancelledReason ? (
            <Alert variant="warning" title="Keterangan Pembatalan">
              {event.cancelledReason}
            </Alert>
          ) : null}

          {event.registrationInfo ? (
            <Alert variant="info" title="Informasi Pendaftaran">
              {event.registrationInfo}
            </Alert>
          ) : null}
        </div>

        <aside className="lg:col-span-5">
          <Card className="sticky top-24">
            <CardContent className="p-5">
              <h2 className="text-lg font-extrabold text-ink">
                Formulir Pendaftaran
              </h2>

              {registration ? (
                <div className="mt-4 space-y-4">
                  <Alert
                    variant="success"
                    title={
                      registration.status === "WAITLIST"
                        ? "Masuk Daftar Tunggu"
                        : "Pendaftaran Berhasil"
                    }
                  >
                    {registration.status === "WAITLIST"
                      ? "Kuota penuh. Data Anda tercatat dalam daftar tunggu panitia."
                      : "Simpan tiket QR ini untuk presensi di lokasi kegiatan."}
                  </Alert>

                  <div className="rounded-2xl border border-[#b7d3ec] bg-[#f5f8fc] p-4 text-center">
                    <p className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wide text-[#0756a8]">
                      <QrCode className="h-4 w-4" aria-hidden="true" />
                      Tiket Presensi Digital
                    </p>
                    {qrUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={qrUrl}
                        alt="Kode QR Presensi"
                        className="mx-auto mt-3 h-44 w-44 rounded-xl border border-border bg-white p-2"
                      />
                    ) : null}
                    <p className="mt-2 font-mono text-sm font-bold text-ink">
                      {registration.checkInToken}
                    </p>
                    <p className="mt-1 text-xs text-ink-muted">
                      {registration.attendeeName} (
                      {registration.isGuest ? "Peserta Umum" : "Anggota"})
                    </p>
                  </div>

                  {firebaseUser ? (
                    <Link
                      href="/portal/kegiatan"
                      className={buttonClasses({
                        variant: "outline",
                        className: "w-full min-h-[44px]",
                      })}
                    >
                      <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                      Lihat di Kegiatan Saya
                    </Link>
                  ) : null}
                </div>
              ) : !canRegister ? (
                <Alert variant="warning" className="mt-4">
                  {deadlinePassed
                    ? "Batas waktu pendaftaran kegiatan ini sudah berakhir."
                    : event.archived
                      ? "Kegiatan ini telah diarsipkan."
                      : `Pendaftaran saat ini berstatus "${EVENT_STATUS_LABELS[event.registrationStatus]}".`}
                </Alert>
              ) : membersOnly && !firebaseUser ? (
                <div className="mt-4 space-y-3">
                  <p className="text-[13.5px] leading-relaxed text-ink-muted">
                    Kegiatan ini khusus untuk anggota Satupena. Silakan masuk
                    terlebih dahulu untuk mendaftar.
                  </p>
                  <Link
                    href={`/masuk?next=${encodeURIComponent(`/kegiatan/${event.eventId}`)}`}
                    className={buttonClasses({
                      variant: "primary",
                      className: "w-full min-h-[46px]",
                    })}
                  >
                    Masuk sebagai Anggota
                  </Link>
                </div>
              ) : (
                <form onSubmit={handleRegister} className="mt-4 space-y-3.5">
                  {!firebaseUser ? (
                    <Alert variant="info">
                      Terbuka untuk <strong>peserta umum tanpa login</strong>.
                      Ingin riwayat otomatis &amp; e-sertifikat tersimpan di akun?{" "}
                      <Link
                        href={`/masuk?next=${encodeURIComponent(`/kegiatan/${event.eventId}`)}`}
                        className="font-bold underline"
                      >
                        Masuk di sini
                      </Link>
                      .
                    </Alert>
                  ) : null}
                  {isFull ? (
                    <Alert variant="warning">
                      Kuota sudah penuh. Pendaftaran Anda akan tercatat sebagai{" "}
                      <strong>Daftar Tunggu</strong>.
                    </Alert>
                  ) : null}
                  {errorMsg ? <Alert variant="error">{errorMsg}</Alert> : null}
                  <Input
                    label="Nama Lengkap"
                    value={resolvedName}
                    onChange={(e) => setName(e.target.value)}
                    required
                  />
                  <Input
                    label="Email"
                    type="email"
                    value={resolvedEmail}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                  />
                  <Input
                    label="Nomor WhatsApp (opsional)"
                    placeholder="08xxxxxxxxxx"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                  />
                  <Button
                    type="submit"
                    className="min-h-[46px] w-full text-[14px]"
                    disabled={submitting}
                  >
                    {submitting ? (
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    ) : null}
                    {isFull ? "Daftar Antrean Tunggu" : "Konfirmasi Pendaftaran"}
                  </Button>
                </form>
              )}
            </CardContent>
          </Card>
        </aside>
      </div>
    </div>
  );
}

export default function KegiatanDetailPage() {
  return (
    <React.Suspense
      fallback={
        <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6">
          <LoadingState label="Memuat halaman..." />
        </div>
      }
    >
      <KegiatanDetailInner />
    </React.Suspense>
  );
}
