"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  Eye,
  Loader2,
  Lock,
  Save,
  Send,
  Upload,
} from "lucide-react";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import { useAuth } from "@/context/AuthContext";
import {
  getEditableWorkForAuthor,
  saveWorkDraft,
  submitWorkForModeration,
  uploadWorkCover,
} from "@/lib/works/service";
import {
  WORK_CATEGORIES,
  WORK_CATEGORY_LABELS,
  workDraftSchema,
  type WorkCategory,
  type WorkDoc,
} from "@/types/database";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { LoadingState } from "@/components/ui/LoadingState";

function TulisKaryaInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const editId = searchParams.get("edit");
  const { firebaseUser, profile, member } = useAuth();

  const [loading, setLoading] = React.useState(Boolean(editId));
  const [originalWork, setOriginalWork] = React.useState<WorkDoc | null>(null);

  const [title, setTitle] = React.useState("");
  const [category, setCategory] = React.useState<WorkCategory>("PUISI");
  const [excerpt, setExcerpt] = React.useState("");
  const [content, setContent] = React.useState("");
  const [copyrightNote, setCopyrightNote] = React.useState("");
  const [appealNote, setAppealNote] = React.useState("");
  const [coverUrl, setCoverUrl] = React.useState<string | null>(null);
  const [coverFile, setCoverFile] = React.useState<File | null>(null);
  const [previewMode, setPreviewMode] = React.useState(false);

  const [error, setError] = React.useState<string | null>(null);
  const [success, setSuccess] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState<"draft" | "submit" | null>(null);

  React.useEffect(() => {
    if (!editId || !firebaseUser) {
      return;
    }
    let active = true;
    getEditableWorkForAuthor(editId, firebaseUser.uid)
      .then((w) => {
        if (!active) return;
        if (!w) {
          setError(
            "Karya tidak ditemukan atau sedang terkunci dalam pemeriksaan."
          );
          return;
        }
        setOriginalWork(w);
        setTitle(w.title);
        setCategory(w.category);
        setExcerpt(w.excerpt ?? "");
        setContent(w.content);
        setCopyrightNote(w.copyrightNote ?? "");
        setAppealNote(w.appealNote ?? "");
        setCoverUrl(w.coverImageUrl ?? null);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [editId, firebaseUser]);

  const wordCount = content.trim() ? content.trim().split(/\s+/).length : 0;

  const handleCoverChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      setError("Format sampul harus JPEG, PNG, atau WebP.");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setError("Ukuran gambar sampul maksimal 5 MB.");
      return;
    }
    setError(null);
    setCoverFile(file);
    setCoverUrl(URL.createObjectURL(file));
  };

  const resolveCoverUrl = async () => {
    if (coverFile && firebaseUser) {
      return uploadWorkCover(firebaseUser.uid, coverFile);
    }
    return coverUrl;
  };

  const handleSaveDraft = async () => {
    if (!firebaseUser) return;
    setError(null);
    setSuccess(null);
    const parsed = workDraftSchema.safeParse({
      title,
      category,
      excerpt: excerpt || undefined,
      content,
      copyrightNote: copyrightNote || undefined,
    });
    if (!parsed.success) {
      const first = Object.values(parsed.error.flatten().fieldErrors)[0]?.[0];
      setError(first ?? "Periksa kembali isian karya Anda.");
      return;
    }

    setBusy("draft");
    try {
      const uploadedCover = await resolveCoverUrl();
      const saved = await saveWorkDraft({
        workId: originalWork?.workId,
        authorId: firebaseUser.uid,
        authorName: member?.fullName ?? profile?.displayName ?? firebaseUser.email ?? "Penulis",
        authorPenName: member?.penName ?? null,
        authorMemberNumber: member?.memberNumber ?? null,
        title: parsed.data.title,
        category: parsed.data.category,
        excerpt: parsed.data.excerpt,
        content: parsed.data.content,
        coverImageUrl: uploadedCover,
        copyrightNote: parsed.data.copyrightNote,
        appealNote: appealNote || null,
        revisionOfWorkId: originalWork?.revisionOfWorkId ?? null,
      });
      setOriginalWork(saved);
      setCoverFile(null);
      setSuccess("Draft karya berhasil disimpan.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal menyimpan draft.");
    } finally {
      setBusy(null);
    }
  };

  const handleSubmitForModeration = async () => {
    if (!firebaseUser) return;
    setError(null);
    setSuccess(null);
    const parsed = workDraftSchema.safeParse({
      title,
      category,
      excerpt: excerpt || undefined,
      content,
      copyrightNote: copyrightNote || undefined,
    });
    if (!parsed.success) {
      const first = Object.values(parsed.error.flatten().fieldErrors)[0]?.[0];
      setError(first ?? "Periksa kembali isian karya Anda.");
      return;
    }

    const confirmed = window.confirm(
      "Kirim dan terbitkan karya ini sekarang?"
    );
    if (!confirmed) return;

    setBusy("submit");
    try {
      const uploadedCover = await resolveCoverUrl();
      const result = await submitWorkForModeration({
        workId: originalWork?.workId,
        authorId: firebaseUser.uid,
        authorName: member?.fullName ?? profile?.displayName ?? firebaseUser.email ?? "Penulis",
        authorPenName: member?.penName ?? null,
        authorMemberNumber: member?.memberNumber ?? null,
        title: parsed.data.title,
        category: parsed.data.category,
        excerpt: parsed.data.excerpt,
        content: parsed.data.content,
        coverImageUrl: uploadedCover,
        copyrightNote: parsed.data.copyrightNote,
        appealNote: appealNote || null,
        revisionOfWorkId: originalWork?.revisionOfWorkId ?? null,
      });

      if (result.finalStatus === "PUBLISHED") {
        router.replace(`/karya/${result.workId}`);
      } else {
        router.replace("/portal/karya");
      }
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Gagal mengirim karya untuk moderasi."
      );
      setBusy(null);
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6">
        <LoadingState label="Memuat editor karya..." />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl space-y-4 px-3.5 py-4 sm:space-y-6 sm:px-6 sm:py-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/portal/karya"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-navy-800 hover:underline underline-offset-4"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Kembali ke Karya Saya
        </Link>

        <Button
          variant="outline"
          size="sm"
          onClick={() => setPreviewMode((p) => !p)}
        >
          <Eye className="h-4 w-4" aria-hidden="true" />
          {previewMode ? "Mode Tulis" : "Pratinjau Baca"}
        </Button>
      </div>

      <div>
        <p className="text-[11px] font-extrabold tracking-[0.12em] text-navy-800 uppercase">
          Studio Menulis
        </p>
        <h1 className="mt-1 text-xl font-extrabold text-ink sm:text-3xl">
          {originalWork ? "Edit Karya" : "Tulis Karya Baru"}
        </h1>
      </div>

      <Alert variant="info" title="Ketentuan Publikasi Karya">
        <span className="inline-flex items-center gap-1">
          <Lock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          Naskah Anda akan diperiksa secara singkat sebelum terbit tanpa
          mengubah gaya bahasa atau nilai sastra Anda.
        </span>
      </Alert>

      {busy === "submit" ? (
        <div
          role="status"
          aria-live="polite"
          className="flex items-center gap-2.5 rounded-xl border border-[#b7d3ec] bg-[#eef5fc] px-4 py-3 text-sm font-semibold text-[#0756a8]"
        >
          <Loader2 className="h-4 w-4 shrink-0 animate-spin" aria-hidden="true" />
          <span>Tunggu sebentar, sedang memproses naskah Anda...</span>
        </div>
      ) : null}

      {error ? <Alert variant="error">{error}</Alert> : null}
      {success ? <Alert variant="success">{success}</Alert> : null}

      {previewMode ? (
        <Card>
          <CardContent className="p-6 sm:p-10">
            <p className="text-xs font-semibold text-navy-800 uppercase">
              {WORK_CATEGORY_LABELS[category]}
            </p>
            <h2 className="mt-1 text-xl font-extrabold text-ink sm:mt-2 sm:text-3xl">
              {title || "Tanpa Judul"}
            </h2>
            <div className="reading-prose mt-6 whitespace-pre-line">
              {content || "Belum ada isi tulisan."}
            </div>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardContent className="space-y-5 p-6 sm:p-8">
            <Input
              label="Judul Karya"
              placeholder="Tuliskan judul karya Anda"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label
                  htmlFor="work-category"
                  className="block text-sm font-medium text-ink"
                >
                  Kategori
                </label>
                <select
                  id="work-category"
                  value={category}
                  onChange={(e) => setCategory(e.target.value as WorkCategory)}
                  className="flex h-11 w-full rounded-lg border border-border-strong bg-surface px-3 text-sm focus-visible:outline-2 focus-visible:outline-navy-700"
                >
                  {WORK_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {WORK_CATEGORY_LABELS[cat]}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <span className="block text-sm font-medium text-ink">
                  Gambar Sampul (opsional, maks 5 MB)
                </span>
                <label className="inline-flex h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-lg border border-border-strong bg-surface px-4 text-xs font-medium text-navy-900 hover:bg-navy-50">
                  <Upload className="h-4 w-4" aria-hidden="true" />
                  {coverUrl ? "Ganti Sampul" : "Unggah Sampul"}
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={handleCoverChange}
                    className="sr-only"
                  />
                </label>
              </div>
            </div>

            <Input
              label="Ringkasan Singkat / Excerpt (opsional)"
              placeholder="Satu atau dua kalimat pengantar karya"
              value={excerpt}
              onChange={(e) => setExcerpt(e.target.value)}
            />

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label
                  htmlFor="work-content"
                  className="block text-sm font-medium text-ink"
                >
                  Isi Karya
                </label>
                <span className="font-mono text-xs text-ink-muted">
                  {wordCount} kata &bull; {content.length} karakter
                </span>
              </div>
              <textarea
                id="work-content"
                rows={14}
                value={content}
                onChange={(e) => setContent(e.target.value)}
                placeholder="Mulai menuliskan karya Anda di sini..."
                className="w-full rounded-lg border border-border-strong bg-paper p-4 font-serif text-lg leading-relaxed text-ink placeholder:text-ink-muted/60 focus-visible:outline-2 focus-visible:outline-navy-700"
              />
            </div>

            <Input
              label="Catatan Hak Cipta (opsional)"
              placeholder={`Contoh: © ${new Date().getFullYear()} Nama Pena`}
              value={copyrightNote}
              onChange={(e) => setCopyrightNote(e.target.value)}
            />

            {originalWork &&
            (originalWork.status === "NEEDS_REVISION" ||
              originalWork.status === "REJECTED") ? (
              <div className="space-y-1.5">
                <label
                  htmlFor="appeal-note"
                  className="block text-sm font-medium text-ink"
                >
                  Catatan Revisi / Banding untuk Editor (opsional)
                </label>
                <textarea
                  id="appeal-note"
                  rows={2}
                  value={appealNote}
                  onChange={(e) => setAppealNote(e.target.value)}
                  placeholder="Jelaskan konteks sastra atau perbaikan yang telah dilakukan."
                  className="w-full rounded-lg border border-border-strong bg-surface p-3 text-sm focus-visible:outline-2 focus-visible:outline-navy-700"
                />
              </div>
            ) : null}

            <div className="flex flex-wrap justify-end gap-3 border-t border-border pt-5">
              <Button
                variant="outline"
                disabled={busy !== null}
                onClick={handleSaveDraft}
              >
                {busy === "draft" ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Save className="h-4 w-4" aria-hidden="true" />
                )}
                Simpan Draft
              </Button>
              <Button
                variant="primary"
                disabled={busy !== null}
                onClick={handleSubmitForModeration}
              >
                {busy === "submit" ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    Tunggu sebentar...
                  </>
                ) : (
                  <>
                    <Send className="h-4 w-4" aria-hidden="true" />
                    Kirim &amp; Terbitkan Karya
                  </>
                )}
              </Button>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

export default function TulisKaryaPage() {
  return (
    <ProtectedRoute>
      <React.Suspense
        fallback={
          <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6">
            <LoadingState label="Memuat editor karya..." />
          </div>
        }
      >
        <TulisKaryaInner />
      </React.Suspense>
    </ProtectedRoute>
  );
}
