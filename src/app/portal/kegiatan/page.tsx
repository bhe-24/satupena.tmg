"use client";

import * as React from "react";
import Link from "next/link";
import {
  CalendarDays,
  Download,
  ExternalLink,
  QrCode,
  ScrollText,
  XCircle,
} from "lucide-react";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import { PortalNav } from "@/components/portal/PortalNav";
import { useAuth } from "@/context/AuthContext";
import { getEvents, getUserEventRegistrations } from "@/lib/firebase/queries";
import {
  cancelEventRegistration,
  downloadCertificatePdf,
  getUserCertificates,
} from "@/lib/phase2/service";
import {
  ATTENDANCE_STATUS_LABELS,
  type CertificateDoc,
  type EventDoc,
  type EventRegistrationDoc,
} from "@/types/database";
import { formatDateID } from "@/lib/utils";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { Button, buttonClasses } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { LoadingState } from "@/components/ui/LoadingState";

function PortalKegiatanContent() {
  const { firebaseUser } = useAuth();
  const [items, setItems] = React.useState<EventRegistrationDoc[]>([]);
  const [eventsMap, setEventsMap] = React.useState<Record<string, EventDoc>>({});
  const [certificates, setCertificates] = React.useState<CertificateDoc[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [activeQrId, setActiveQrId] = React.useState<string | null>(null);
  const [qrDataUrl, setQrDataUrl] = React.useState<string | null>(null);
  const [feedback, setFeedback] = React.useState<string | null>(null);
  const [downloadingCertId, setDownloadingCertId] = React.useState<string | null>(
    null
  );
  const [certProgress, setCertProgress] = React.useState<{
    percent: number;
    message: string;
  } | null>(null);

  const loadData = React.useCallback(async () => {
    if (!firebaseUser) return;
    setLoading(true);
    try {
      const [regs, events, certs] = await Promise.all([
        getUserEventRegistrations(firebaseUser.uid),
        getEvents().catch(() => []),
        getUserCertificates(firebaseUser.uid).catch(() => []),
      ]);
      const map: Record<string, EventDoc> = {};
      events.forEach((ev) => {
        map[ev.eventId] = ev;
      });
      setEventsMap(map);
      setItems(regs);
      setCertificates(certs);
    } finally {
      setLoading(false);
    }
  }, [firebaseUser]);

  React.useEffect(() => {
    if (!firebaseUser) return;
    let active = true;
    Promise.all([
      getUserEventRegistrations(firebaseUser.uid),
      getEvents().catch(() => []),
      getUserCertificates(firebaseUser.uid).catch(() => []),
    ])
      .then(([regs, events, certs]) => {
        if (!active) return;
        const map: Record<string, EventDoc> = {};
        events.forEach((ev) => {
          map[ev.eventId] = ev;
        });
        setEventsMap(map);
        setItems(regs);
        setCertificates(certs);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [firebaseUser]);

  const toggleQr = async (reg: EventRegistrationDoc) => {
    if (activeQrId === reg.registrationId) {
      setActiveQrId(null);
      setQrDataUrl(null);
      return;
    }
    const token = reg.checkInToken;
    if (!token) return;
    const QRCode = await import("qrcode");
    const url = await QRCode.toDataURL(token, {
      width: 240,
      margin: 1,
      color: { dark: "#082C62", light: "#FFFFFF" },
    });
    setActiveQrId(reg.registrationId);
    setQrDataUrl(url);
  };

  const handleCancel = async (reg: EventRegistrationDoc) => {
    if (!firebaseUser) return;
    if (!window.confirm("Batalkan pendaftaran kegiatan ini?")) return;
    try {
      await cancelEventRegistration(reg, firebaseUser.uid);
      setFeedback("Pendaftaran kegiatan berhasil dibatalkan.");
      await loadData();
    } catch (err) {
      setFeedback(
        err instanceof Error ? err.message : "Gagal membatalkan pendaftaran."
      );
    }
  };

  const handleDownloadCert = async (cert: CertificateDoc) => {
    setDownloadingCertId(cert.certificateId);
    setFeedback(null);
    setCertProgress({ percent: 5, message: "Menyiapkan sertifikat Batik Sogan..." });
    try {
      const res = await downloadCertificatePdf(cert, setCertProgress);
      setFeedback(`Sertifikat berhasil disimpan di: ${res.locationLabel}`);
    } catch (err) {
      setFeedback(
        err instanceof Error ? err.message : "Gagal mengunduh sertifikat PDF."
      );
    } finally {
      setDownloadingCertId(null);
      setCertProgress(null);
    }
  };

  return (
    <div className="mx-auto max-w-5xl space-y-4 px-3.5 py-4 pb-10 sm:space-y-5 sm:px-6 sm:py-8">
      <div className="hidden lg:block">
        <p className="text-[11px] font-extrabold tracking-[0.12em] text-navy-800 uppercase">
          Portal Anggota
        </p>
        <h1 className="mt-1 text-3xl font-extrabold text-ink">
          Kegiatan &amp; Sertifikat Digital
        </h1>
      </div>

      <PortalNav />

      {downloadingCertId && certProgress ? (
        <div className="space-y-1.5 rounded-xl border border-[#b7d3ec] bg-[#eef5fc] px-3.5 py-2.5">
          <div className="flex items-center justify-between gap-2 text-xs font-bold text-[#082c62]">
            <span className="truncate">{certProgress.message}</span>
            <span className="shrink-0 tabular-nums">{certProgress.percent}%</span>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-[#d6eafa]">
            <div
              className="h-full rounded-full bg-[#0756a8] transition-all duration-200"
              style={{ width: `${certProgress.percent}%` }}
            />
          </div>
        </div>
      ) : null}

      {feedback ? <Alert variant="info">{feedback}</Alert> : null}

      {/* Bagian Sertifikat Digital Saya */}
      <section className="space-y-3">
        <h2 className="flex items-center gap-2 text-[15px] font-extrabold text-ink sm:text-lg">
          <ScrollText className="h-5 w-5 text-[#0756a8]" aria-hidden="true" />
          Sertifikat Digital Saya ({certificates.length})
        </h2>
        {loading ? (
          <LoadingState label="Memuat sertifikat..." />
        ) : certificates.length === 0 ? (
          <EmptyState
            icon={ScrollText}
            title="Belum ada sertifikat terbit"
            description="Sertifikat digital diterbitkan panitia setelah kehadiran Anda diverifikasi berstatus Hadir pada kegiatan."
          />
        ) : (
          <div className="grid gap-3 md:grid-cols-2">
            {certificates.map((cert) => (
              <Card key={cert.certificateId}>
                <CardContent className="space-y-2.5 p-4">
                  <div className="flex items-center justify-between gap-2">
                    <Badge variant={cert.status === "VALID" ? "success" : "danger"}>
                      {cert.status === "VALID" ? "Sah & Aktif" : "Dibatalkan"}
                    </Badge>
                    <span className="font-mono text-xs text-ink-muted">
                      {cert.certificateCode}
                    </span>
                  </div>
                  <h3 className="text-[15px] font-bold text-ink">
                    {cert.eventTitle}
                  </h3>
                  <p className="text-xs text-ink-muted">
                    Peran: <strong>{cert.roleLabel}</strong> · Diterbitkan{" "}
                    {formatDateID(cert.issuedAt)}
                  </p>
                  <div className="flex flex-wrap gap-2 pt-1">
                    {cert.status === "VALID" ? (
                      <Button
                        size="sm"
                        disabled={downloadingCertId === cert.certificateId}
                        onClick={() => void handleDownloadCert(cert)}
                        className="min-h-[40px]"
                      >
                        <Download className="h-4 w-4" aria-hidden="true" />
                        {downloadingCertId === cert.certificateId
                          ? "Menyimpan..."
                          : "Unduh PDF"}
                      </Button>
                    ) : null}
                    <Link
                      href={`/verifikasi/sertifikat/${encodeURIComponent(cert.certificateCode)}`}
                      className={buttonClasses({
                        variant: "outline",
                        size: "sm",
                        className: "min-h-[40px]",
                      })}
                    >
                      <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                      Verifikasi
                    </Link>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </section>

      {/* Bagian Riwayat Kegiatan & Tiket QR */}
      <section className="space-y-3">
        <h2 className="flex items-center gap-2 text-lg font-extrabold text-ink">
          <CalendarDays className="h-5 w-5 text-[#0756a8]" aria-hidden="true" />
          Riwayat Pendaftaran Kegiatan ({items.length})
        </h2>
        {loading ? (
          <LoadingState label="Memuat riwayat kegiatan..." />
        ) : items.length === 0 ? (
          <EmptyState
            icon={CalendarDays}
            title="Belum ada pendaftaran kegiatan"
            description="Kegiatan yang Anda daftarkan melalui halaman Agenda akan tampil lengkap dengan tiket QR di sini."
            action={
              <Link
                href="/kegiatan"
                className={buttonClasses({ variant: "primary", size: "sm" })}
              >
                Jelajahi Agenda
              </Link>
            }
          />
        ) : (
          <div className="space-y-3">
            {items.map((reg) => {
              const ev = eventsMap[reg.eventId];
              const canSelfCancel =
                reg.status === "REGISTERED" &&
                reg.attendance === "UNKNOWN" &&
                (ev?.allowSelfCancel ?? true);
              const isQrOpen = activeQrId === reg.registrationId;

              return (
                <Card key={reg.registrationId}>
                  <CardContent className="space-y-3 p-4">
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                      <div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <Badge
                            variant={
                              reg.status === "CANCELLED"
                                ? "danger"
                                : reg.status === "WAITLIST"
                                  ? "warning"
                                  : "success"
                            }
                          >
                            {reg.status === "REGISTERED"
                              ? "Terdaftar"
                              : reg.status === "WAITLIST"
                                ? "Daftar Tunggu"
                                : "Dibatalkan"}
                          </Badge>
                          <Badge variant="navy">
                            {ATTENDANCE_STATUS_LABELS[reg.attendance] ?? reg.attendance}
                          </Badge>
                        </div>
                        <h3 className="mt-2 text-[15px] font-bold text-ink">
                          {reg.eventTitle || ev?.title || "Kegiatan Satupena"}
                        </h3>
                        <p className="text-xs text-ink-muted">
                          {reg.eventDate || ev?.date
                            ? `Jadwal: ${formatDateID(reg.eventDate || ev?.date || "")}`
                            : `Didaftarkan: ${formatDateID(reg.createdAt)}`}
                        </p>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {reg.checkInToken && reg.status === "REGISTERED" ? (
                          <Button
                            size="sm"
                            variant={isQrOpen ? "primary" : "outline"}
                            onClick={() => void toggleQr(reg)}
                            className="min-h-[40px]"
                          >
                            <QrCode className="h-4 w-4" aria-hidden="true" />
                            {isQrOpen ? "Tutup QR" : "Tiket QR"}
                          </Button>
                        ) : null}
                        <Link
                          href={`/kegiatan/${reg.eventId}`}
                          className={buttonClasses({
                            variant: "outline",
                            size: "sm",
                            className: "min-h-[40px]",
                          })}
                        >
                          Detail
                        </Link>
                        {canSelfCancel ? (
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => void handleCancel(reg)}
                            className="min-h-[40px] text-rose-700 hover:bg-rose-50"
                          >
                            <XCircle className="h-4 w-4" aria-hidden="true" />
                            Batalkan
                          </Button>
                        ) : null}
                      </div>
                    </div>

                    {isQrOpen && qrDataUrl ? (
                      <div className="rounded-xl border border-[#b7d3ec] bg-[#f5f8fc] p-4 text-center">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={qrDataUrl}
                          alt="Kode QR Presensi"
                          className="mx-auto h-40 w-40 rounded-lg border border-border bg-white p-2"
                        />
                        <p className="mt-2 font-mono text-xs font-bold text-ink">
                          {reg.checkInToken}
                        </p>
                        <p className="mt-0.5 text-xs text-ink-muted">
                          Tunjukkan ke panitia saat presensi lokasi kegiatan.
                        </p>
                      </div>
                    ) : null}
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}

export default function PortalKegiatanPage() {
  return (
    <ProtectedRoute>
      <PortalKegiatanContent />
    </ProtectedRoute>
  );
}
