import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  setDoc,
} from "firebase/firestore";
import { getFirebaseDb } from "@/lib/firebase/client";
import { COLLECTIONS } from "@/lib/firebase/collections";

export type InlineImagePreset = "avatar" | "face" | "cover" | "archiveImage";
export type StoredDocumentVisibility = "PUBLIC" | "AUTHENTICATED" | "INTERNAL";

const IMAGE_PRESETS: Record<
  InlineImagePreset,
  { maxDim: number; maxChars: number }
> = {
  avatar: { maxDim: 420, maxChars: 160_000 },
  face: { maxDim: 480, maxChars: 180_000 },
  cover: { maxDim: 960, maxChars: 260_000 },
  archiveImage: { maxDim: 1120, maxChars: 340_000 },
};

const MAX_PDF_BYTES = 5 * 1024 * 1024; // 5 MB (aman di paket Spark tanpa Storage)
const CHUNK_SIZE = 450_000; // karakter per dokumen subkoleksi (~450 KB < 1 MiB)
const INTERNAL_FILE_PREFIX = "satupena-file://";

function readAsDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        resolve(reader.result);
      } else {
        reject(new Error("Gagal membaca berkas gambar."));
      }
    };
    reader.onerror = () => reject(new Error("Gagal membaca berkas."));
    reader.readAsDataURL(blob);
  });
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Berkas gambar tidak dapat diproses."));
    img.src = src;
  });
}

function renderScaledJpeg(
  img: HTMLImageElement,
  maxDim: number,
  maxChars: number
): string {
  const natW = img.naturalWidth || img.width || 640;
  const natH = img.naturalHeight || img.height || 640;
  const scale = Math.min(1, maxDim / Math.max(natW, natH));
  const targetW = Math.max(1, Math.round(natW * scale));
  const targetH = Math.max(1, Math.round(natH * scale));

  const canvas = document.createElement("canvas");
  canvas.width = targetW;
  canvas.height = targetH;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Perangkat tidak mendukung pemrosesan gambar.");
  }

  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, targetW, targetH);
  ctx.drawImage(img, 0, 0, targetW, targetH);

  const qualities = [0.82, 0.72, 0.62, 0.52, 0.42];
  for (const q of qualities) {
    const dataUrl = canvas.toDataURL("image/jpeg", q);
    if (dataUrl.length <= maxChars) {
      return dataUrl;
    }
  }

  // Tahap kompresi kedua bila foto awal sangat padat detail
  const smallerW = Math.max(1, Math.round(targetW * 0.75));
  const smallerH = Math.max(1, Math.round(targetH * 0.75));
  canvas.width = smallerW;
  canvas.height = smallerH;
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, smallerW, smallerH);
  ctx.drawImage(img, 0, 0, smallerW, smallerH);

  const finalUrl = canvas.toDataURL("image/jpeg", 0.52);
  if (finalUrl.length > maxChars * 1.4) {
    throw new Error("Ukuran gambar terlalu besar. Silakan pilih gambar lain.");
  }
  return finalUrl;
}

/**
 * Mengompresi gambar dan mengemasnya secara ringkas agar dapat langsung disimpan
 * tanpa memerlukan layanan penyimpanan eksternal berbayar.
 */
export async function encodeImageInline(
  fileOrBlob: Blob,
  preset: InlineImagePreset
): Promise<string> {
  const cfg = IMAGE_PRESETS[preset];
  const objectUrl = URL.createObjectURL(fileOrBlob);
  try {
    const img = await loadImage(objectUrl);
    return renderScaledJpeg(img, cfg.maxDim, cfg.maxChars);
  } catch {
    // Fallback jika pemrosesan kanvas gagal namun ukuran asli masih aman
    if (fileOrBlob.size <= 350 * 1024) {
      return readAsDataUrl(fileOrBlob);
    }
    throw new Error("Gagal memproses gambar. Gunakan berkas JPEG/PNG yang lebih kecil.");
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

/**
 * Menyimpan berkas PDF (maks 5 MB) secara terpecah di koleksi satupena_file_chunks
 * sehingga tetap berjalan penuh di paket gratis Firebase Spark.
 */
export async function storePdfDocument(
  file: File,
  visibility: StoredDocumentVisibility
): Promise<string> {
  if (file.type !== "application/pdf") {
    throw new Error("Berkas buku/dokumen harus berformat PDF.");
  }
  if (file.size > MAX_PDF_BYTES) {
    throw new Error("Ukuran berkas PDF maksimal 5 MB.");
  }
  const db = getFirebaseDb();
  if (!db) {
    throw new Error("Koneksi database belum tersedia.");
  }

  const dataUrl = await readAsDataUrl(file);
  const commaIdx = dataUrl.indexOf(",");
  const payload = commaIdx >= 0 ? dataUrl.slice(commaIdx + 1) : dataUrl;
  if (!payload) {
    throw new Error("Isi berkas PDF tidak dapat dibaca.");
  }

  const totalChunks = Math.ceil(payload.length / CHUNK_SIZE);
  const fileRef = doc(collection(db, COLLECTIONS.fileChunks));
  const fileId = fileRef.id;
  const now = new Date().toISOString();

  await setDoc(fileRef, {
    fileId,
    fileName: file.name.replace(/[^a-zA-Z0-9._ -]/g, "_").slice(0, 120),
    mimeType: "application/pdf",
    sizeBytes: file.size,
    chunkCount: totalChunks,
    visibility,
    createdAt: now,
  });

  for (let i = 0; i < totalChunks; i += 1) {
    const start = i * CHUNK_SIZE;
    const chunkData = payload.slice(start, start + CHUNK_SIZE);
    const chunkId = String(i).padStart(4, "0");
    await setDoc(doc(db, COLLECTIONS.fileChunks, fileId, "chunks", chunkId), {
      index: i,
      data: chunkData,
    });
  }

  return `${INTERNAL_FILE_PREFIX}${fileId}`;
}

export async function deleteStoredDocumentIfInternal(
  fileUrl?: string | null
): Promise<void> {
  if (!fileUrl || !fileUrl.startsWith(INTERNAL_FILE_PREFIX)) return;
  const db = getFirebaseDb();
  if (!db) return;
  const fileId = fileUrl.slice(INTERNAL_FILE_PREFIX.length).trim();
  if (!fileId) return;

  try {
    const chunksSnap = await getDocs(
      collection(db, COLLECTIONS.fileChunks, fileId, "chunks")
    );
    await Promise.all(chunksSnap.docs.map((d) => deleteDoc(d.ref)));
    await deleteDoc(doc(db, COLLECTIONS.fileChunks, fileId));
  } catch {
    // Best-effort cleanup
  }
}

function binaryStringToBlob(rawBinary: string, mimeType: string): Blob {
  const bytes = new Uint8Array(rawBinary.length);
  for (let i = 0; i < rawBinary.length; i += 1) {
    bytes[i] = rawBinary.charCodeAt(i);
  }
  return new Blob([bytes], { type: mimeType });
}

function triggerDownload(objectUrl: string, fileName: string): void {
  const safeName = fileName.replace(/[<>:"/\\|?*]+/g, "_").trim() || "dokumen-satupena.pdf";
  const link = document.createElement("a");
  link.href = objectUrl;
  link.download = safeName;
  link.rel = "noopener";
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

/**
 * Membuka atau mengunduh dokumen baik tautan eksternal, data URL, maupun berkas
 * terkelola satupena-file://.
 */
export async function openStoredDocument(
  fileUrl: string,
  fileName = "dokumen-satupena.pdf",
  mode: "open" | "download" = "open"
): Promise<void> {
  if (!fileUrl) {
    throw new Error("Tautan dokumen tidak tersedia.");
  }

  let objectUrl: string | null = null;
  if (fileUrl.startsWith(INTERNAL_FILE_PREFIX)) {
    const db = getFirebaseDb();
    if (!db) throw new Error("Koneksi database belum tersedia.");
    const fileId = fileUrl.slice(INTERNAL_FILE_PREFIX.length).trim();
    const metaSnap = await getDoc(doc(db, COLLECTIONS.fileChunks, fileId));
    if (!metaSnap.exists()) {
      throw new Error("Berkas dokumen tidak ditemukan atau telah dihapus.");
    }
    const meta = metaSnap.data() as { mimeType?: string; fileName?: string };
    const chunksSnap = await getDocs(
      collection(db, COLLECTIONS.fileChunks, fileId, "chunks")
    );
    const ordered = chunksSnap.docs
      .map((d) => d.data() as { index?: number; data?: string })
      .sort((a, b) => (a.index ?? 0) - (b.index ?? 0));
    const joined = ordered.map((c) => c.data ?? "").join("");
    if (!joined) {
      throw new Error("Isi berkas dokumen kosong atau rusak.");
    }
    const blob = binaryStringToBlob(
      atob(joined),
      meta.mimeType || "application/pdf"
    );
    objectUrl = URL.createObjectURL(blob);
    const resolvedName = fileName || meta.fileName || "dokumen-satupena.pdf";

    if (mode === "download") {
      triggerDownload(objectUrl, resolvedName);
    } else {
      const win = window.open(objectUrl, "_blank", "noopener,noreferrer");
      if (!win) {
        triggerDownload(objectUrl, resolvedName);
      }
    }
    setTimeout(() => {
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    }, 60_000);
    return;
  }

  if (fileUrl.startsWith("data:")) {
    const commaIdx = fileUrl.indexOf(",");
    const header = commaIdx >= 0 ? fileUrl.slice(0, commaIdx) : "";
    const mimeMatch = header.match(/data:([^;]+)/);
    const mime = mimeMatch?.[1] || "application/octet-stream";
    const encoded = commaIdx >= 0 ? fileUrl.slice(commaIdx + 1) : "";
    const blob = binaryStringToBlob(atob(encoded), mime);
    objectUrl = URL.createObjectURL(blob);
    if (mode === "download") {
      triggerDownload(objectUrl, fileName);
    } else {
      const win = window.open(objectUrl, "_blank", "noopener,noreferrer");
      if (!win) {
        triggerDownload(objectUrl, fileName);
      }
    }
    setTimeout(() => {
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    }, 60_000);
    return;
  }

  if (mode === "download") {
    triggerDownload(fileUrl, fileName);
  } else {
    window.open(fileUrl, "_blank", "noopener,noreferrer");
  }
}
