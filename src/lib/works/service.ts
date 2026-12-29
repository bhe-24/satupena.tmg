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
import { getDownloadURL, ref, uploadBytes } from "firebase/storage";
import { getFirebaseDb, getFirebaseStorage } from "@/lib/firebase/client";
import { COLLECTIONS } from "@/lib/firebase/collections";
import type {
  AiModerationResult,
  PendingWorkVaultDoc,
  UserRole,
  WorkCategory,
  WorkDoc,
} from "@/types/database";

const MAX_COVER_BYTES = 5 * 1024 * 1024;
const ALLOWED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];

function slugifyTitle(title: string): string {
  return title
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, "")
    .trim()
    .replace(/\s+/g, "-")
    .slice(0, 80);
}

export async function uploadWorkCover(
  uid: string,
  file: File
): Promise<string> {
  if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
    throw new Error("Format sampul harus JPEG, PNG, atau WebP.");
  }
  if (file.size > MAX_COVER_BYTES) {
    throw new Error("Ukuran gambar sampul maksimal 5 MB.");
  }
  const storage = getFirebaseStorage();
  if (!storage) throw new Error("Firebase Storage belum tersedia.");
  const ext = file.type === "image/png" ? "png" : file.type === "image/webp" ? "webp" : "jpg";
  const storageRef = ref(storage, `covers/${uid}/work-${Date.now()}.${ext}`);
  await uploadBytes(storageRef, file, { contentType: file.type });
  return getDownloadURL(storageRef);
}

export async function listMyWorks(authorId: string): Promise<WorkDoc[]> {
  const db = getFirebaseDb();
  if (!db) return [];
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

  const payload: WorkDoc = {
    workId: docRef.id,
    authorId: params.authorId,
    authorName: params.authorName,
    authorPenName: params.authorPenName ?? null,
    authorMemberNumber: params.authorMemberNumber ?? null,
    title: params.title,
    slug: slugifyTitle(params.title) || docRef.id,
    category: params.category,
    excerpt: params.excerpt || params.content.slice(0, 180).trim(),
    content: params.content,
    coverImageUrl: params.coverImageUrl ?? null,
    copyrightNote:
      params.copyrightNote || `© ${new Date().getFullYear()} ${params.authorPenName || params.authorName}`,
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
  const docRef = params.workId
    ? doc(db, COLLECTIONS.works, params.workId)
    : doc(collection(db, COLLECTIONS.works));

  // 1. Kunci isi naskah di koleksi privat pendingWorkVault
  const vaultDoc: PendingWorkVaultDoc = {
    workId: docRef.id,
    authorId: params.authorId,
    title: params.title,
    category: params.category,
    content: params.content,
    coverImageUrl: params.coverImageUrl ?? null,
    lockedAt: now,
    aiModerationResult: null,
  };
  await setDoc(doc(db, COLLECTIONS.pendingWorkVault, docRef.id), vaultDoc);

  // 2. Kosongkan content di dokumen publik works & ubah status menjadi PENDING
  const lockedWork: WorkDoc = {
    workId: docRef.id,
    authorId: params.authorId,
    authorName: params.authorName,
    authorPenName: params.authorPenName ?? null,
    authorMemberNumber: params.authorMemberNumber ?? null,
    title: params.title,
    slug: slugifyTitle(params.title) || docRef.id,
    category: params.category,
    excerpt: params.excerpt || "",
    content: "", // Terkunci selama status PENDING
    coverImageUrl: params.coverImageUrl ?? null,
    copyrightNote:
      params.copyrightNote ||
      `© ${new Date().getFullYear()} ${params.authorPenName || params.authorName}`,
    status: "PENDING",
    isFeatured: false,
    readCount: 0,
    appealNote: params.appealNote ?? null,
    revisionOfWorkId: params.revisionOfWorkId ?? null,
    submittedAt: now,
    publishedAt: null,
    createdAt: now,
    updatedAt: now,
  };
  await setDoc(docRef, lockedWork, { merge: true });

  // 3. Panggil server-side AI Moderation API
  let decision: "AUTO_PUBLISH" | "QUEUE_EDITOR" = "QUEUE_EDITOR";
  let aiAvailable = false;
  let aiModerationResult: AiModerationResult = {
    flagged: true,
    categories: ["MANUAL_REVIEW_REQUIRED"],
    confidence: 0,
    summary: "Naskah masuk antrean pemeriksaan manual editor.",
    model: process.env.NEXT_PUBLIC_AI_MODERATION_MODEL || "server-moderation",
    analyzedAt: now,
  };

  try {
    const res = await fetch("/api/works/moderate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        workId: docRef.id,
        title: params.title,
        category: params.category,
        content: params.content,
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

  // 4. Terapkan hasil moderasi
  if (decision === "AUTO_PUBLISH") {
    await updateDoc(docRef, {
      content: params.content,
      excerpt: params.excerpt || params.content.slice(0, 180).trim(),
      status: "PUBLISHED",
      aiModerationResult,
      publishedAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });

    try {
      await addDoc(collection(db, COLLECTIONS.notifications), {
        recipientId: params.authorId,
        title: "Karya Berhasil Diterbitkan",
        message: `Karya "${params.title}" lolos pemeriksaan awal AI dan langsung dipublikasikan.`,
        type: "WORK_PUBLISHED",
        readStatus: false,
        relatedPath: `/karya/${docRef.id}`,
        createdAt: new Date().toISOString(),
      });
    } catch {
      // Abaikan bila aturan notifikasi server-only
    }

    return {
      workId: docRef.id,
      finalStatus: "PUBLISHED",
      aiAvailable,
      aiModerationResult,
    };
  }

  // Jika ditandai atau AI belum aktif -> tetap terkunci PENDING untuk pemeriksaan editor
  await updateDoc(docRef, {
    aiModerationResult,
    updatedAt: new Date().toISOString(),
  });

  try {
    await addDoc(collection(db, COLLECTIONS.notifications), {
      recipientId: params.authorId,
      title: "Karya Sedang Diperiksa",
      message: `Karya "${params.title}" telah masuk antrean pemeriksaan editor dan terkunci sementara.`,
      type: "WORK_PENDING_REVIEW",
      readStatus: false,
      relatedPath: "/portal/karya",
      createdAt: new Date().toISOString(),
    });
  } catch {
    // Abaikan bila aturan notifikasi server-only
  }

  return {
    workId: docRef.id,
    finalStatus: "PENDING",
    aiAvailable,
    aiModerationResult,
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
  const restoredContent = params.vault?.content ?? params.work.content;

  if (params.decision === "APPROVED") {
    await updateDoc(doc(db, COLLECTIONS.works, params.work.workId), {
      content: restoredContent,
      excerpt: params.work.excerpt || restoredContent.slice(0, 180).trim(),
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
