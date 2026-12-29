"use client";

import * as React from "react";
import Link from "next/link";
import QRCode from "qrcode";
import { Download, ExternalLink, Loader2, Printer } from "lucide-react";
import { MEMBERSHIP_STATUS_LABELS } from "@/lib/auth/permissions";
import { getMembershipValidityInfo } from "@/lib/membership/validity";
import { formatDateID } from "@/lib/utils";
import type { MemberDoc } from "@/types/database";
import { SatupenaLogo } from "@/components/brand/SatupenaLogo";
import { Badge } from "@/components/ui/Badge";
import { Button, buttonClasses } from "@/components/ui/Button";

interface MemberCardProps {
  member: MemberDoc;
  showActions?: boolean;
}

async function fetchLogoDataUrl(): Promise<string | null> {
  try {
    const res = await fetch("/images/logo-satupena.jpg");
    if (!res.ok) return null;
    const blob = await res.blob();
    return await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(String(reader.result));
      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
}

export function MemberCard({ member, showActions = true }: MemberCardProps) {
  const [qrDataUrl, setQrDataUrl] = React.useState<string>("");
  const [downloading, setDownloading] = React.useState(false);

  const validity = getMembershipValidityInfo(member);
  const joinYear = new Date(member.joinedAt).getFullYear();

  const verificationPath = `/verifikasi/${encodeURIComponent(member.memberNumber)}`;
  const verificationUrl =
    typeof window !== "undefined"
      ? `${window.location.origin}${verificationPath}`
      : `${process.env.NEXT_PUBLIC_APP_URL ?? "https://satupenatmg.vercel.app"}${verificationPath}`;

  React.useEffect(() => {
    let active = true;
    QRCode.toDataURL(verificationUrl, {
      width: 240,
      margin: 1,
      color: { dark: "#082C62", light: "#FFFFFF" },
    })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {
        if (active) setQrDataUrl("");
      });
    return () => {
      active = false;
    };
  }, [verificationUrl]);

  const handleDownloadPdf = async () => {
    setDownloading(true);
    try {
      const [{ jsPDF }, logoDataUrl] = await Promise.all([
        import("jspdf"),
        fetchLogoDataUrl(),
      ]);
      // Format kartu standar CR80 (85.6mm x 54mm) landscape
      const pdf = new jsPDF({
        orientation: "landscape",
        unit: "mm",
        format: [85.6, 54],
      });

      // Latar Satupena Blue Edition
      pdf.setFillColor(7, 86, 168);
      pdf.rect(0, 0, 85.6, 54, "F");

      // Header band deep navy
      pdf.setFillColor(8, 44, 98);
      pdf.rect(0, 0, 85.6, 16, "F");

      // Aksen garis emas identitas logo tipis
      pdf.setFillColor(185, 151, 85);
      pdf.rect(0, 0, 85.6, 1.4, "F");
      pdf.rect(0, 52.6, 85.6, 1.4, "F");

      // Logo resmi di kotak putih pojok kiri atas
      const textStartX = logoDataUrl ? 18 : 6;
      if (logoDataUrl) {
        pdf.setFillColor(255, 255, 255);
        pdf.roundedRect(5.5, 3.6, 10, 10, 1.5, 1.5, "F");
        pdf.addImage(logoDataUrl, "JPEG", 6.2, 4.3, 8.6, 8.6);
      }

      // Header organisasi
      pdf.setTextColor(255, 255, 255);
      pdf.setFont("helvetica", "bold");
      pdf.setFontSize(8.8);
      pdf.text("SATUPENA TEMANGGUNG", textStartX, 8.2);
      pdf.setFont("helvetica", "normal");
      pdf.setFontSize(5);
      pdf.setTextColor(200, 217, 239);
      pdf.text("PERKUMPULAN PENULIS INDONESIA · KAB. TEMANGGUNG", textStartX, 11.4);

      // Informasi anggota
      pdf.setTextColor(255, 255, 255);
      pdf.setFont("helvetica", "bold");
      pdf.setFontSize(10.5);
      pdf.text(member.fullName.slice(0, 28), 6, 23);

      if (member.penName) {
        pdf.setFont("helvetica", "italic");
        pdf.setFontSize(6.5);
        pdf.setTextColor(191, 234, 255);
        pdf.text(`Nama pena: ${member.penName.slice(0, 28)}`, 6, 26.8);
      }

      pdf.setFont("courier", "bold");
      pdf.setFontSize(8.5);
      pdf.setTextColor(240, 223, 185);
      pdf.text(member.memberNumber, 6, 33.5);

      pdf.setFont("helvetica", "normal");
      pdf.setFontSize(6);
      pdf.setTextColor(219, 238, 255);
      pdf.text(
        `Bergabung: ${Number.isFinite(joinYear) ? joinYear : "-"}`,
        6,
        39.5
      );
      pdf.text(`Berlaku s.d.: ${formatDateID(member.expiresAt)}`, 6, 43);
      pdf.text(
        `Status: ${MEMBERSHIP_STATUS_LABELS[validity.effectiveStatus]}`,
        6,
        46.5
      );

      // QR Code verifikasi
      if (qrDataUrl) {
        pdf.setFillColor(255, 255, 255);
        pdf.roundedRect(61.5, 19.5, 18.5, 18.5, 1.5, 1.5, "F");
        pdf.addImage(qrDataUrl, "PNG", 62.5, 20.5, 16.5, 16.5);
        pdf.setFontSize(4.6);
        pdf.setTextColor(219, 238, 255);
        pdf.text("Pindai untuk verifikasi", 70.75, 41, { align: "center" });
      }

      pdf.save(`Kartu-Anggota-${member.memberNumber}.pdf`);
    } finally {
      setDownloading(false);
    }
  };

  const initials = member.fullName
    .split(" ")
    .slice(0, 2)
    .map((p) => p[0] ?? "")
    .join("")
    .toUpperCase();

  return (
    <div className="space-y-4">
      {/* Desain Kartu Digital / Cetak — Blue Edition */}
      <div className="mx-auto w-full max-w-md overflow-hidden rounded-2xl border border-[#0756a8]/30 bg-gradient-to-br from-[#087fc3] via-[#0756a8] to-[#082c62] text-white shadow-[0_12px_30px_rgba(7,86,168,0.2)] print:border-[#0756a8] print:shadow-none">
        <div className="h-1 bg-[#b99755]" />
        <div className="p-5 sm:p-6">
          <div className="flex items-start justify-between gap-3 border-b border-white/15 pb-4">
            <SatupenaLogo
              size={38}
              inverted
              subtitle="Perkumpulan Penulis Indonesia"
            />
            <Badge
              variant={
                validity.effectiveStatus === "ACTIVE"
                  ? "success"
                  : validity.effectiveStatus === "EXPIRED"
                    ? "danger"
                    : "warning"
              }
            >
              {MEMBERSHIP_STATUS_LABELS[validity.effectiveStatus]}
            </Badge>
          </div>

          <div className="mt-5 flex items-center justify-between gap-4">
            <div className="flex min-w-0 items-center gap-3.5">
              {member.profilePhoto ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={member.profilePhoto}
                  alt={member.fullName}
                  className="h-16 w-16 shrink-0 rounded-xl border-2 border-white/80 object-cover"
                />
              ) : (
                <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-xl border-2 border-white/40 bg-white/12 text-xl font-extrabold text-white">
                  {initials || "ST"}
                </span>
              )}

              <div className="min-w-0">
                <p className="truncate text-lg font-extrabold leading-tight text-white">
                  {member.fullName}
                </p>
                {member.penName ? (
                  <p className="truncate text-xs italic text-[#bfeaff]">
                    {member.penName}
                  </p>
                ) : null}
                <p className="mt-1.5 font-mono text-sm font-bold tracking-wide text-[#f0dfb9]">
                  {member.memberNumber}
                </p>
              </div>
            </div>

            {qrDataUrl ? (
              <div className="shrink-0 rounded-xl bg-white p-1.5 shadow-xs">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={qrDataUrl}
                  alt={`QR verifikasi ${member.memberNumber}`}
                  className="h-16 w-16 sm:h-[72px] sm:w-[72px]"
                />
              </div>
            ) : null}
          </div>

          <dl className="mt-5 grid grid-cols-2 gap-3 border-t border-white/15 pt-4 text-xs">
            <div>
              <dt className="text-[#c8d9ef]">Tahun Bergabung</dt>
              <dd className="mt-0.5 font-bold text-white">
                {Number.isFinite(joinYear) ? joinYear : "-"}
              </dd>
            </div>
            <div className="text-right">
              <dt className="text-[#c8d9ef]">Berlaku Hingga</dt>
              <dd className="mt-0.5 font-bold text-white">
                {formatDateID(member.expiresAt)}
              </dd>
            </div>
          </dl>
        </div>
        <div className="h-1 bg-[#b99755]" />
      </div>

      {showActions ? (
        <div className="mx-auto flex max-w-md flex-wrap justify-center gap-2.5 print:hidden">
          <Button
            onClick={handleDownloadPdf}
            disabled={downloading}
            variant="primary"
            size="sm"
          >
            {downloading ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <Download className="h-4 w-4" aria-hidden="true" />
            )}
            Unduh PDF
          </Button>
          <Button
            onClick={() => window.print()}
            variant="outline"
            size="sm"
          >
            <Printer className="h-4 w-4" aria-hidden="true" />
            Cetak Fisik
          </Button>
          <Link
            href={verificationPath}
            className={buttonClasses({ variant: "secondary", size: "sm" })}
          >
            <ExternalLink className="h-4 w-4" aria-hidden="true" />
            Verifikasi QR
          </Link>
        </div>
      ) : null}
    </div>
  );
}
