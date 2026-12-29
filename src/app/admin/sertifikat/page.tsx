"use client";

import * as React from "react";
import Link from "next/link";
import {
  Ban,
  Download,
  ExternalLink,
  Loader2,
  Plus,
  ScrollText,
} from "lucide-react";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import { AdminNav } from "@/components/admin/AdminNav";
import { useAuth } from "@/context/AuthContext";
import { listAllEvents, listEventRegistrations } from "@/lib/admin/content-service";
import {
  downloadCertificatePdf,
  issueCertificatesBatch,
  listAllCertificates,
  listCertificateTemplates,
  revokeCertificate,
  saveCertificateTemplate,
} from "@/lib/phase2/service";
import type {
  CertificateDoc,
  CertificateTemplateDoc,
  EventDoc,
  EventRegistrationDoc,
} from "@/types/database";
import { formatDateID } from "@/lib/utils";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { Button, buttonClasses } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { Input } from "@/components/ui/Input";
import { LoadingState } from "@/components/ui/LoadingState";

function AdminSertifikatContent() {
  const { firebaseUser, profile } = useAuth();
  const [templates, setTemplates] = React.useState<CertificateTemplateDoc[]>([]);
  const [events, setEvents] = React.useState<EventDoc[]>([]);
  const [certificates, setCertificates] = React.useState<CertificateDoc[]>([]);
  const [loading, setLoading] = React.useState(true);

  const [tplName, setTplName] = React.useState("");
  const [signerName, setSignerName] = React.useState("");
  const [signerTitle, setSignerTitle] = React.useState("Ketua Satupena Temanggung");

  const [selectedEventId, setSelectedEventId] = React.useState("");
  const [selectedTemplateId, setSelectedTemplateId] = React.useState("");
  const [roleLabel, setRoleLabel] = React.useState("Peserta");
  const [registrants, setRegistrants] = React.useState<EventRegistrationDoc[]>([]);
  const [busy, setBusy] = React.useState(false);
  const [msg, setMsg] = React.useState<string | null>(null);
  const [err, setErr] = React.useState<string | null>(null);

  const actor = React.useMemo(
    () => ({ uid: firebaseUser?.uid ?? "", role: profile?.role }),
    [firebaseUser, profile]
  );

  React.useEffect(() => {
    let active = true;
    Promise.all([
      listCertificateTemplates().catch(() => []),
      listAllEvents().catch(() => []),
      listAllCertificates().catch(() => []),
    ])
      .then(([tpls, evs, certs]) => {
        if (!active) return;
        setTemplates(tpls);
        setEvents(evs);
        setCertificates(certs);
        if (tpls[0]) setSelectedTemplateId((prev) => prev || tpls[0].templateId);
        if (evs[0]) setSelectedEventId((prev) => prev || evs[0].eventId);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  React.useEffect(() => {
    if (!selectedEventId) {
      return;
    }
    let active = true;
    listEventRegistrations(selectedEventId)
      .then((res) => {
        if (active) setRegistrants(res);
      })
      .catch(() => {
        if (active) setRegistrants([]);
      });
    return () => {
      active = false;
    };
  }, [selectedEventId]);

  const handleSaveTemplate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tplName.trim() || !signerName.trim()) {
      setErr("Nama template dan nama penandatangan wajib diisi.");
      return;
    }
    setBusy(true);
    setErr(null);
    setMsg(null);
    try {
      const saved = await saveCertificateTemplate(
        { name: tplName, signerName, signerTitle, isDefault: templates.length === 0 },
        actor
      );
      setTemplates((prev) => [saved, ...prev]);
      setSelectedTemplateId(saved.templateId);
      setTplName("");
      setSignerName("");
      setMsg("Template sertifikat disimpan.");
    } catch (error) {
      setErr(error instanceof Error ? error.message : "Gagal menyimpan template.");
    } finally {
      setBusy(false);
    }
  };

  const handleBatchIssue = async () => {
    const ev = events.find((e) => e.eventId === selectedEventId);
    const tpl = templates.find((t) => t.templateId === selectedTemplateId);
    if (!ev || !tpl) {
      setErr("Pilih kegiatan dan template sertifikat terlebih dahulu.");
      return;
    }
    setBusy(true);
    setErr(null);
    setMsg(null);
    try {
      const issued = await issueCertificatesBatch({
        event: ev,
        template: tpl,
        registrants,
        roleLabel,
        actor,
      });
      setCertificates(await listAllCertificates());
      setMsg(
        issued.length > 0
          ? `${issued.length} sertifikat digital berhasil diterbitkan (khusus peserta hadir).`
          : "Semua peserta berstatus Hadir pada kegiatan ini sudah memiliki sertifikat."
      );
    } catch (error) {
      setErr(error instanceof Error ? error.message : "Gagal menerbitkan sertifikat.");
    } finally {
      setBusy(false);
    }
  };

  const handleRevoke = async (code: string) => {
    const reason = window.prompt("Alasan pembatalan sertifikat:");
    if (reason === null) return;
    await revokeCertificate(code, reason, actor);
    setCertificates(await listAllCertificates());
    setMsg(`Sertifikat ${code} dibatalkan.`);
  };

  const visibleRegistrants = selectedEventId ? registrants : [];
  const presentEligible = visibleRegistrants.filter(
    (r) => r.status === "REGISTERED" && r.attendance === "PRESENT"
  );

  return (
    <div className="mx-auto max-w-6xl space-y-5 px-3.5 py-4 pb-10 sm:px-6 sm:py-8">
      <div>
        <p className="text-[11px] font-extrabold tracking-[0.12em] text-navy-800 uppercase">
          Operasional Phase 2
        </p>
        <h1 className="mt-1 text-xl font-extrabold text-ink sm:text-3xl">
          Sertifikat Digital &amp; Verifikasi
        </h1>
      </div>

      <AdminNav />

      {msg ? <Alert variant="success">{msg}</Alert> : null}
      {err ? <Alert variant="error">{err}</Alert> : null}

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardContent className="space-y-3 p-5">
            <h2 className="text-lg font-extrabold text-ink">Template Penandatangan</h2>
            <form onSubmit={handleSaveTemplate} className="space-y-3">
              <Input label="Nama Template" placeholder="Sertifikat Workshop 2026" value={tplName} onChange={(e) => setTplName(e.target.value)} required />
              <Input label="Nama Penandatangan" value={signerName} onChange={(e) => setSignerName(e.target.value)} required />
              <Input label="Jabatan Penandatangan" value={signerTitle} onChange={(e) => setSignerTitle(e.target.value)} required />
              <Button type="submit" disabled={busy} className="min-h-[42px]">
                <Plus className="h-4 w-4" aria-hidden="true" />
                Simpan Template
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="space-y-3 p-5">
            <h2 className="text-lg font-extrabold text-ink">Terbitkan Sertifikat Massal</h2>
            <p className="text-xs text-ink-muted">
              Hanya peserta yang sudah terverifikasi <strong>Hadir (PRESENT)</strong>{" "}
              pada presensi yang dapat menerima sertifikat.
            </p>
            <div className="space-y-1.5">
              <label htmlFor="cert-ev" className="block text-sm font-medium text-ink">Pilih Kegiatan</label>
              <select
                id="cert-ev"
                value={selectedEventId}
                onChange={(e) => setSelectedEventId(e.target.value)}
                className="flex min-h-[44px] w-full rounded-xl border border-border-strong bg-surface px-3 text-sm"
              >
                <option value="">-- Pilih Kegiatan --</option>
                {events.map((ev) => (
                  <option key={ev.eventId} value={ev.eventId}>{ev.title}</option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <label htmlFor="cert-tpl" className="block text-sm font-medium text-ink">Pilih Template</label>
              <select
                id="cert-tpl"
                value={selectedTemplateId}
                onChange={(e) => setSelectedTemplateId(e.target.value)}
                className="flex min-h-[44px] w-full rounded-xl border border-border-strong bg-surface px-3 text-sm"
              >
                <option value="">-- Pilih Template --</option>
                {templates.map((t) => (
                  <option key={t.templateId} value={t.templateId}>{t.name} ({t.signerName})</option>
                ))}
              </select>
            </div>
            <Input label="Peran Penerima" value={roleLabel} onChange={(e) => setRoleLabel(e.target.value)} />
            <div className="rounded-xl bg-paper p-3 text-xs text-ink">
              Peserta berstatus Hadir pada kegiatan terpilih:{" "}
              <strong className="text-[#0756a8]">{presentEligible.length} orang</strong>
            </div>
            <Button disabled={busy || presentEligible.length === 0} onClick={() => void handleBatchIssue()} className="min-h-[44px] w-full">
              {busy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <ScrollText className="h-4 w-4" aria-hidden="true" />}
              Terbitkan untuk {presentEligible.length} Peserta Hadir
            </Button>
          </CardContent>
        </Card>
      </div>

      <section className="space-y-3">
        <h2 className="text-lg font-extrabold text-ink">
          Riwayat Sertifikat Terbit ({certificates.length})
        </h2>
        {loading ? (
          <LoadingState label="Memuat sertifikat..." />
        ) : certificates.length === 0 ? (
          <EmptyState
            icon={ScrollText}
            title="Belum ada sertifikat diterbitkan"
            description="Buat template lalu terbitkan sertifikat bagi peserta berstatus Hadir."
          />
        ) : (
          <div className="space-y-2.5">
            {certificates.map((cert) => (
              <Card key={cert.certificateId}>
                <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-bold text-[#0756a8]">{cert.certificateCode}</span>
                      <Badge variant={cert.status === "VALID" ? "success" : "danger"}>
                        {cert.status === "VALID" ? "Sah" : "Dibatalkan"}
                      </Badge>
                    </div>
                    <p className="mt-1 text-[14px] font-bold text-ink">{cert.recipientName}</p>
                    <p className="text-xs text-ink-muted">
                      {cert.eventTitle} · {cert.roleLabel} · {formatDateID(cert.issuedAt)}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Button size="sm" variant="outline" onClick={() => void downloadCertificatePdf(cert)}>
                      <Download className="h-3.5 w-3.5" aria-hidden="true" />
                      PDF
                    </Button>
                    <Link
                      href={`/verifikasi/sertifikat/${encodeURIComponent(cert.certificateCode)}`}
                      className={buttonClasses({ variant: "outline", size: "sm" })}
                    >
                      <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                      Verifikasi
                    </Link>
                    {cert.status === "VALID" ? (
                      <Button size="sm" variant="ghost" onClick={() => void handleRevoke(cert.certificateCode)} className="text-rose-700">
                        <Ban className="h-3.5 w-3.5" aria-hidden="true" />
                        Batalkan
                      </Button>
                    ) : null}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

export default function AdminSertifikatPage() {
  return (
    <ProtectedRoute allowedRoles={["SUPER_ADMIN", "ADMIN", "CONTENT_MANAGER"]}>
      <AdminSertifikatContent />
    </ProtectedRoute>
  );
}
