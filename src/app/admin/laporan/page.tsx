"use client";

import * as React from "react";
import { Download, Printer } from "lucide-react";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import { AdminNav } from "@/components/admin/AdminNav";
import {
  downloadCsv,
  fetchOperationalReportData,
  type OperationalReportData,
} from "@/lib/phase2/service";
import { getMembershipValidityInfo } from "@/lib/membership/validity";
import { Button } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { LoadingState } from "@/components/ui/LoadingState";

function AdminLaporanContent() {
  const [data, setData] = React.useState<OperationalReportData | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [yearFilter, setYearFilter] = React.useState("ALL");

  React.useEffect(() => {
    let active = true;
    fetchOperationalReportData()
      .then((res) => {
        if (active) setData(res);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const years = React.useMemo(() => {
    if (!data) return [];
    const s = new Set<string>();
    data.events.forEach((e) => s.add(String(e.date.slice(0, 4))));
    data.members.forEach((m) => s.add(String(m.joinedAt.slice(0, 4))));
    data.works.forEach((w) => s.add(String((w.publishedAt ?? w.createdAt).slice(0, 4))));
    return Array.from(s).filter((y) => /^\d{4}$/.test(y)).sort((a, b) => b.localeCompare(a));
  }, [data]);

  const summary = React.useMemo(() => {
    if (!data) return null;
    const matchYear = (iso?: string | null) =>
      yearFilter === "ALL" || (iso ?? "").startsWith(yearFilter);

    const members = data.members.filter((m) => matchYear(m.joinedAt));
    const activeMembers = members.filter(
      (m) => getMembershipValidityInfo(m).effectiveStatus === "ACTIVE"
    ).length;
    const expiredMembers = members.filter(
      (m) => getMembershipValidityInfo(m).effectiveStatus === "EXPIRED"
    ).length;
    const renewals = data.renewals.filter((r) => matchYear(r.requestedAt));
    const events = data.events.filter((e) => matchYear(e.date));
    const regs = data.registrations.filter((r) => matchYear(r.createdAt));
    const present = regs.filter((r) => r.attendance === "PRESENT").length;
    const certs = data.certificates.filter((c) => matchYear(c.issuedAt));
    const works = data.works.filter(
      (w) => w.status === "PUBLISHED" && matchYear(w.publishedAt ?? w.createdAt)
    );
    const contribs = data.contributions.filter((c) => matchYear(c.date));
    const audits = data.auditLogs.filter((a) => matchYear(a.timestamp));

    return {
      totalMembers: members.length,
      activeMembers,
      expiredMembers,
      renewalsCount: renewals.length,
      eventsCount: events.length,
      registrationsCount: regs.length,
      presentCount: present,
      attendanceRate: regs.length > 0 ? Math.round((present / regs.length) * 100) : 0,
      certificatesCount: certs.length,
      publishedWorksCount: works.length,
      contributionsCount: contribs.length,
      auditCount: audits.length,
    };
  }, [data, yearFilter]);

  const handleExport = () => {
    if (!summary) return;
    downloadCsv(
      `laporan-operasional-satupena-${yearFilter}.csv`,
      ["Indikator", "Nilai"],
      [
        ["Tahun Filter", yearFilter],
        ["Total Anggota", summary.totalMembers],
        ["Anggota Aktif", summary.activeMembers],
        ["Anggota Kedaluwarsa", summary.expiredMembers],
        ["Permintaan Perpanjangan", summary.renewalsCount],
        ["Jumlah Kegiatan", summary.eventsCount],
        ["Total Pendaftar Kegiatan", summary.registrationsCount],
        ["Peserta Hadir", summary.presentCount],
        ["Persentase Kehadiran", `${summary.attendanceRate}%`],
        ["Sertifikat Diterbitkan", summary.certificatesCount],
        ["Karya Terbit", summary.publishedWorksCount],
        ["Kontribusi Tercatat", summary.contributionsCount],
        ["Arsip Publik", data?.archivesPublic ?? 0],
        ["Arsip Internal", data?.archivesInternal ?? 0],
        ["Buku (satupena_books)", data?.booksCount ?? 0],
        ["Aktivitas Audit", summary.auditCount],
      ]
    );
  };

  return (
    <div className="mx-auto max-w-6xl space-y-5 px-3.5 py-4 pb-10 sm:px-6 sm:py-8">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[11px] font-extrabold tracking-[0.12em] text-navy-800 uppercase">
            Operasional Phase 2
          </p>
          <h1 className="mt-1 text-xl font-extrabold text-ink sm:text-3xl">
            Laporan Operasional Nyata
          </h1>
          <p className="mt-1 text-[13px] text-ink-muted">
            Seluruh angka dihitung langsung dari Cloud Firestore tanpa data simulasi.
          </p>
        </div>
        <div className="flex flex-wrap gap-2 print:hidden">
          <select
            value={yearFilter}
            onChange={(e) => setYearFilter(e.target.value)}
            aria-label="Filter tahun"
            className="min-h-[42px] rounded-xl border border-border-strong bg-surface px-3 text-sm"
          >
            <option value="ALL">Semua Tahun</option>
            {years.map((y) => (
              <option key={y} value={y}>{y}</option>
            ))}
          </select>
          <Button variant="outline" size="sm" onClick={handleExport} className="min-h-[42px]">
            <Download className="h-4 w-4" aria-hidden="true" />
            Unduh CSV
          </Button>
          <Button variant="outline" size="sm" onClick={() => window.print()} className="min-h-[42px]">
            <Printer className="h-4 w-4" aria-hidden="true" />
            Cetak PDF
          </Button>
        </div>
      </div>

      <div className="print:hidden">
        <AdminNav />
      </div>

      {loading || !summary || !data ? (
        <LoadingState label="Menghitung statistik langsung dari Firestore..." />
      ) : (
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          {[
            { label: "Total Anggota", val: summary.totalMembers },
            { label: "Anggota Aktif", val: summary.activeMembers },
            { label: "Anggota Kedaluwarsa", val: summary.expiredMembers },
            { label: "Pengajuan Perpanjangan", val: summary.renewalsCount },
            { label: "Jumlah Kegiatan", val: summary.eventsCount },
            { label: "Pendaftar Kegiatan", val: summary.registrationsCount },
            { label: "Hadir / Rasio Presensi", val: `${summary.presentCount} (${summary.attendanceRate}%)` },
            { label: "Sertifikat Terbit", val: summary.certificatesCount },
            { label: "Karya Dipublikasikan", val: summary.publishedWorksCount },
            { label: "Kontribusi Tercatat", val: summary.contributionsCount },
            { label: "Arsip Publik / Internal", val: `${data.archivesPublic} / ${data.archivesInternal}` },
            { label: "Buku (satupena_books)", val: data.booksCount },
          ].map((item) => (
            <Card key={item.label}>
              <CardContent className="p-4">
                <p className="text-xs font-medium text-ink-muted">{item.label}</p>
                <p className="mt-1.5 text-2xl font-extrabold text-[#092f68] tabular-nums">
                  {item.val}
                </p>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

export default function AdminLaporanPage() {
  return (
    <ProtectedRoute allowedRoles={["SUPER_ADMIN", "ADMIN"]}>
      <AdminLaporanContent />
    </ProtectedRoute>
  );
}
