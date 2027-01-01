"use client";

import * as React from "react";
import Link from "next/link";
import {
  Ban,
  CheckCircle2,
  Download,
  ExternalLink,
  Eye,
  Loader2,
  Plus,
  ScrollText,
  Trash2,
} from "lucide-react";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import { AdminNav } from "@/components/admin/AdminNav";
import { useAuth } from "@/context/AuthContext";
import { listAllEvents, listEventRegistrations } from "@/lib/admin/content-service";
import {
  CERT_PREVIEW_H,
  CERT_PREVIEW_W,
  certificateDocToBatikData,
  downloadBatikCertificatePdf,
  ensureCertificateFonts,
  loadCertificateImages,
  renderBatikCertificate,
  type BatikCertificateData,
  type BatikCertificateImages,
} from "@/lib/certificates/batikCertificateRenderer";
import { encodeImageInline } from "@/lib/media/inlineMedia";
import type {
  DownloadProgressInfo,
  SavedFileResult,
} from "@/lib/native/fileDownload";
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

  // Field desain lengkap persis generator-sertifikat-batik (config.js)
  const [tplName, setTplName] = React.useState("");
  const [organizationLabel, setOrganizationLabel] = React.useState(
    "Satupena Kabupaten Temanggung"
  );
  const [certTitle, setCertTitle] = React.useState("SERTIFIKAT");
  const [certificateType, setCertificateType] = React.useState("Penghargaan");
  const [previewName, setPreviewName] = React.useState("Nama Lengkap Penerima");
  const [roleLabel, setRoleLabel] = React.useState("Peserta");
  const [descriptionText, setDescriptionText] = React.useState(
    "atas partisipasinya dalam kegiatan literasi Satupena Temanggung dengan penuh semangat dan dedikasi."
  );
  const [placeLabel, setPlaceLabel] = React.useState("Temanggung");
  const [issueDate, setIssueDate] = React.useState(() =>
    new Date().toLocaleDateString("en-CA")
  );
  const [signerName, setSignerName] = React.useState("Nama Ketua");
  const [signerTitle, setSignerTitle] = React.useState("Ketua Satupena Temanggung");
  const [signer2Name, setSigner2Name] = React.useState("");
  const [signer2Title, setSigner2Title] = React.useState("");

  // Aset gambar opsional (dikemas ringkas tanpa layanan penyimpanan berbayar)
  const [logoDataUrl, setLogoDataUrl] = React.useState<string | null>(null);
  const [signature1DataUrl, setSignature1DataUrl] = React.useState<string | null>(
    null
  );
  const [signature2DataUrl, setSignature2DataUrl] = React.useState<string | null>(
    null
  );
  const [customBackgroundDataUrl, setCustomBackgroundDataUrl] = React.useState<
    string | null
  >(null);

  const [selectedEventId, setSelectedEventId] = React.useState("");
  const [selectedTemplateId, setSelectedTemplateId] = React.useState("");
  const [registrants, setRegistrants] = React.useState<EventRegistrationDoc[]>([]);
  const [previewCert, setPreviewCert] = React.useState<CertificateDoc | null>(null);

  const [busy, setBusy] = React.useState(false);
  const [downloadProgress, setDownloadProgress] =
    React.useState<DownloadProgressInfo | null>(null);
  const [savedNotice, setSavedNotice] = React.useState<SavedFileResult | null>(null);
  const [msg, setMsg] = React.useState<string | null>(null);
  const [err, setErr] = React.useState<string | null>(null);

  const previewCanvasRef = React.useRef<HTMLCanvasElement | null>(null);
  const previewCardRef = React.useRef<HTMLDivElement | null>(null);
  const [fontsReadyTick, setFontsReadyTick] = React.useState(0);
  const [loadedImgs, setLoadedImgs] = React.useState<BatikCertificateImages>({});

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
        if (tpls[0]) {
          setSelectedTemplateId((prev) => prev || tpls[0].templateId);
        }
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
    if (!selectedEventId) return;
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

  const activeLogoUrl = previewCert
    ? previewCert.logoDataUrl ?? null
    : logoDataUrl;
  const activeTtd1Url = previewCert
    ? previewCert.signature1DataUrl ?? null
    : signature1DataUrl;
  const activeTtd2Url = previewCert
    ? previewCert.signature2DataUrl ?? null
    : signature2DataUrl;
  const activeLatarUrl = previewCert
    ? previewCert.customBackgroundDataUrl ?? null
    : customBackgroundDataUrl;

  const currentYear = new Date().getFullYear();

  const liveData: BatikCertificateData = React.useMemo(() => {
    if (previewCert) {
      return certificateDocToBatikData(previewCert);
    }
    return {
      organisasi: organizationLabel.trim() || "Satupena Kabupaten Temanggung",
      judul: certTitle.trim() || "SERTIFIKAT",
      jenis: certificateType.trim() || "Penghargaan",
      nomor: `SRT-TMG-${currentYear}-0001`,
      nama: previewName.trim() || "Nama Lengkap Penerima",
      peran: roleLabel.trim() || "Peserta",
      deskripsi:
        descriptionText.trim() ||
        "atas partisipasinya dalam kegiatan literasi Satupena Temanggung dengan penuh semangat dan dedikasi.",
      tempat: placeLabel.trim() || "Temanggung",
      tanggal: issueDate,
      penanda1: signerName.trim() || "Nama Ketua",
      jabatan1: signerTitle.trim() || "Ketua Satupena Temanggung",
      penanda2: signer2Name.trim(),
      jabatan2: signer2Title.trim(),
    };
  }, [
    previewCert,
    organizationLabel,
    certTitle,
    certificateType,
    currentYear,
    previewName,
    roleLabel,
    descriptionText,
    placeLabel,
    issueDate,
    signerName,
    signerTitle,
    signer2Name,
    signer2Title,
  ]);

  // Muat font resmi desain Batik Sogan (Cinzel, Cormorant Garamond, Source Sans 3)
  React.useEffect(() => {
    let active = true;
    const sample = `${liveData.organisasi}${liveData.judul}${liveData.nama}${liveData.deskripsi}`;
    void ensureCertificateFonts(sample).then(() => {
      if (active) setFontsReadyTick((n) => n + 1);
    });
    return () => {
      active = false;
    };
  }, [
    liveData.organisasi,
    liveData.judul,
    liveData.nama,
    liveData.deskripsi,
  ]);

  // Muat aset gambar (logo, ttd1, ttd2, latar opsional) secara asinkron
  React.useEffect(() => {
    let active = true;
    void loadCertificateImages({
      logoUrl: activeLogoUrl,
      ttd1Url: activeTtd1Url,
      ttd2Url: activeTtd2Url,
      latarUrl: activeLatarUrl,
    }).then((imgs) => {
      if (active) setLoadedImgs(imgs);
    });
    return () => {
      active = false;
    };
  }, [activeLogoUrl, activeTtd1Url, activeTtd2Url, activeLatarUrl]);

  // Gambar ulang kanvas pratinjau langsung setiap ada perubahan (tanpa setState)
  React.useEffect(() => {
    const canvas = previewCanvasRef.current;
    if (!canvas) return;
    renderBatikCertificate(canvas, liveData, loadedImgs);
  }, [liveData, loadedImgs, fontsReadyTick]);

  const applyTemplateToEditor = (tpl: CertificateTemplateDoc) => {
    setPreviewCert(null);
    setSelectedTemplateId(tpl.templateId);
    setTplName(tpl.name);
    setOrganizationLabel(tpl.organizationLabel || "Satupena Kabupaten Temanggung");
    setCertTitle(tpl.title || "SERTIFIKAT");
    setCertificateType(tpl.certificateType || "Penghargaan");
    if (tpl.descriptionText) setDescriptionText(tpl.descriptionText);
    setPlaceLabel(tpl.placeLabel || "Temanggung");
    setSignerName(tpl.signerName || "");
    setSignerTitle(tpl.signerTitle || "");
    setSigner2Name(tpl.signer2Name || "");
    setSigner2Title(tpl.signer2Title || "");
    setLogoDataUrl(tpl.logoDataUrl ?? null);
    setSignature1DataUrl(tpl.signature1DataUrl ?? null);
    setSignature2DataUrl(tpl.signature2DataUrl ?? null);
    setCustomBackgroundDataUrl(tpl.customBackgroundDataUrl ?? null);
  };

  const handleUploadAsset = async (
    file: File | undefined,
    kind: "logo" | "ttd1" | "ttd2" | "latar"
  ) => {
    if (!file) return;
    setErr(null);
    try {
      const preset = kind === "latar" ? "archiveImage" : "avatar";
      const dataUrl = await encodeImageInline(file, preset);
      setPreviewCert(null);
      if (kind === "logo") setLogoDataUrl(dataUrl);
      if (kind === "ttd1") setSignature1DataUrl(dataUrl);
      if (kind === "ttd2") setSignature2DataUrl(dataUrl);
      if (kind === "latar") setCustomBackgroundDataUrl(dataUrl);
    } catch (error) {
      setErr(
        error instanceof Error ? error.message : "Gagal memproses gambar aset."
      );
    }
  };

  const handleSaveTemplate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tplName.trim() || !signerName.trim()) {
      setErr("Nama template dan nama penanda tangan 1 wajib diisi.");
      return;
    }
    setBusy(true);
    setErr(null);
    setMsg(null);
    try {
      const saved = await saveCertificateTemplate(
        {
          name: tplName,
          signerName,
          signerTitle,
          organizationLabel,
          title: certTitle,
          certificateType,
          descriptionText,
          placeLabel,
          signer2Name,
          signer2Title,
          logoDataUrl,
          signature1DataUrl,
          signature2DataUrl,
          customBackgroundDataUrl,
          isDefault: templates.length === 0,
        },
        actor
      );
      setTemplates((prev) => [saved, ...prev]);
      setSelectedTemplateId(saved.templateId);
      setMsg("Template sertifikat Batik Sogan berhasil disimpan.");
    } catch (error) {
      setErr(error instanceof Error ? error.message : "Gagal menyimpan template.");
    } finally {
      setBusy(false);
    }
  };

  const handleDownloadPreviewPdf = async () => {
    setBusy(true);
    setErr(null);
    setSavedNotice(null);
    setDownloadProgress({ percent: 5, message: "Menyiapkan PDF sertifikat..." });
    try {
      const result = await downloadBatikCertificatePdf({
        items: [
          {
            data: liveData,
            imageSources: {
              logoUrl: activeLogoUrl,
              ttd1Url: activeTtd1Url,
              ttd2Url: activeTtd2Url,
              latarUrl: activeLatarUrl,
            },
          },
        ],
        fileName: `Sertifikat-${liveData.nama || "Pratinjau"}.pdf`,
        displayTitle: `Sertifikat ${liveData.nama}`,
        onProgress: setDownloadProgress,
      });
      setSavedNotice(result);
    } catch (error) {
      setErr(
        error instanceof Error ? error.message : "Gagal mengunduh PDF pratinjau."
      );
      setDownloadProgress(null);
    } finally {
      setBusy(false);
    }
  };

  const handleDownloadIssuedCert = async (cert: CertificateDoc) => {
    setBusy(true);
    setErr(null);
    setSavedNotice(null);
    setDownloadProgress({ percent: 5, message: "Menyiapkan PDF sertifikat..." });
    try {
      const result = await downloadCertificatePdf(cert, setDownloadProgress);
      setSavedNotice(result);
    } catch (error) {
      setErr(
        error instanceof Error ? error.message : "Gagal mengunduh PDF sertifikat."
      );
      setDownloadProgress(null);
    } finally {
      setBusy(false);
    }
  };

  const handleDownloadEventBatchPdf = async () => {
    const validForEvent = certificates.filter(
      (c) => c.eventId === selectedEventId && c.status === "VALID"
    );
    if (validForEvent.length === 0) {
      setErr("Belum ada sertifikat sah yang diterbitkan untuk kegiatan ini.");
      return;
    }
    setBusy(true);
    setErr(null);
    setSavedNotice(null);
    setDownloadProgress({
      percent: 5,
      message: `Menyiapkan ${validForEvent.length} sertifikat...`,
    });
    try {
      const ev = events.find((e) => e.eventId === selectedEventId);
      const result = await downloadBatikCertificatePdf({
        items: validForEvent.map((cert) => ({
          data: certificateDocToBatikData(cert),
          imageSources: {
            logoUrl: cert.logoDataUrl ?? null,
            ttd1Url: cert.signature1DataUrl ?? null,
            ttd2Url: cert.signature2DataUrl ?? null,
            latarUrl: cert.customBackgroundDataUrl ?? null,
          },
        })),
        fileName: `Sertifikat-${ev?.title || "Kegiatan"}-${validForEvent.length}-peserta.pdf`,
        displayTitle: `Sertifikat Massal (${validForEvent.length} peserta)`,
        onProgress: setDownloadProgress,
      });
      setSavedNotice(result);
    } catch (error) {
      setErr(
        error instanceof Error
          ? error.message
          : "Gagal mengunduh PDF sertifikat massal."
      );
      setDownloadProgress(null);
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
          ? `${issued.length} sertifikat digital berhasil diterbitkan dengan desain Batik Sogan.`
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

  const handlePreviewIssued = (cert: CertificateDoc) => {
    setPreviewCert(cert);
    previewCardRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const visibleRegistrants = selectedEventId ? registrants : [];
  const presentEligible = visibleRegistrants.filter(
    (r) => r.status === "REGISTERED" && r.attendance === "PRESENT"
  );
  const validEventCertCount = certificates.filter(
    (c) => c.eventId === selectedEventId && c.status === "VALID"
  ).length;

  return (
    <div className="mx-auto max-w-6xl space-y-5 px-3.5 py-4 pb-10 sm:px-6 sm:py-8">
      <div>
        <p className="text-[11px] font-extrabold tracking-[0.12em] text-navy-800 uppercase">
          Sertifikat Digital
        </p>
        <h1 className="mt-1 text-xl font-extrabold text-ink sm:text-3xl">
          Sertifikat Batik Sogan &amp; Verifikasi
        </h1>
      </div>

      <AdminNav />

      {msg ? <Alert variant="success">{msg}</Alert> : null}
      {err ? <Alert variant="error">{err}</Alert> : null}

      {/* Progres unduhan & lokasi tersimpan */}
      {downloadProgress && busy ? (
        <div className="space-y-1.5 rounded-2xl border border-[#b7d3ec] bg-[#eef5fc] px-4 py-3">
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

      {!busy && savedNotice ? (
        <div className="flex items-start gap-2.5 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-900">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
          <div className="min-w-0">
            <p className="font-bold">PDF sertifikat berhasil disimpan</p>
            <p className="mt-0.5 break-all text-[11.5px] text-emerald-800">
              Lokasi: <strong>{savedNotice.locationLabel}</strong>
            </p>
          </div>
        </div>
      ) : null}

      {/* PRATINJAU LANGSUNG DESAIN BATIK SOGAN */}
      <div ref={previewCardRef}>
        <Card className="overflow-hidden border-[#b8892b]/40">
          <CardContent className="space-y-3 p-3.5 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-extrabold text-ink sm:text-lg">
                  Pratinjau Sertifikat (A4 Lanskap · 300 DPI)
                </h2>
                <p className="text-xs text-ink-muted">
                  {previewCert
                    ? `Menampilkan sertifikat terbit: ${previewCert.certificateCode} — ${previewCert.recipientName}`
                    : "Pratinjau langsung desain Batik Sogan lengkap (sisik, sulur, daun, ukel, manuk, kembang, kawung & segel)."}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                {previewCert ? (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setPreviewCert(null)}
                  >
                    Kembali ke Editor
                  </Button>
                ) : null}
                <Button
                  size="sm"
                  variant="primary"
                  disabled={busy}
                  onClick={() => void handleDownloadPreviewPdf()}
                  className="bg-[#14213d] hover:bg-[#0c1629]"
                >
                  {busy ? (
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <Download className="h-4 w-4" aria-hidden="true" />
                  )}
                  Unduh PDF Pratinjau (300 DPI)
                </Button>
              </div>
            </div>

            <div className="overflow-hidden rounded-xl border border-border bg-[#fbf8f0] shadow-md">
              <canvas
                ref={previewCanvasRef}
                width={CERT_PREVIEW_W}
                height={CERT_PREVIEW_H}
                className="block h-auto w-full"
                aria-label="Pratinjau langsung desain sertifikat Batik Sogan"
              />
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        {/* Form Editor & Simpan Template */}
        <Card>
          <CardContent className="space-y-3 p-4 sm:p-5">
            <h2 className="text-lg font-extrabold text-ink">
              Pengaturan Desain &amp; Template
            </h2>
            <form onSubmit={handleSaveTemplate} className="space-y-3">
              <Input
                label="Nama Template"
                placeholder="Sertifikat Workshop 2027"
                value={tplName}
                onChange={(e) => {
                  setPreviewCert(null);
                  setTplName(e.target.value);
                }}
                required
              />
              <Input
                label="Nama Lembaga"
                value={organizationLabel}
                onChange={(e) => {
                  setPreviewCert(null);
                  setOrganizationLabel(e.target.value);
                }}
              />
              <div className="grid grid-cols-2 gap-2.5">
                <Input
                  label="Judul"
                  value={certTitle}
                  onChange={(e) => {
                    setPreviewCert(null);
                    setCertTitle(e.target.value);
                  }}
                />
                <Input
                  label="Jenis Sertifikat"
                  value={certificateType}
                  onChange={(e) => {
                    setPreviewCert(null);
                    setCertificateType(e.target.value);
                  }}
                />
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <Input
                  label="Nama Penerima (Pratinjau)"
                  value={previewName}
                  onChange={(e) => {
                    setPreviewCert(null);
                    setPreviewName(e.target.value);
                  }}
                />
                <Input
                  label="Peran / Capaian"
                  value={roleLabel}
                  onChange={(e) => {
                    setPreviewCert(null);
                    setRoleLabel(e.target.value);
                  }}
                />
              </div>
              <div className="space-y-1">
                <label
                  htmlFor="cert-desc"
                  className="block text-sm font-medium text-ink"
                >
                  Deskripsi Kegiatan (maks. 3 baris)
                </label>
                <textarea
                  id="cert-desc"
                  rows={3}
                  value={descriptionText}
                  onChange={(e) => {
                    setPreviewCert(null);
                    setDescriptionText(e.target.value);
                  }}
                  className="w-full rounded-xl border border-border-strong bg-surface p-2.5 text-sm text-ink focus-visible:outline-2 focus-visible:outline-navy-700"
                />
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <Input
                  label="Tempat Terbit"
                  value={placeLabel}
                  onChange={(e) => {
                    setPreviewCert(null);
                    setPlaceLabel(e.target.value);
                  }}
                />
                <Input
                  label="Tanggal Terbit"
                  type="date"
                  value={issueDate}
                  onChange={(e) => {
                    setPreviewCert(null);
                    setIssueDate(e.target.value);
                  }}
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5 border-t border-border pt-3">
                <Input
                  label="Penanda Tangan 1"
                  value={signerName}
                  onChange={(e) => {
                    setPreviewCert(null);
                    setSignerName(e.target.value);
                  }}
                  required
                />
                <Input
                  label="Jabatan 1"
                  value={signerTitle}
                  onChange={(e) => {
                    setPreviewCert(null);
                    setSignerTitle(e.target.value);
                  }}
                  required
                />
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <Input
                  label="Penanda Tangan 2 (Opsional)"
                  value={signer2Name}
                  onChange={(e) => {
                    setPreviewCert(null);
                    setSigner2Name(e.target.value);
                  }}
                />
                <Input
                  label="Jabatan 2 (Opsional)"
                  value={signer2Title}
                  onChange={(e) => {
                    setPreviewCert(null);
                    setSigner2Title(e.target.value);
                  }}
                />
              </div>

              {/* Unggah Logo, TTD 1, TTD 2, Latar opsional */}
              <div className="grid grid-cols-2 gap-2.5 border-t border-border pt-3 text-xs">
                <label className="space-y-1 font-semibold text-ink">
                  <span>Logo (Opsional)</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) =>
                      void handleUploadAsset(e.target.files?.[0], "logo")
                    }
                    className="block w-full text-[11px] text-ink-muted file:mr-2 file:rounded-lg file:border file:border-border file:bg-paper file:px-2 file:py-1 file:text-[11px] file:font-bold"
                  />
                  {logoDataUrl ? (
                    <button
                      type="button"
                      onClick={() => setLogoDataUrl(null)}
                      className="inline-flex items-center gap-1 text-[10.5px] font-semibold text-rose-600 cursor-pointer"
                    >
                      <Trash2 className="h-3 w-3" /> Pakai logo resmi default
                    </button>
                  ) : null}
                </label>

                <label className="space-y-1 font-semibold text-ink">
                  <span>TTD 1 (PNG transparan)</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) =>
                      void handleUploadAsset(e.target.files?.[0], "ttd1")
                    }
                    className="block w-full text-[11px] text-ink-muted file:mr-2 file:rounded-lg file:border file:border-border file:bg-paper file:px-2 file:py-1 file:text-[11px] file:font-bold"
                  />
                  {signature1DataUrl ? (
                    <button
                      type="button"
                      onClick={() => setSignature1DataUrl(null)}
                      className="inline-flex items-center gap-1 text-[10.5px] font-semibold text-rose-600 cursor-pointer"
                    >
                      <Trash2 className="h-3 w-3" /> Hapus TTD 1
                    </button>
                  ) : null}
                </label>

                <label className="space-y-1 font-semibold text-ink">
                  <span>TTD 2 (Opsional)</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) =>
                      void handleUploadAsset(e.target.files?.[0], "ttd2")
                    }
                    className="block w-full text-[11px] text-ink-muted file:mr-2 file:rounded-lg file:border file:border-border file:bg-paper file:px-2 file:py-1 file:text-[11px] file:font-bold"
                  />
                  {signature2DataUrl ? (
                    <button
                      type="button"
                      onClick={() => setSignature2DataUrl(null)}
                      className="inline-flex items-center gap-1 text-[10.5px] font-semibold text-rose-600 cursor-pointer"
                    >
                      <Trash2 className="h-3 w-3" /> Hapus TTD 2
                    </button>
                  ) : null}
                </label>

                <label className="space-y-1 font-semibold text-ink">
                  <span>Latar Sendiri (Opsional)</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) =>
                      void handleUploadAsset(e.target.files?.[0], "latar")
                    }
                    className="block w-full text-[11px] text-ink-muted file:mr-2 file:rounded-lg file:border file:border-border file:bg-paper file:px-2 file:py-1 file:text-[11px] file:font-bold"
                  />
                  {customBackgroundDataUrl ? (
                    <button
                      type="button"
                      onClick={() => setCustomBackgroundDataUrl(null)}
                      className="inline-flex items-center gap-1 text-[10.5px] font-semibold text-rose-600 cursor-pointer"
                    >
                      <Trash2 className="h-3 w-3" /> Pakai Batik Sogan
                    </button>
                  ) : null}
                </label>
              </div>

              <Button type="submit" disabled={busy} className="min-h-[42px] w-full">
                <Plus className="h-4 w-4" aria-hidden="true" />
                Simpan Template Sertifikat
              </Button>
            </form>
          </CardContent>
        </Card>

        {/* Terbitkan Massal & Template Tersimpan */}
        <div className="space-y-4">
          <Card>
            <CardContent className="space-y-3 p-4 sm:p-5">
              <h2 className="text-lg font-extrabold text-ink">
                Terbitkan Sertifikat Massal
              </h2>
              <p className="text-xs text-ink-muted">
                Hanya peserta yang sudah terverifikasi <strong>Hadir (PRESENT)</strong>{" "}
                pada presensi yang dapat menerima sertifikat. Desain Batik Sogan &amp;
                tanda tangan dari template akan tersimpan pada sertifikat.
              </p>
              <div className="space-y-1.5">
                <label
                  htmlFor="cert-ev"
                  className="block text-sm font-medium text-ink"
                >
                  Pilih Kegiatan
                </label>
                <select
                  id="cert-ev"
                  value={selectedEventId}
                  onChange={(e) => setSelectedEventId(e.target.value)}
                  className="flex min-h-[44px] w-full rounded-xl border border-border-strong bg-surface px-3 text-sm"
                >
                  <option value="">-- Pilih Kegiatan --</option>
                  {events.map((ev) => (
                    <option key={ev.eventId} value={ev.eventId}>
                      {ev.title}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1.5">
                <label
                  htmlFor="cert-tpl"
                  className="block text-sm font-medium text-ink"
                >
                  Pilih Template
                </label>
                <select
                  id="cert-tpl"
                  value={selectedTemplateId}
                  onChange={(e) => {
                    const id = e.target.value;
                    setSelectedTemplateId(id);
                    const found = templates.find((tpl) => tpl.templateId === id);
                    if (found) applyTemplateToEditor(found);
                  }}
                  className="flex min-h-[44px] w-full rounded-xl border border-border-strong bg-surface px-3 text-sm"
                >
                  <option value="">-- Pilih Template --</option>
                  {templates.map((t) => (
                    <option key={t.templateId} value={t.templateId}>
                      {t.name} ({t.signerName})
                    </option>
                  ))}
                </select>
              </div>
              <div className="rounded-xl bg-paper p-3 text-xs text-ink">
                Peserta berstatus Hadir pada kegiatan terpilih:{" "}
                <strong className="text-[#0756a8]">
                  {presentEligible.length} orang
                </strong>
                <br />
                Sertifikat sah sudah terbit:{" "}
                <strong className="text-emerald-700">
                  {validEventCertCount} sertifikat
                </strong>
              </div>
              <Button
                disabled={busy || presentEligible.length === 0}
                onClick={() => void handleBatchIssue()}
                className="min-h-[44px] w-full"
              >
                {busy ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                  <ScrollText className="h-4 w-4" aria-hidden="true" />
                )}
                Terbitkan untuk {presentEligible.length} Peserta Hadir
              </Button>
              <Button
                variant="outline"
                disabled={busy || validEventCertCount === 0}
                onClick={() => void handleDownloadEventBatchPdf()}
                className="min-h-[42px] w-full"
              >
                <Download className="h-4 w-4" aria-hidden="true" />
                Unduh Semua PDF Kegiatan ({validEventCertCount} halaman)
              </Button>
            </CardContent>
          </Card>

          {templates.length > 0 ? (
            <Card>
              <CardContent className="space-y-2.5 p-4 sm:p-5">
                <h3 className="text-sm font-extrabold text-ink">
                  Template Tersimpan ({templates.length})
                </h3>
                <div className="space-y-2">
                  {templates.map((tpl) => (
                    <div
                      key={tpl.templateId}
                      className="flex items-center justify-between gap-2 rounded-xl border border-border bg-paper/70 px-3 py-2"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-[13px] font-bold text-ink">
                          {tpl.name}
                        </p>
                        <p className="truncate text-[11px] text-ink-muted">
                          {tpl.signerName} · {tpl.signerTitle}
                        </p>
                      </div>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => applyTemplateToEditor(tpl)}
                        className="shrink-0"
                      >
                        Muat
                      </Button>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          ) : null}
        </div>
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
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-bold text-[#0756a8]">
                        {cert.certificateCode}
                      </span>
                      <Badge variant={cert.status === "VALID" ? "success" : "danger"}>
                        {cert.status === "VALID" ? "Sah" : "Dibatalkan"}
                      </Badge>
                    </div>
                    <p className="mt-1 truncate text-[14px] font-bold text-ink">
                      {cert.recipientName}
                    </p>
                    <p className="text-xs text-ink-muted">
                      {cert.eventTitle} · {cert.roleLabel} ·{" "}
                      {formatDateID(cert.issuedAt)}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => handlePreviewIssued(cert)}
                    >
                      <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                      Pratinjau
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={busy}
                      onClick={() => void handleDownloadIssuedCert(cert)}
                    >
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
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => void handleRevoke(cert.certificateCode)}
                        className="text-rose-700"
                      >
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
