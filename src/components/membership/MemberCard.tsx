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

export function MemberCard({ member, showActions = true }: MemberCardProps) {
  const [qrDataUrl, setQrDataUrl] = React.useState<string>("");
  const [downloading, setDownloading] = React.useState(false);

  const validity = getMembershipValidityInfo(member);
  const joinYear = new Date(member.joinedAt).getFullYear();

  const verificationPath = `/verifikasi/${encodeURIComponent(member.memberNumber)}`;
  const verificationUrl =
    typeof window !== "undefined"
      ? `${window.location.origin}${verificationPath}`
      : `${process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000"}${verificationPath}`;

  React.useEffect(() => {
    let active = true;
    QRCode.toDataURL(verificationUrl, {
      width: 240,
      margin: 1,
      color: { dark: "#0F2440", light: "#FFFFFF" },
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
      const { jsPDF } = await import("jspdf");
      // Format kartu standar CR80 (85.6mm x 54mm) landscape
      const pdf = new jsPDF({
        orientation: "landscape",
        unit: "mm",
        format: [85.6, 54],
      });

      // Latar navy
      pdf.setFillColor(15, 36, 64);
      pdf.rect(0, 0, 85.6, 54, "F");

      // Aksen garis emas atas & bawah
      pdf.setFillColor(184, 134, 45);
      pdf.rect(0, 0, 85.6, 2.2, "F");
      pdf.rect(0, 51.8, 85.6, 2.2, "F");

      // Header organisasi
      pdf.setTextColor(255, 255, 255);
      pdf.setFont("helvetica", "bold");
      pdf.setFontSize(9.5);
      pdf.text("SATUPENA TEMANGGUNG", 6, 9);
      pdf.setFont("helvetica", "normal");
      pdf.setFontSize(5.5);
      pdf.setTextColor(234, 213, 168);
      pdf.text("PERKUMPULAN PENULIS INDONESIA - KAB. TEMANGGUNG", 6, 12.2);

      // Garis pemisah tipis
      pdf.setDrawColor(184, 134, 45);
      pdf.setLineWidth(0.25);
      pdf.line(6, 14.5, 79.6, 14.5);

      // Informasi anggota
      pdf.setTextColor(255, 255, 255);
      pdf.setFont("helvetica", "bold");
      pdf.setFontSize(10.5);
      pdf.text(member.fullName.slice(0, 28), 6, 22);

      if (member.penName) {
        pdf.setFont("helvetica", "italic");
        pdf.setFontSize(6.5);
        pdf.setTextColor(234, 213, 168);
        pdf.text(`Nama pena: ${member.penName.slice(0, 28)}`, 6, 26);
      }

      pdf.setFont("courier", "bold");
      pdf.setFontSize(8.5);
      pdf.setTextColor(234, 213, 168);
      pdf.text(member.memberNumber, 6, 33);

      pdf.setFont("helvetica", "normal");
      pdf.setFontSize(6);
      pdf.setTextColor(232, 238, 245);
      pdf.text(
        `Bergabung: ${Number.isFinite(joinYear) ? joinYear : "-"}`,
        6,
        39
      );
      pdf.text(`Berlaku s.d.: ${formatDateID(member.expiresAt)}`, 6, 42.5);
      pdf.text(
        `Status: ${MEMBERSHIP_STATUS_LABELS[validity.effectiveStatus]}`,
        6,
        46
      );

      // QR Code verifikasi
      if (qrDataUrl) {
        pdf.setFillColor(255, 255, 255);
        pdf.roundedRect(61.5, 19.5, 18.5, 18.5, 1.5, 1.5, "F");
        pdf.addImage(qrDataUrl, "PNG", 62.5, 20.5, 16.5, 16.5);
        pdf.setFontSize(4.6);
        pdf.setTextColor(232, 238, 245);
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
      {/* Desain Kartu Digital / Cetak */}
      <div className="mx-auto w-full max-w-md overflow-hidden rounded-2xl border border-gold-500/40 bg-navy-900 text-white shadow-md print:shadow-none print:border-navy-900">
        <div className="h-1.5 bg-gold-500" />
        <div className="p-5 sm:p-6">
          <div className="flex items-start justify-between gap-3 border-b border-white/15 pb-4">
            <SatupenaLogo
              size={36}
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
                  className="h-16 w-16 shrink-0 rounded-xl border-2 border-gold-200/70 object-cover"
                />
              ) : (
                <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-xl border-2 border-gold-200/50 bg-navy-800 font-serif text-xl font-semibold text-gold-200">
                  {initials || "ST"}
                </span>
              )}

              <div className="min-w-0">
                <p className="truncate font-serif text-lg font-semibold leading-tight text-white">
                  {member.fullName}
                </p>
                {member.penName ? (
                  <p className="truncate text-xs italic text-gold-200">
                    {member.penName}
                  </p>
                ) : null}
                <p className="mt-1.5 font-mono text-sm font-semibold tracking-wide text-gold-200">
                  {member.memberNumber}
                </p>
              </div>
            </div>

            {qrDataUrl ? (
              <div className="shrink-0 rounded-lg bg-white p-1.5">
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
              <dt className="text-navy-100/65">Tahun Bergabung</dt>
              <dd className="mt-0.5 font-medium text-white">
                {Number.isFinite(joinYear) ? joinYear : "-"}
              </dd>
            </div>
            <div className="text-right">
              <dt className="text-navy-100/65">Berlaku Hingga</dt>
              <dd className="mt-0.5 font-medium text-white">
                {formatDateID(member.expiresAt)}
              </dd>
            </div>
          </dl>
        </div>
        <div className="h-1.5 bg-gold-500" />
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
            target="_blank"
            className={buttonClasses({ variant: "ghost", size: "sm" })}
          >
            <ExternalLink className="h-4 w-4" aria-hidden="true" />
            Uji QR
          </Link>
        </div>
      ) : null}
    </div>
  );
}
