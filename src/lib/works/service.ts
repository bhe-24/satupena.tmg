import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  setDoc,
  updateDoc,
  where,
} from "firebase/firestore";
import { getFirebaseDb } from "@/lib/firebase/client";
import { encodeImageInline } from "@/lib/media/inlineMedia";
import { COLLECTIONS } from "@/lib/firebase/collections";
import {
  buildAutomaticCopyrightNote,
  sanitizeWorkHtml,
  stripHtmlToPlainText,
} from "@/lib/works/richText";
import type {
  AiModerationResult,
  PendingWorkVaultDoc,
  UserRole,
  WorkCategory,
  WorkDoc,
} from "@/types/database";

const MAX_COVER_BYTES = 5 * 1024 * 1024;
const ALLOWED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];

function isPermissionDeniedError(err: unknown): boolean {
  if (!err || typeof err !== "object") return false;
  const code = "code" in err ? String((err as { code?: unknown }).code ?? "") : "";
  const msg = "message" in err ? String((err as { message?: unknown }).message ?? "") : "";
  return (
    code === "permission-denied" ||
    /missing or insufficient permissions/i.test(msg)
  );
}

function slugifyTitle(title: string): string {
  return title
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, "")
    .trim()
    .replace(/\s+/g, "-")
    .slice(0, 80);
}

export async function uploadWorkCover(
  _uid: string,
  file: File
): Promise<string> {
  if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
    throw new Error("Format sampul harus JPEG, PNG, atau WebP.");
  }
  if (file.size > MAX_COVER_BYTES) {
    throw new Error("Ukuran gambar sampul maksimal 5 MB.");
  }
  return encodeImageInline(file, "cover");
}

export async function listMyWorks(authorId: string): Promise<WorkDoc[]> {
  const db = getFirebaseDb();
  if (!db) return [];
  try {
    const snap = await getDocs(
      query(
        collection(db, COLLECTIONS.works),
        where("authorId", "==", authorId),
        limit(100)
      )
    );
    return snap.docs
      .map((d) => ({ ...(d.data() as WorkDoc), workId: d.id }))
      .sort((a, b) => (b.updatedAt ?? "").localeCompare(a.updatedAt ?? ""));
  } catch (err) {
    if (!isPermissionDeniedError(err)) throw err;
    // Fallback jika aturan Firestore produksi belum memperbolehkan baca status PENDING milik sendiri
    const fallbackSnap = await getDocs(
      query(
        collection(db, COLLECTIONS.works),
        where("authorId", "==", authorId),
        where("status", "in", ["DRAFT", "PUBLISHED", "NEEDS_REVISION", "REJECTED"]),
        limit(100)
      )
    );
    return fallbackSnap.docs
      .map((d) => ({ ...(d.data() as WorkDoc), workId: d.id }))
      .sort((a, b) => (b.updatedAt ?? "").localeCompare(a.updatedAt ?? ""));
  }
}

export async function getEditableWorkForAuthor(
  workId: string,
  authorId: string
): Promise<WorkDoc | null> {
  const db = getFirebaseDb();
  if (!db) return null;
  const snap = await getDoc(doc(db, COLLECTIONS.works, workId));
  if (!snap.exists()) return null;
  const work = { ...(snap.data() as WorkDoc), workId: snap.id };
  // Ketentuan wajib: karya PENDING terkunci dan tidak boleh dibuka pemilik
  if (work.authorId !== authorId || work.status === "PENDING") {
    return null;
  }
  return work;
}

export async function deleteDraftWork(workId: string): Promise<void> {
  const db = getFirebaseDb();
  if (!db) throw new Error("Firebase belum tersedia.");
  await deleteDoc(doc(db, COLLECTIONS.works, workId));
}

export async function saveWorkDraft(params: {
  workId?: string;
  authorId: string;
  authorName: string;
  authorPenName?: string | null;
  authorMemberNumber?: string | null;
  title: string;
  category: WorkCategory;
  excerpt?: string;
  content: string;
  coverImageUrl?: string | null;
  copyrightNote?: string;
  appealNote?: string | null;
  revisionOfWorkId?: string | null;
}): Promise<WorkDoc> {
  const db = getFirebaseDb();
  if (!db) throw new Error("Konfigurasi Firebase belum tersedia.");
  const now = new Date().toISOString();
  const docRef = params.workId
    ? doc(db, COLLECTIONS.works, params.workId)
    : doc(collection(db, COLLECTIONS.works));

  const safeContent = sanitizeWorkHtml(params.content);
  const plainText = stripHtmlToPlainText(safeContent);
  const authorDisplay = params.authorPenName || params.authorName;

  const payload: WorkDoc = {
    workId: docRef.id,
    authorId: params.authorId,
    authorName: params.authorName,
    authorPenName: params.authorPenName ?? null,
    authorMemberNumber: params.authorMemberNumber ?? null,
    title: params.title,
    slug: slugifyTitle(params.title) || docRef.id,
    category: params.category,
    excerpt: params.excerpt?.trim() || plainText.slice(0, 180).trim(),
    content: safeContent,
    coverImageUrl: params.coverImageUrl ?? null,
    copyrightNote: buildAutomaticCopyrightNote(authorDisplay, now),
    status: "DRAFT",
    isFeatured: false,
    readCount: 0,
    appealNote: params.appealNote ?? null,
    revisionOfWorkId: params.revisionOfWorkId ?? null,
    submittedAt: null,
    publishedAt: null,
    createdAt: now,
    updatedAt: now,
  };

  await setDoc(docRef, payload, { merge: true });
  return payload;
}

export async function createRevisionDraftFromPublished(
  original: WorkDoc
): Promise<WorkDoc> {
  return saveWorkDraft({
    authorId: original.authorId,
    authorName: original.authorName,
    authorPenName: original.authorPenName,
    authorMemberNumber: original.authorMemberNumber,
    title: original.title,
    category: original.category,
    excerpt: original.excerpt,
    content: original.content,
    coverImageUrl: original.coverImageUrl,
    copyrightNote: original.copyrightNote,
    revisionOfWorkId: original.workId,
  });
}

export interface SubmitModerationResult {
  workId: string;
  finalStatus: "PUBLISHED" | "PENDING";
  aiAvailable: boolean;
  aiModerationResult: AiModerationResult;
  blockedByFirestoreRules?: boolean;
}

export async function submitWorkForModeration(params: {
  workId?: string;
  authorId: string;
  authorName: string;
  authorPenName?: string | null;
  authorMemberNumber?: string | null;
  title: string;
  category: WorkCategory;
  excerpt?: string;
  content: string;
  coverImageUrl?: string | null;
  copyrightNote?: string;
  appealNote?: string | null;
  revisionOfWorkId?: string | null;
}): Promise<SubmitModerationResult> {
  const db = getFirebaseDb();
  if (!db) throw new Error("Konfigurasi Firebase belum tersedia.");

  const now = new Date().toISOString();
  const safeContent = sanitizeWorkHtml(params.content);
  const plainText = stripHtmlToPlainText(safeContent);
  const authorDisplay = params.authorPenName || params.authorName;
  const autoCopyright = buildAutomaticCopyrightNote(authorDisplay, now);
  const excerptText = params.excerpt?.trim() || plainText.slice(0, 180).trim();

  const targetWorkId = params.workId || doc(collection(db, COLLECTIONS.works)).id;
  const docRef = doc(db, COLLECTIONS.works, targetWorkId);

  // 1. Jalankan pemeriksaan keselamatan konten di server TERLEBIH DAHULU (sebelum menulis Firestore)
  let decision: "AUTO_PUBLISH" | "QUEUE_EDITOR" = "QUEUE_EDITOR";
  let aiAvailable = false;
  let aiModerationResult: AiModerationResult = {
    flagged: true,
    categories: ["MANUAL_REVIEW_REQUIRED"],
    confidence: 0,
    summary: "Naskah diterima dan menunggu peninjauan singkat dari redaksi.",
    model: process.env.NEXT_PUBLIC_AI_MODERATION_MODEL || "server-moderation",
    analyzedAt: now,
  };

  try {
    const res = await fetch("/api/works/moderate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        workId: targetWorkId,
        title: params.title,
        category: params.category,
        content: plainText || safeContent,
      }),
    });
    if (res.ok) {
      const json = (await res.json()) as {
        aiAvailable: boolean;
        decision: "AUTO_PUBLISH" | "QUEUE_EDITOR";
        aiModerationResult: AiModerationResult;
      };
      aiAvailable = json.aiAvailable;
      decision = json.decision;
      aiModerationResult = json.aiModerationResult;
    }
  } catch {
    decision = "QUEUE_EDITOR";
  }

  const writePendingSafely = async (): Promise<string> => {
    let vaultId = targetWorkId;
    const buildVault = (id: string): PendingWorkVaultDoc => ({
      workId: id,
      authorId: params.authorId,
      title: params.title,
      category: params.category,
      content: safeContent,
      coverImageUrl: params.coverImageUrl ?? null,
      lockedAt: now,
      aiModerationResult,
    });

    try {
      await setDoc(doc(db, COLLECTIONS.pendingWorkVault, vaultId), buildVault(vaultId));
    } catch (vaultErr) {
      if (!isPermissionDeniedError(vaultErr)) throw vaultErr;
      // Aturan lama mungkin menolak update pada ID vault yang sama saat kirim ulang
      vaultId = doc(collection(db, COLLECTIONS.works)).id;
      await setDoc(doc(db, COLLECTIONS.pendingWorkVault, vaultId), buildVault(vaultId));
    }

    const pendingPayload: WorkDoc = {
      workId: vaultId,
      authorId: params.authorId,
      authorName: params.authorName,
      authorPenName: params.authorPenName ?? null,
      authorMemberNumber: params.authorMemberNumber ?? null,
      title: params.title,
      slug: slugifyTitle(params.title) || vaultId,
      category: params.category,
      excerpt: excerptText,
      content: "", // Terkunci di pendingWorkVault selama status PENDING
      coverImageUrl: params.coverImageUrl ?? null,
      copyrightNote: autoCopyright,
      status: "PENDING",
      isFeatured: false,
      readCount: 0,
      appealNote: params.appealNote ?? null,
      revisionOfWorkId: params.revisionOfWorkId ?? null,
      aiModerationResult,
      submittedAt: now,
      publishedAt: null,
      createdAt: now,
      updatedAt: now,
    };

    await setDoc(doc(db, COLLECTIONS.works, vaultId), pendingPayload, { merge: true });
    return vaultId;
  };

  let blockedByFirestoreRules = false;

  // 2. Jika aman -> langsung SATU kali setDoc sebagai PUBLISHED (dengan retry 2 langkah untuk akun Admin/Editor di rules lama)
  if (decision === "AUTO_PUBLISH") {
    const publishedPayload: WorkDoc = {
      workId: targetWorkId,
      authorId: params.authorId,
      authorName: params.authorName,
      authorPenName: params.authorPenName ?? null,
      authorMemberNumber: params.authorMemberNumber ?? null,
      title: params.title,
      slug: slugifyTitle(params.title) || targetWorkId,
      category: params.category,
      excerpt: excerptText,
      content: safeContent,
      coverImageUrl: params.coverImageUrl ?? null,
      copyrightNote: autoCopyright,
      status: "PUBLISHED",
      isFeatured: false,
      readCount: 0,
      appealNote: params.appealNote ?? null,
      revisionOfWorkId: params.revisionOfWorkId ?? null,
      aiModerationResult,
      submittedAt: now,
      publishedAt: now,
      createdAt: now,
      updatedAt: now,
    };

    let publishedOk = false;
    try {
      await setDoc(docRef, publishedPayload, { merge: true });
      publishedOk = true;
    } catch (pubErr) {
      if (!isPermissionDeniedError(pubErr)) throw pubErr;
      // Attempt 2: pada rules lama, akun Admin/Editor boleh create DRAFT lalu update ke PUBLISHED
      try {
        await setDoc(
          docRef,
          { ...publishedPayload, status: "DRAFT", publishedAt: null },
          { merge: true }
        );
        await updateDoc(docRef, {
          status: "PUBLISHED",
          publishedAt: now,
          updatedAt: now,
        });
        publishedOk = true;
      } catch (twoStepErr) {
        if (!isPermissionDeniedError(twoStepErr)) throw twoStepErr;
        blockedByFirestoreRules = true;
      }
    }

    if (publishedOk) {
      try {
        await addDoc(collection(db, COLLECTIONS.notifications), {
          recipientId: params.authorId,
          title: "Karya Berhasil Diterbitkan",
          message: `Karya "${params.title}" aman dan langsung diterbitkan di Ruang Karya.`,
          type: "WORK_PUBLISHED",
          readStatus: false,
          relatedPath: `/karya/${targetWorkId}`,
          createdAt: now,
        });
      } catch {
        // Best-effort bila aturan notifikasi masih admin-only
      }

      return {
        workId: targetWorkId,
        finalStatus: "PUBLISHED",
        aiAvailable,
        aiModerationResult,
      };
    }
  }

  // 3. Antrean tinjauan redaksi (satu kali setDoc PENDING beserta hasil pemeriksaan)
  const finalWorkId = await writePendingSafely();

  try {
    await addDoc(collection(db, COLLECTIONS.notifications), {
      recipientId: params.authorId,
      title: "Karya Sedang Ditinjau",
      message: `Karya "${params.title}" sedang ditinjau singkat oleh redaksi.`,
      type: "WORK_PENDING_REVIEW",
      readStatus: false,
      relatedPath: "/portal/karya",
      createdAt: now,
    });
  } catch {
    // Best-effort bila aturan notifikasi masih admin-only
  }

  return {
    workId: finalWorkId,
    finalStatus: "PENDING",
    aiAvailable,
    aiModerationResult,
    ...(blockedByFirestoreRules ? { blockedByFirestoreRules: true } : {}),
  };
}

export interface PendingQueueItem {
  work: WorkDoc;
  vault: PendingWorkVaultDoc | null;
}

export async function listPendingModerationQueue(): Promise<
  PendingQueueItem[]
> {
  const db = getFirebaseDb();
  if (!db) return [];
  const snap = await getDocs(
    query(
      collection(db, COLLECTIONS.works),
      where("status", "==", "PENDING"),
      limit(100)
    )
  );
  const works = snap.docs.map((d) => ({
    ...(d.data() as WorkDoc),
    workId: d.id,
  }));

  return Promise.all(
    works.map(async (work) => {
      try {
        const vSnap = await getDoc(
          doc(db, COLLECTIONS.pendingWorkVault, work.workId)
        );
        return {
          work,
          vault: vSnap.exists() ? (vSnap.data() as PendingWorkVaultDoc) : null,
        };
      } catch {
        return { work, vault: null };
      }
    })
  );
}

export async function editorReviewWork(params: {
  work: WorkDoc;
  vault: PendingWorkVaultDoc | null;
  decision: "APPROVED" | "NEEDS_REVISION" | "REJECTED";
  notes: string;
  editorUid: string;
  editorRole?: UserRole;
}): Promise<void> {
  const db = getFirebaseDb();
  if (!db) throw new Error("Firebase belum tersedia.");
  const now = new Date().toISOString();
  const restoredContent = sanitizeWorkHtml(
    params.vault?.content ?? params.work.content
  );
  const plainRestored = stripHtmlToPlainText(restoredContent);
  const existingNote = params.work.copyrightNote ?? "";
  const copyrightNote = /undang-undang/i.test(existingNote)
    ? existingNote
    : buildAutomaticCopyrightNote(
        params.work.authorPenName || params.work.authorName,
        now
      );

  if (params.decision === "APPROVED") {
    await updateDoc(doc(db, COLLECTIONS.works, params.work.workId), {
      content: restoredContent,
      excerpt: params.work.excerpt || plainRestored.slice(0, 180).trim(),
      copyrightNote,
      status: "PUBLISHED",
      editorReview: {
        reviewedBy: params.editorUid,
        decision: "APPROVED",
        notes: params.notes,
        reviewedAt: now,
      },
      publishedAt: now,
      updatedAt: now,
    });
    await deleteDoc(doc(db, COLLECTIONS.pendingWorkVault, params.work.workId)).catch(
      () => {}
    );
  } else {
    const nextStatus =
      params.decision === "NEEDS_REVISION" ? "NEEDS_REVISION" : "REJECTED";
    await updateDoc(doc(db, COLLECTIONS.works, params.work.workId), {
      content: restoredContent,
      copyrightNote,
      status: nextStatus,
      editorReview: {
        reviewedBy: params.editorUid,
        decision: params.decision,
        notes: params.notes,
        reviewedAt: now,
      },
      updatedAt: now,
    });
    await deleteDoc(doc(db, COLLECTIONS.pendingWorkVault, params.work.workId)).catch(
      () => {}
    );
  }

  try {
    await addDoc(collection(db, COLLECTIONS.notifications), {
      recipientId: params.work.authorId,
      title:
        params.decision === "APPROVED"
          ? "Karya Disetujui Editor"
          : params.decision === "NEEDS_REVISION"
            ? "Karya Membutuhkan Revisi"
            : "Karya Belum Dapat Diterbitkan",
      message:
        params.notes ||
        `Keputusan pemeriksaan editor untuk "${params.work.title}": ${params.decision}.`,
      type:
        params.decision === "APPROVED"
          ? "WORK_PUBLISHED"
          : params.decision === "NEEDS_REVISION"
            ? "WORK_NEEDS_REVISION"
            : "WORK_REJECTED",
      readStatus: false,
      relatedPath:
        params.decision === "APPROVED"
          ? `/karya/${params.work.workId}`
          : "/portal/karya",
      createdAt: now,
    });
  } catch {
    // Best-effort
  }

  try {
    await addDoc(collection(db, COLLECTIONS.auditLogs), {
      actorId: params.editorUid,
      actorRole: params.editorRole,
      action: `EDITOR_REVIEW_${params.decision}`,
      target: params.work.workId,
      metadata: { title: params.work.title, notes: params.notes },
      timestamp: now,
    });
  } catch {
    // Best-effort
  }
}

export async function approveAllSafePendingWorks(
  items: PendingQueueItem[],
  actor: { uid: string; role?: UserRole }
): Promise<number> {
  const safeItems = items.filter(
    (item) => item.work.aiModerationResult && !item.work.aiModerationResult.flagged
  );
  let count = 0;
  for (const item of safeItems) {
    await editorReviewWork({
      work: item.work,
      vault: item.vault,
      decision: "APPROVED",
      notes: "Otomatis diterbitkan (naskah lolos pemeriksaan).",
      editorUid: actor.uid,
      editorRole: actor.role,
    });
    count += 1;
  }
  return count;
}
