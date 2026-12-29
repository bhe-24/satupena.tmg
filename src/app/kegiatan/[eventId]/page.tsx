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
  Users,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { getEventById, registerForEvent } from "@/lib/firebase/queries";
import { EVENT_STATUS_LABELS, type EventDoc } from "@/types/database";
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
  const [successMsg, setSuccessMsg] = React.useState<string | null>(null);
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);

  React.useEffect(() => {
    let active = true;
    getEventById(params.eventId)
      .then((res) => {
        if (active) setEvent(res);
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

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!event || !firebaseUser) return;
    setErrorMsg(null);
    setSuccessMsg(null);

    if (resolvedName.trim().length < 2) {
      setErrorMsg("Nama peserta wajib diisi.");
      return;
    }

    setSubmitting(true);
    try {
      await registerForEvent({
        event,
        userId: firebaseUser.uid,
        attendeeName: resolvedName.trim(),
        attendeeEmail: resolvedEmail.trim(),
        attendeePhone: phone.trim(),
      });
      setEvent((prev) =>
        prev
          ? { ...prev, registeredCount: (prev.registeredCount ?? 0) + 1 }
          : prev
      );
      setSuccessMsg(
        "Pendaftaran kegiatan berhasil disimpan. Cek riwayat di Portal Akun Anda."
      );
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
      <div className="mx-auto max-w-2xl px-4 py-16 sm:px-6">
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

  const isFull =
    typeof event.quota === "number" &&
    event.quota > 0 &&
    (event.registeredCount ?? 0) >= event.quota;
  const canRegister = event.registrationStatus === "OPEN" && !isFull;

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-10 sm:px-6 sm:py-14">
      <Link
        href="/kegiatan"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-navy-800 hover:underline underline-offset-4"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        Semua Kegiatan
      </Link>

      <div className="grid gap-8 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-7">
          {event.poster ? (
            <div className="overflow-hidden rounded-xl border border-border bg-surface-muted">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={event.poster}
                alt={event.title}
                className="w-full max-h-96 object-cover"
              />
            </div>
          ) : null}

          <div>
            <Badge
              variant={event.registrationStatus === "OPEN" ? "success" : "gold"}
            >
              {EVENT_STATUS_LABELS[event.registrationStatus]}
            </Badge>
            <h1 className="mt-3 font-serif text-3xl font-semibold text-navy-900 sm:text-4xl">
              {event.title}
            </h1>
            <p className="mt-1 text-sm text-ink-muted">
              Penyelenggara: <strong className="text-ink">{event.organizer}</strong>
            </p>
          </div>

          <div className="grid gap-3 rounded-xl border border-border bg-surface p-5 sm:grid-cols-2">
            <div className="flex items-start gap-2.5 text-sm">
              <CalendarDays className="mt-0.5 h-4 w-4 text-navy-800" aria-hidden="true" />
              <div>
                <p className="text-xs text-ink-muted">Tanggal</p>
                <p className="font-medium text-ink">{formatDateID(event.date)}</p>
              </div>
            </div>
            {event.timeLabel ? (
              <div className="flex items-start gap-2.5 text-sm">
                <Clock className="mt-0.5 h-4 w-4 text-navy-800" aria-hidden="true" />
                <div>
                  <p className="text-xs text-ink-muted">Waktu</p>
                  <p className="font-medium text-ink">{event.timeLabel}</p>
                </div>
              </div>
            ) : null}
            <div className="flex items-start gap-2.5 text-sm">
              <MapPin className="mt-0.5 h-4 w-4 text-navy-800" aria-hidden="true" />
              <div>
                <p className="text-xs text-ink-muted">Lokasi</p>
                <p className="font-medium text-ink">{event.location}</p>
              </div>
            </div>
            {event.quota ? (
              <div className="flex items-start gap-2.5 text-sm">
                <Users className="mt-0.5 h-4 w-4 text-navy-800" aria-hidden="true" />
                <div>
                  <p className="text-xs text-ink-muted">Kuota Peserta</p>
                  <p className="font-mono font-medium text-ink">
                    {event.registeredCount ?? 0} / {event.quota}
                  </p>
                </div>
              </div>
            ) : null}
          </div>

          <div className="reading-prose whitespace-pre-line">
            {event.description}
          </div>
          {event.registrationInfo ? (
            <Alert variant="info" title="Informasi Pendaftaran">
              {event.registrationInfo}
            </Alert>
          ) : null}
        </div>

        <aside className="lg:col-span-5">
          <Card className="sticky top-24">
            <CardContent className="p-6">
              <h2 className="font-serif text-xl font-semibold text-navy-900">
                Formulir Pendaftaran
              </h2>

              {successMsg ? (
                <div className="mt-4 space-y-3">
                  <Alert variant="success" title="Terdaftar">
                    {successMsg}
                  </Alert>
                  <Link
                    href="/portal/kegiatan"
                    className={buttonClasses({
                      variant: "outline",
                      className: "w-full",
                    })}
                  >
                    <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                    Lihat Riwayat Kegiatan
                  </Link>
                </div>
              ) : !canRegister ? (
                <Alert variant="warning" className="mt-4">
                  {isFull
                    ? "Kuota peserta untuk kegiatan ini sudah terpenuhi."
                    : `Pendaftaran saat ini berstatus "${EVENT_STATUS_LABELS[event.registrationStatus]}".`}
                </Alert>
              ) : !firebaseUser ? (
                <div className="mt-4 space-y-3">
                  <p className="text-sm text-ink-muted">
                    Silakan masuk ke akun Anda agar pendaftaran dan riwayat
                    kehadiran tercatat otomatis.
                  </p>
                  <Link
                    href={`/masuk?next=${encodeURIComponent(`/kegiatan/${event.eventId}`)}`}
                    className={buttonClasses({
                      variant: "primary",
                      className: "w-full",
                    })}
                  >
                    Masuk untuk Mendaftar
                  </Link>
                </div>
              ) : (
                <form onSubmit={handleRegister} className="mt-4 space-y-4">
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
                    className="w-full"
                    disabled={submitting}
                  >
                    {submitting ? (
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    ) : null}
                    Konfirmasi Pendaftaran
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
