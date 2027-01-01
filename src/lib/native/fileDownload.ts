import { Capacitor } from "@capacitor/core";
import {
  notifyNativeDownloadProgress,
  requestNativeStoragePermission,
  saveFileToNativeDownloads,
} from "@/lib/native/satupenaNative";

export interface DownloadProgressInfo {
  percent: number;
  message: string;
}

export interface SavedFileResult {
  saved: boolean;
  fileName: string;
  locationLabel: string;
  usedNative: boolean;
  outdatedApk?: boolean;
}

export function createDownloadSessionId(): number {
  return 4100 + Math.floor(Math.random() * 899);
}

export function reportDownloadProgress(
  downloadId: number,
  title: string,
  percent: number,
  message: string,
  onProgress?: (info: DownloadProgressInfo) => void
): void {
  const clamped = Math.max(0, Math.min(100, Math.round(percent)));
  onProgress?.({ percent: clamped, message });
  if (Capacitor.isNativePlatform()) {
    void notifyNativeDownloadProgress({
      downloadId,
      title,
      message,
      progress: clamped,
    });
  }
}

function blobToEncodedPayload(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = String(reader.result ?? "");
      const commaIdx = result.indexOf(",");
      if (commaIdx === -1) {
        reject(new Error("Gagal menyiapkan data berkas untuk disimpan."));
        return;
      }
      resolve(result.slice(commaIdx + 1));
    };
    reader.onerror = () => reject(new Error("Gagal membaca berkas unduhan."));
    reader.readAsDataURL(blob);
  });
}

function triggerBrowserDownload(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  a.rel = "noopener";
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

export async function saveGeneratedBlob(params: {
  blob: Blob;
  fileName: string;
  mimeType: string;
  displayTitle: string;
  downloadId: number;
  onProgress?: (info: DownloadProgressInfo) => void;
}): Promise<SavedFileResult> {
  const safeFileName = params.fileName.replace(/[\\/:*?"<>|]/g, "-");

  if (Capacitor.isNativePlatform()) {
    // Minta izin penyimpanan bila belum aktif (tidak memblokir API 29+ MediaStore)
    await requestNativeStoragePermission().catch(() => null);

    reportDownloadProgress(
      params.downloadId,
      params.displayTitle,
      82,
      "Menyiapkan penyimpanan ponsel...",
      params.onProgress
    );

    const contentEncoded = await blobToEncodedPayload(params.blob);

    reportDownloadProgress(
      params.downloadId,
      params.displayTitle,
      86,
      "Mengirim berkas ke folder Download...",
      params.onProgress
    );

    const res = await saveFileToNativeDownloads({
      fileName: safeFileName,
      mimeType: params.mimeType,
      contentEncoded,
      downloadId: params.downloadId,
      displayTitle: params.displayTitle,
    });

    if (res.saved) {
      const locationLabel = res.relativePath || `Download/Satupena/${safeFileName}`;
      params.onProgress?.({
        percent: 100,
        message: `Tersimpan di ${locationLabel}`,
      });
      return {
        saved: true,
        fileName: res.fileName || safeFileName,
        locationLabel,
        usedNative: true,
      };
    }

    if (res.pluginMissing) {
      triggerBrowserDownload(params.blob, safeFileName);
      params.onProgress?.({
        percent: 100,
        message: "Diunduh melalui browser perangkat",
      });
      return {
        saved: true,
        fileName: safeFileName,
        locationLabel:
          "Unduhan browser (perbarui APK ke v1.2.3 agar tersimpan otomatis di Download/Satupena dengan notifikasi progres)",
        usedNative: false,
        outdatedApk: true,
      };
    }

    throw new Error(res.error || "Gagal menyimpan berkas ke penyimpanan HP.");
  }

  reportDownloadProgress(
    params.downloadId,
    params.displayTitle,
    92,
    "Menyiapkan unduhan berkas...",
    params.onProgress
  );
  triggerBrowserDownload(params.blob, safeFileName);
  params.onProgress?.({
    percent: 100,
    message: "Berhasil diunduh ke folder Unduhan browser",
  });
  return {
    saved: true,
    fileName: safeFileName,
    locationLabel: `Folder Unduhan (Downloads) perangkat Anda (${safeFileName})`,
    usedNative: false,
  };
}
