"use client";

import * as React from "react";
import Link from "next/link";
import {
  CheckCircle2,
  Download,
  ExternalLink,
  FileImage,
  Loader2,
  ShieldCheck,
} from "lucide-react";
import { MEMBERSHIP_STATUS_LABELS } from "@/lib/auth/permissions";
import {
  SATUPENA_HD_LOGO_PATH,
  SATUPENA_WHITE_LOGO_PATH,
  downloadMemberCardPdfHD,
  downloadMemberCardSidePngHD,
  generateMemberQrDataUrl,
} from "@/lib/membership/cardRenderer";
import type { DownloadProgressInfo, SavedFileResult } from "@/lib/native/fileDownload";
import { getMembershipValidityInfo } from "@/lib/membership/validity";
import { cn, formatDateID } from "@/lib/utils";
import type { MemberDoc } from "@/types/database";
import { Button, buttonClasses } from "@/components/ui/Button";

export type MemberCardMode = "member-digital" | "admin-preview" | "super-admin-print";

interface MemberCardProps {
  member: MemberDoc;
  mode?: MemberCardMode;
  logoUrl?: string | null;
}

function getInitials(fullName: string): string {
  return (
    fullName
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((p) => p[0] ?? "")
      .join("")
      .toUpperCase() || "ST"
  );
}

/** Sisi Depan Kartu Anggota — komposisi biru royal + aksen emas identitas */
function CardFrontFace({
  logoSrc,
  protectedView,
}: {
  logoSrc: string;
  protectedView: boolean;
}) {
  return (
    <div
      style={{ containerType: "inline-size" }}
      onContextMenu={protectedView ? (e) => e.preventDefault() : undefined}
      className={cn(
        "relative w-full aspect-[8560/5398] overflow-hidden rounded-[3.2cqw] border border-[#0b3e82]/35 bg-gradient-to-br from-[#0c58b3] via-[#083c85] to-[#062454] text-white shadow-[0_12px_28px_rgba(6,36,84,0.28)]",
        protectedView && "select-none"
      )}
    >
      {/* Sorotan radial lembut kiri atas */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "radial-gradient(circle at 18% 22%, rgba(25,169,214,0.28), rgba(25,169,214,0) 56%)",
        }}
      />

      {/* Aksen lengkung geometris tipis kanan */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-[8%] -top-[6%] h-[88%] w-[55%] rounded-full border-[0.3cqw] border-white/12"
      />

      {/* Logo resmi Satupena PUTIH & JELAS di sisi kanan */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={SATUPENA_WHITE_LOGO_PATH}
        alt=""
        aria-hidden="true"
        draggable={false}
        className="pointer-events-none absolute right-[5%] top-[16%] h-[54%] w-[34%] object-contain opacity-100"
      />

      {/* Garis aksen emas tipis kiri atas */}
      <div
        aria-hidden="true"
        className="absolute left-0 top-0 h-[2%] w-[28%] bg-[#d4ad52]"
      />

      {/* Header emblem logo resmi HD */}
      <div className="relative z-10 flex items-center gap-[1.8cqw] px-[5.5cqw] pt-[7.8cqw]">
        <div className="flex h-[7.3cqw] w-[7.3cqw] shrink-0 items-center justify-center rounded-[1.4cqw] border-[0.3cqw] border-white/95 bg-white p-[0.6cqw] shadow-sm">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={logoSrc}
            alt="Logo Resmi Satupena Temanggung"
            draggable={false}
            className="h-full w-full object-contain"
          />
        </div>
        <div className="text-[1.48cqw] font-bold leading-[1.3] tracking-[0.06em] text-[#e8f2fb] uppercase">
          <p>Perkumpulan</p>
          <p>Penulis Indonesia</p>
        </div>
      </div>

      {/* Tengah-kiri: KARTU ANGGOTA / SATUPENA / Kabupaten Temanggung */}
      <div className="relative z-10 px-[5.5cqw] pt-[7.6cqw]">
        <p className="text-[2.1cqw] font-extrabold tracking-[0.26em] text-[#f0dfb9] uppercase">
          Kartu Anggota
        </p>
        <p className="mt-[0.7cqw] text-[8.3cqw] font-extrabold leading-[0.95] tracking-[-0.02em] text-white">
          SATUPENA
        </p>
        <div className="mt-[1.9cqw] h-[0.55cqw] w-[11.8cqw] bg-[#d4ad52]" />
        <p className="mt-[1.8cqw] text-[3.05cqw] font-semibold tracking-[0.01em] text-[#eaf4ff]">
          Kabupaten Temanggung
        </p>
      </div>

      {/* Strip footer gelap + pita aksen emas kanan bawah */}
      <div className="absolute inset-x-0 bottom-0 z-10 flex h-[9.9%] items-center justify-between bg-[#041838]/62">
        <p className="px-[5.5cqw] text-[1.68cqw] font-semibold text-[#dbeeff]/95">
          Tenda Besar Penulis Indonesia
        </p>
        <div className="flex h-full w-[22.7%] items-center justify-center bg-[#d4ad52] text-[1.68cqw] font-extrabold tracking-[0.05em] text-[#062454] uppercase">
          Anggota Resmi
        </div>
      </div>
    </div>
  );
}

/** Sisi Data Diri / Belakang Kartu Anggota — pita lengkung biru & QR kecil 1x1 */
function CardDataFace({
  member,
  logoSrc,
  qrDataUrl,
  protectedView,
}: {
  member: MemberDoc;
  logoSrc: string;
  qrDataUrl: string;
  protectedView: boolean;
}) {
  const validity = getMembershipValidityInfo(member);

  const rows: Array<{ label: string; value: string; mono?: boolean; status?: boolean }> = [
    { label: "NO. ANGGOTA", value: member.memberNumber, mono: true },
    ...(member.penName ? [{ label: "NAMA PENA", value: member.penName }] : []),
    {
      label: "BIDANG",
      value: member.writingFields.slice(0, 2).join(", ") || "Penulis",
    },
    { label: "BERGABUNG", value: formatDateID(member.joinedAt) },
    { label: "BERLAKU S.D.", value: formatDateID(member.expiresAt) },
    {
      label: "STATUS",
      value: MEMBERSHIP_STATUS_LABELS[validity.effectiveStatus],
      status: true,
    },
  ];

  return (
    <div
      style={{ containerType: "inline-size" }}
      onContextMenu={protectedView ? (e) => e.preventDefault() : undefined}
      className={cn(
        "relative w-full aspect-[8560/5398] overflow-hidden rounded-[3.2cqw] border border-[#cbdceb] bg-white text-[#14263b] shadow-[0_12px_28px_rgba(7,86,168,0.16)]",
        protectedView && "select-none"
      )}
    >
      {/* Lapisan kurva SVG agar proporsional di semua ukuran layar */}
      <svg
        viewBox="0 0 2022 1275"
        preserveAspectRatio="none"
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 h-full w-full"
      >
        <defs>
          <linearGradient id="st-header-blue" x1="0" y1="0" x2="1" y2="0.4">
            <stop offset="0%" stopColor="#087FC3" />
            <stop offset="55%" stopColor="#0756A8" />
            <stop offset="100%" stopColor="#082C62" />
          </linearGradient>
          <linearGradient id="st-silver" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#9CB8D4" />
            <stop offset="50%" stopColor="#E1ECF7" />
            <stop offset="100%" stopColor="#8AA8C7" />
          </linearGradient>
          <linearGradient id="st-decor" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#E8F1FA" />
            <stop offset="100%" stopColor="#C5D7EA" />
          </linearGradient>
          <linearGradient id="st-tab" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#0B69C2" />
            <stop offset="100%" stopColor="#082C62" />
          </linearGradient>
          <linearGradient id="st-bot" x1="0" y1="0" x2="1" y2="0.2">
            <stop offset="0%" stopColor="#087FC3" />
            <stop offset="100%" stopColor="#082C62" />
          </linearGradient>
        </defs>

        {/* Dekorasi lengkung kanan bawah */}
        <path
          d="M1060 1275 C1320 1110, 1620 1085, 2022 880 L2022 1275 Z"
          fill="url(#st-decor)"
        />

        {/* Pita silver header */}
        <path
          d="M0 0 L2022 0 L2022 250 C1680 335, 1180 345, 760 320 C420 300, 180 315, 0 320 Z"
          fill="url(#st-silver)"
        />
        {/* Header biru melengkung */}
        <path
          d="M0 0 L2022 0 L2022 224 C1660 298, 1160 308, 740 286 C410 268, 175 284, 0 288 Z"
          fill="url(#st-header-blue)"
        />
        {/* Garis emas tipis tepi atas */}
        <rect x="0" y="0" width="2022" height="14" fill="#B99755" />

        {/* Kapsul kanan atas (tab "Kartu Anggota") */}
        <path
          d="M1485 0 L2022 0 L2022 240 C1820 240, 1525 225, 1438 118 C1396 68, 1425 16, 1485 0 Z"
          fill="#E1ECF7"
        />
        <path
          d="M1505 0 L2022 0 L2022 218 C1830 218, 1546 206, 1466 108 C1432 66, 1452 18, 1505 0 Z"
          fill="url(#st-tab)"
        />

        {/* Pita bawah kiri + trim silver */}
        <path
          d="M0 1020 C380 1020, 740 1038, 1080 1148 L1080 1172 L0 1172 Z"
          fill="#C5D7EA"
        />
        <path
          d="M0 1044 C360 1044, 710 1062, 1032 1168 L0 1168 Z"
          fill="url(#st-bot)"
        />
      </svg>

      {/* Watermark logo resmi di tengah */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={logoSrc}
        alt=""
        aria-hidden="true"
        draggable={false}
        className="pointer-events-none absolute left-[34.6%] top-[25%] h-[53.3%] w-[33.6%] object-contain opacity-[0.085]"
      />

      {/* Konten Header */}
      <div className="absolute left-[3.65%] top-[3.6%] z-10 flex items-center gap-[1.8cqw]">
        <div className="flex h-[9.1cqw] w-[9.1cqw] shrink-0 items-center justify-center rounded-[1.5cqw] border-[0.3cqw] border-white/90 bg-white p-[0.6cqw] shadow-xs">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={logoSrc}
            alt="Logo Resmi Satupena Temanggung"
            draggable={false}
            className="h-full w-full object-contain"
          />
        </div>
        <div className="leading-[1.06] text-white">
          <p className="text-[3.55cqw] font-extrabold tracking-[0.01em]">
            SATUPENA
          </p>
          <p className="text-[2.48cqw] font-bold tracking-[0.04em] text-[#dbeeff]">
            TEMANGGUNG
          </p>
        </div>
      </div>

      {/* Label kapsul kanan atas */}
      <p className="absolute right-[2.8%] top-[5.8%] z-10 w-[23%] text-center text-[2.65cqw] font-extrabold text-white">
        Kartu Anggota
      </p>

      {/* Nama lengkap kapital tebal sejajar kolom data */}
      <p className="absolute left-[25.5%] right-[4%] top-[28.6%] z-10 truncate text-left text-[3.05cqw] font-extrabold tracking-[0.01em] text-[#082c62]">
        {member.fullName.toUpperCase()}
      </p>

      {/* Bingkai foto potret 3:4 kiri */}
      <div className="absolute left-[4.1%] top-[33.6%] z-10 h-[38.8%] w-[18.3%] rounded-[1.35cqw] bg-gradient-to-br from-[#087fc3] to-[#082c62] p-[0.8cqw]">
        <div className="flex h-full w-full items-center justify-center overflow-hidden rounded-[0.8cqw] bg-[#e8f2fb]">
          {member.profilePhoto ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={member.profilePhoto}
              alt={member.fullName}
              draggable={false}
              className="h-full w-full object-cover"
            />
          ) : (
            <span className="text-[5.2cqw] font-extrabold text-[#0756a8]">
              {getInitials(member.fullName)}
            </span>
          )}
        </div>
      </div>

      {/* Daftar data diri sejajar titik dua — ruang lebar agar NO. ANGGOTA 1 baris utuh */}
      <dl
        className={cn(
          "absolute left-[25.5%] right-[4%] top-[38%] z-10",
          rows.length >= 6 ? "space-y-[1.1cqw]" : "space-y-[1.6cqw]"
        )}
      >
        {rows.map((row) => (
          <div
            key={row.label}
            className="grid grid-cols-[15.2cqw_1.6cqw_1fr] items-baseline text-[1.78cqw] leading-[1.2]"
          >
            <dt className="whitespace-nowrap font-bold text-[#3e566e]">{row.label}</dt>
            <span aria-hidden="true" className="font-bold text-[#082c62]">
              :
            </span>
            <dd
              className={cn(
                row.mono
                  ? "whitespace-nowrap font-mono text-[1.82cqw] font-bold text-[#0756a8]"
                  : row.status
                    ? validity.effectiveStatus === "ACTIVE"
                      ? "truncate font-extrabold text-[#0f766e]"
                      : "truncate font-extrabold text-[#b45309]"
                    : "truncate font-semibold text-[#14263b]"
              )}
            >
              {row.value}
            </dd>
          </div>
        ))}
      </dl>

      {/* Pita bawah kiri: *Kartu ini berlaku selama 5 tahun */}
      <p className="absolute bottom-[8.7%] left-[3.65%] z-10 text-[1.72cqw] font-semibold italic text-white">
        *Kartu ini berlaku selama 5 tahun
      </p>

      {/* Slogan tepat di bawahnya */}
      <p className="absolute bottom-[1.7%] left-[3.65%] z-10 text-[1.88cqw] font-extrabold text-[#082c62]">
        Tenda Besar Penulis Indonesia
      </p>

      {/* QR Code kecil 1x1 di pojok kanan bawah */}
      {qrDataUrl ? (
        <div className="absolute bottom-[4.3%] right-[3%] z-10 flex h-[19.8%] w-[12.5%] items-center justify-center rounded-[1.1cqw] border-[0.3cqw] border-[#cbdceb] bg-white p-[0.7cqw]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={qrDataUrl}
            alt={`QR verifikasi ${member.memberNumber}`}
            draggable={false}
            className="h-full w-full object-contain"
          />
        </div>
      ) : null}
    </div>
  );
}

export function MemberCard({
  member,
  mode = "member-digital",
  logoUrl,
}: MemberCardProps) {
  const [qrDataUrl, setQrDataUrl] = React.useState("");
  const [sideView, setSideView] = React.useState<"both" | "front" | "back">("both");
  const [busyAction, setBusyAction] = React.useState<"pdf" | "front" | "back" | null>(
    null
  );
  const [downloadProgress, setDownloadProgress] =
    React.useState<DownloadProgressInfo | null>(null);
  const [savedNotice, setSavedNotice] = React.useState<SavedFileResult | null>(null);
  const [exportError, setExportError] = React.useState<string | null>(null);

  const logoSrc = logoUrl?.trim() || SATUPENA_HD_LOGO_PATH;
  const isMemberOnly = mode === "member-digital";
  const isSuperAdminPrint = mode === "super-admin-print";
  const verificationPath = `/verifikasi/${encodeURIComponent(member.memberNumber)}`;

  React.useEffect(() => {
    let active = true;
    generateMemberQrDataUrl(member.memberNumber, 512)
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {
        if (active) setQrDataUrl("");
      });
    return () => {
      active = false;
    };
  }, [member.memberNumber]);

  const handleDownloadPdf = async () => {
    setExportError(null);
    setSavedNotice(null);
    setBusyAction("pdf");
    setDownloadProgress({ percent: 5, message: "Memulai pembuatan PDF HD..." });
    try {
      const result = await downloadMemberCardPdfHD(member, {
        logoUrl,
        onProgress: setDownloadProgress,
      });
      setSavedNotice(result);
    } catch (err) {
      setExportError(
        err instanceof Error ? err.message : "Gagal membuat file PDF kartu anggota HD."
      );
      setDownloadProgress(null);
    } finally {
      setBusyAction(null);
    }
  };

  const handleDownloadSide = async (side: "front" | "back") => {
    setExportError(null);
    setSavedNotice(null);
    setBusyAction(side);
    setDownloadProgress({ percent: 5, message: "Memulai pembuatan gambar PNG HD..." });
    try {
      const result = await downloadMemberCardSidePngHD(member, side, {
        logoUrl,
        onProgress: setDownloadProgress,
      });
      setSavedNotice(result);
    } catch (err) {
      setExportError(
        err instanceof Error ? err.message : "Gagal membuat gambar PNG kartu anggota HD."
      );
      setDownloadProgress(null);
    } finally {
      setBusyAction(null);
    }
  };

  if (isMemberOnly) {
    return (
      <div className="mx-auto w-full max-w-md space-y-3.5">
        <CardDataFace
          member={member}
          logoSrc={logoSrc}
          qrDataUrl={qrDataUrl}
          protectedView
        />

        <div className="rounded-xl border border-[#cbdceb] bg-[#f4f8fd] px-3.5 py-2.5 text-center text-[12px] leading-relaxed text-ink-muted">
          <p className="flex items-center justify-center gap-1.5 font-semibold text-[#082c62]">
            <ShieldCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            Kartu Anggota Digital Resmi (Tampilan Aplikasi)
          </p>
          <p className="mt-1">
            Kartu ini hanya ditampilkan di aplikasi dan tidak untuk diunduh mandiri.
            Permintaan cetak fisik kartu anggota dilayani oleh Super Admin.
          </p>
          <div className="mt-2.5 flex justify-center">
            <Link
              href={verificationPath}
              className={buttonClasses({ variant: "outline", size: "sm" })}
            >
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              Buka Halaman Verifikasi QR
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-2xl space-y-4">
      {/* Info ukuran standar kartu anggota & toggle bolak-balik */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-[#cbdceb] bg-[#e8f2fb] px-3 py-1 text-[11px] font-bold text-[#082c62]">
          Kartu Anggota · 85,6 × 53,98 mm · 600 DPI
        </span>
        <div className="inline-flex rounded-xl border border-border bg-white p-0.5 text-xs font-bold">
          {(
            [
              { id: "both", label: "Keduanya" },
              { id: "front", label: "Depan" },
              { id: "back", label: "Data Diri" },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setSideView(item.id)}
              className={cn(
                "min-h-[32px] rounded-lg px-2.5 transition-colors cursor-pointer",
                sideView === item.id
                  ? "bg-[#092f68] text-white"
                  : "text-ink-muted hover:text-[#092f68]"
              )}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {/* Pratinjau bolak-balik */}
      <div
        className={cn(
          "grid gap-4",
          sideView === "both" ? "md:grid-cols-2" : "mx-auto max-w-md"
        )}
      >
        {sideView === "both" || sideView === "front" ? (
          <div className="space-y-1.5">
            <p className="text-[11px] font-extrabold tracking-wide text-ink-muted uppercase">
              Sisi Depan
            </p>
            <CardFrontFace logoSrc={logoSrc} protectedView={!isSuperAdminPrint} />
          </div>
        ) : null}

        {sideView === "both" || sideView === "back" ? (
          <div className="space-y-1.5">
            <p className="text-[11px] font-extrabold tracking-wide text-ink-muted uppercase">
              Sisi Belakang (Data Diri &amp; QR)
            </p>
            <CardDataFace
              member={member}
              logoSrc={logoSrc}
              qrDataUrl={qrDataUrl}
              protectedView={!isSuperAdminPrint}
            />
          </div>
        ) : null}
      </div>

      {/* Progres unduhan langsung */}
      {busyAction && downloadProgress ? (
        <div className="space-y-1.5 rounded-xl border border-[#b7d3ec] bg-[#eef5fc] px-3.5 py-2.5">
          <div className="flex items-center justify-between gap-2 text-xs font-bold text-[#082c62]">
            <span className="truncate">{downloadProgress.message}</span>
            <span className="shrink-0 tabular-nums">{downloadProgress.percent}%</span>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-[#d6eafa]">
            <div
              className="h-full rounded-full bg-[#0756a8] transition-all duration-200"
              style={{ width: `${downloadProgress.percent}%` }}
            />
          </div>
        </div>
      ) : null}

      {/* Notifikasi dalam aplikasi setelah tersimpan */}
      {!busyAction && savedNotice ? (
        <div className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs text-emerald-900">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
          <div className="min-w-0">
            <p className="font-bold">Berkas berhasil disimpan</p>
            <p className="mt-0.5 break-all text-[11.5px] text-emerald-800">
              Lokasi: <strong>{savedNotice.locationLabel}</strong>
            </p>
          </div>
        </div>
      ) : null}

      {exportError ? (
        <p className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
          {exportError}
        </p>
      ) : null}

      {isSuperAdminPrint ? (
        <div className="flex flex-wrap justify-center gap-2 pt-1">
          <Button
            size="sm"
            variant="primary"
            disabled={busyAction !== null}
            onClick={() => void handleDownloadPdf()}
            className="min-h-[42px] bg-[#092f68] hover:bg-[#072452]"
          >
            {busyAction === "pdf" ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <Download className="h-4 w-4" aria-hidden="true" />
            )}
            Unduh PDF Bolak-Balik (HD)
          </Button>
          <Button
            size="sm"
            variant="outline"
            disabled={busyAction !== null}
            onClick={() => void handleDownloadSide("front")}
            className="min-h-[42px]"
          >
            {busyAction === "front" ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <FileImage className="h-4 w-4" aria-hidden="true" />
            )}
            PNG Depan (HD)
          </Button>
          <Button
            size="sm"
            variant="outline"
            disabled={busyAction !== null}
            onClick={() => void handleDownloadSide("back")}
            className="min-h-[42px]"
          >
            {busyAction === "back" ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <FileImage className="h-4 w-4" aria-hidden="true" />
            )}
            PNG Belakang (HD)
          </Button>
        </div>
      ) : (
        <p className="rounded-xl border border-border bg-[#f4f8fd] px-3.5 py-2 text-center text-[12px] text-ink-muted">
          Unduh file cetak kartu anggota bolak-balik (600 DPI) khusus{" "}
          <strong className="text-[#092f68]">Super Admin</strong>.
        </p>
      )}
    </div>
  );
}
