"use client";

import * as React from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { CheckCircle2, ShieldAlert } from "lucide-react";
import { getCertificateByCode } from "@/lib/phase2/service";
import type { CertificateDoc } from "@/types/database";
import { formatDateID } from "@/lib/utils";
import { Badge } from "@/components/ui/Badge";
import { Card, CardContent } from "@/components/ui/Card";
import { LoadingState } from "@/components/ui/LoadingState";
import { buttonClasses } from "@/components/ui/Button";

function VerifyCertificateInner() {
  const params = useParams<{ code: string }>();
  const [cert, setCert] = React.useState<CertificateDoc | null>(null);
  const [loading, setLoading] = React.useState(true);

  React.useEffect(() => {
    let active = true;
    getCertificateByCode(params.code)
      .then((res) => {
        if (active) setCert(res);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [params.code]);

  if (loading) {
    return (
      <div className="mx-auto max-w-xl px-4 py-12">
        <LoadingState label="Memeriksa keaslian sertifikat..." />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-xl px-3.5 py-8 sm:px-6">
      <Card>
        <CardContent className="space-y-4 p-6 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-white p-1.5 shadow-sm ring-1 ring-border">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/images/logo-satupena-hd.png"
              alt="Logo Resmi Satupena Temanggung"
              className="h-full w-full object-contain"
            />
          </div>

          {!cert ? (
            <>
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-rose-100 text-rose-700">
                <ShieldAlert className="h-6 w-6" aria-hidden="true" />
              </div>
              <h1 className="text-xl font-extrabold text-ink">
                Sertifikat Tidak Ditemukan
              </h1>
              <p className="text-[13.5px] text-ink-muted">
                Nomor <strong>{decodeURIComponent(params.code)}</strong> tidak
                terdaftar pada basis data resmi Satupena Temanggung.
              </p>
            </>
          ) : (
            <>
              <div
                className={`mx-auto flex h-12 w-12 items-center justify-center rounded-full ${
                  cert.status === "VALID"
                    ? "bg-emerald-100 text-emerald-700"
                    : "bg-rose-100 text-rose-700"
                }`}
              >
                {cert.status === "VALID" ? (
                  <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
                ) : (
                  <ShieldAlert className="h-6 w-6" aria-hidden="true" />
                )}
              </div>
              <Badge variant={cert.status === "VALID" ? "success" : "danger"}>
                {cert.status === "VALID"
                  ? "SERTIFIKAT RESMI & SAH"
                  : "SERTIFIKAT DIBATALKAN"}
              </Badge>
              <h1 className="text-xl font-extrabold text-ink">
                {cert.recipientName}
              </h1>
              <p className="font-mono text-sm font-bold text-[#0756a8]">
                {cert.certificateCode}
              </p>
              <dl className="space-y-2 rounded-xl border border-border bg-paper p-4 text-left text-[13.5px]">
                <div className="flex justify-between gap-3">
                  <dt className="text-ink-muted">Kegiatan</dt>
                  <dd className="text-right font-semibold text-ink">
                    {cert.eventTitle}
                  </dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="text-ink-muted">Peran</dt>
                  <dd className="font-semibold text-ink">{cert.roleLabel}</dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="text-ink-muted">Tanggal Terbit</dt>
                  <dd className="font-semibold text-ink">
                    {formatDateID(cert.issuedAt)}
                  </dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="text-ink-muted">Penandatangan</dt>
                  <dd className="text-right font-semibold text-ink">
                    {cert.signerName}
                    <span className="block text-xs font-normal text-ink-muted">
                      {cert.signerTitle}
                    </span>
                  </dd>
                </div>
              </dl>
              <p className="text-xs text-ink-muted">
                Demi privasi, halaman verifikasi publik ini tidak menampilkan
                email, nomor telepon, atau alamat penerima.
              </p>
            </>
          )}

          <Link
            href="/"
            className={buttonClasses({ variant: "outline", className: "min-h-[42px]" })}
          >
            Kembali ke Beranda
          </Link>
        </CardContent>
      </Card>
    </div>
  );
}

export default function VerifyCertificatePage() {
  return (
    <React.Suspense
      fallback={
        <div className="mx-auto max-w-xl px-4 py-12">
          <LoadingState label="Memuat halaman verifikasi..." />
        </div>
      }
    >
      <VerifyCertificateInner />
    </React.Suspense>
  );
}
