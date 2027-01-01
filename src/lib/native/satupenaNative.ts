import { Capacitor, registerPlugin } from "@capacitor/core";

export interface BiometricStatus {
  available: boolean;
  hasFingerprint: boolean;
  hasFace: boolean;
  status: string;
}

export interface BiometricAuthResult {
  verified: boolean;
  error?: string;
}

export interface NotificationPermissionResult {
  granted: boolean;
  status: string;
}

export interface NativePermissionDiagnostics {
  isNative: boolean;
  pluginAvailable: boolean;
  notifications: boolean;
  camera: boolean;
  storage: boolean;
  biometricAvailable: boolean;
  biometricStatus: string;
  versionName: string | null;
  versionCode: number | null;
  packageName: string | null;
}

export interface StoragePermissionResult {
  granted: boolean;
  status: string;
  pluginMissing?: boolean;
}

export interface NativeFileSaveResult {
  saved: boolean;
  fileName?: string;
  relativePath?: string;
  uri?: string;
  pluginMissing?: boolean;
  error?: string;
}

export interface CameraPermissionResult {
  granted: boolean;
  status: string;
  pluginMissing?: boolean;
  error?: string;
}

export interface FrontPhotoCaptureResult {
  captured: boolean;
  dataUrl?: string;
  blob?: Blob;
  pluginMissing?: boolean;
  error?: string;
}

export interface SatupenaNativePlugin {
  getPermissionStatus(): Promise<{
    notifications: boolean;
    camera: boolean;
    storage?: boolean;
    biometricAvailable: boolean;
    biometricStatus: string;
    versionName: string;
    versionCode: number;
    packageName: string;
  }>;
  checkBiometric(): Promise<BiometricStatus>;
  authenticateBiometric(options: {
    title: string;
    subtitle?: string;
    description?: string;
    allowDeviceCredential?: boolean;
  }): Promise<BiometricAuthResult>;
  requestCameraPermission(): Promise<{ granted: boolean; status: string }>;
  captureFrontPhoto(): Promise<{
    captured: boolean;
    dataUrl?: string;
    error?: string;
  }>;
  requestNotificationPermission(): Promise<NotificationPermissionResult>;
  requestStoragePermission(): Promise<{ granted: boolean; status: string }>;
  notifyDownloadProgress(options: {
    downloadId: number;
    title: string;
    message: string;
    progress: number;
    indeterminate?: boolean;
  }): Promise<{ ok: boolean }>;
  saveFileToDownloads(options: {
    fileName: string;
    mimeType: string;
    contentEncoded: string;
    downloadId?: number;
    displayTitle?: string;
  }): Promise<{
    saved: boolean;
    fileName?: string;
    relativePath?: string;
    uri?: string;
    error?: string;
  }>;
  openAppNotificationSettings(): Promise<void>;
  openAppSettings(): Promise<void>;
}

const SatupenaNative = registerPlugin<SatupenaNativePlugin>("SatupenaNative");

const BIO_ENABLED_PREFIX = "satupena_bio_enabled_";
const BIO_UNLOCKED_PREFIX = "satupena_bio_unlocked_";

export const OUTDATED_APK_MESSAGE =
  "APK Satupena di HP Anda masih versi lama. Silakan perbarui ke v1.2.3 agar izin notifikasi, penyimpanan, kamera, sidik jari, dan unduhan langsung dengan progres aktif.";

function isPluginNotImplementedError(err: unknown): boolean {
  const msg =
    err instanceof Error ? err.message : typeof err === "string" ? err : "";
  return /not implemented|unimplemented/i.test(msg);
}

function dataUrlToBlob(dataUrl: string): Blob {
  const parts = dataUrl.split(",");
  const meta = parts[0] || "data:image/jpeg;base64";
  const mimeMatch = meta.match(/:(.*?);/);
  const mime = mimeMatch?.[1] || "image/jpeg";
  const raw = atob(parts[1] || "");
  const bytes = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i += 1) {
    bytes[i] = raw.charCodeAt(i);
  }
  return new Blob([bytes], { type: mime });
}

export async function getNativeAppDiagnostics(): Promise<NativePermissionDiagnostics> {
  if (!Capacitor.isNativePlatform()) {
    return {
      isNative: false,
      pluginAvailable: false,
      notifications:
        typeof window !== "undefined" &&
        "Notification" in window &&
        Notification.permission === "granted",
      camera: false,
      storage: true,
      biometricAvailable:
        typeof window !== "undefined" && "PublicKeyCredential" in window,
      biometricStatus: "WEB",
      versionName: null,
      versionCode: null,
      packageName: null,
    };
  }
  try {
    const res = await SatupenaNative.getPermissionStatus();
    return {
      isNative: true,
      pluginAvailable: true,
      notifications: Boolean(res.notifications),
      camera: Boolean(res.camera),
      storage: Boolean(res.storage),
      biometricAvailable: Boolean(res.biometricAvailable),
      biometricStatus: res.biometricStatus || "UNKNOWN",
      versionName: res.versionName || null,
      versionCode:
        typeof res.versionCode === "number" ? res.versionCode : null,
      packageName: res.packageName || null,
    };
  } catch (err) {
    return {
      isNative: true,
      pluginAvailable: !isPluginNotImplementedError(err),
      notifications: false,
      camera: false,
      storage: false,
      biometricAvailable: false,
      biometricStatus: isPluginNotImplementedError(err)
        ? "PLUGIN_MISSING"
        : "PLUGIN_ERROR",
      versionName: null,
      versionCode: null,
      packageName: null,
    };
  }
}

export async function checkBiometricAvailability(): Promise<BiometricStatus> {
  if (!Capacitor.isNativePlatform()) {
    const hasWebAuthn =
      typeof window !== "undefined" && "PublicKeyCredential" in window;
    return {
      available: hasWebAuthn,
      hasFingerprint: hasWebAuthn,
      hasFace: false,
      status: hasWebAuthn ? "WEB_AVAILABLE" : "UNAVAILABLE_WEB",
    };
  }
  try {
    return await SatupenaNative.checkBiometric();
  } catch {
    return {
      available: false,
      hasFingerprint: false,
      hasFace: false,
      status: "PLUGIN_ERROR",
    };
  }
}

export async function promptBiometricAuth(options: {
  title: string;
  subtitle?: string;
  description?: string;
  allowDeviceCredential?: boolean;
}): Promise<BiometricAuthResult> {
  if (!Capacitor.isNativePlatform()) {
    return {
      verified: false,
      error:
        "Verifikasi sidik jari/biometrik perangkat aktif di aplikasi Android Satupena.",
    };
  }
  try {
    return await SatupenaNative.authenticateBiometric({
      allowDeviceCredential: true,
      ...options,
    });
  } catch (err) {
    if (isPluginNotImplementedError(err)) {
      return {
        verified: false,
        error: OUTDATED_APK_MESSAGE,
      };
    }
    return {
      verified: false,
      error:
        err instanceof Error
          ? err.message
          : "Verifikasi biometrik dibatalkan atau gagal.",
    };
  }
}

export async function requestNativeCameraPermission(): Promise<CameraPermissionResult> {
  if (!Capacitor.isNativePlatform()) {
    return { granted: true, status: "web" };
  }
  try {
    const res = await SatupenaNative.requestCameraPermission();
    return {
      granted: Boolean(res.granted),
      status: res.status || (res.granted ? "granted" : "denied"),
    };
  } catch (err) {
    if (isPluginNotImplementedError(err)) {
      return {
        granted: false,
        status: "plugin_missing",
        pluginMissing: true,
        error: OUTDATED_APK_MESSAGE,
      };
    }
    return {
      granted: false,
      status: "error",
      error: "Gagal meminta izin kamera di perangkat ini.",
    };
  }
}

export async function captureNativeFrontPhoto(): Promise<FrontPhotoCaptureResult> {
  if (!Capacitor.isNativePlatform()) {
    return {
      captured: false,
      error: "Kamera native hanya tersedia di aplikasi Android.",
    };
  }
  try {
    const res = await SatupenaNative.captureFrontPhoto();
    if (!res.captured || !res.dataUrl) {
      return {
        captured: false,
        error: res.error || "Pengambilan foto dibatalkan.",
      };
    }
    return {
      captured: true,
      dataUrl: res.dataUrl,
      blob: dataUrlToBlob(res.dataUrl),
    };
  } catch (err) {
    if (isPluginNotImplementedError(err)) {
      return {
        captured: false,
        pluginMissing: true,
        error: OUTDATED_APK_MESSAGE,
      };
    }
    return {
      captured: false,
      error:
        err instanceof Error
          ? err.message
          : "Tidak dapat membuka kamera depan perangkat.",
    };
  }
}

export async function requestNativeNotificationPermission(): Promise<NotificationPermissionResult & { pluginMissing?: boolean }> {
  if (!Capacitor.isNativePlatform()) {
    if (typeof window !== "undefined" && "Notification" in window) {
      const res = await Notification.requestPermission();
      return { granted: res === "granted", status: res };
    }
    return { granted: false, status: "unsupported" };
  }
  try {
    return await SatupenaNative.requestNotificationPermission();
  } catch (err) {
    return {
      granted: false,
      status: isPluginNotImplementedError(err) ? "plugin_missing" : "error",
      pluginMissing: isPluginNotImplementedError(err),
    };
  }
}

export async function requestNativeStoragePermission(): Promise<StoragePermissionResult> {
  if (!Capacitor.isNativePlatform()) {
    return { granted: true, status: "web" };
  }
  try {
    const res = await SatupenaNative.requestStoragePermission();
    return {
      granted: Boolean(res.granted),
      status: res.status || (res.granted ? "granted" : "denied"),
    };
  } catch (err) {
    return {
      granted: false,
      status: isPluginNotImplementedError(err) ? "plugin_missing" : "error",
      pluginMissing: isPluginNotImplementedError(err),
    };
  }
}

export async function notifyNativeDownloadProgress(options: {
  downloadId: number;
  title: string;
  message: string;
  progress: number;
  indeterminate?: boolean;
}): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;
  try {
    await SatupenaNative.notifyDownloadProgress(options);
  } catch {
    // Abaikan jika plugin lama belum mendukung notifikasi progres unduhan
  }
}

export async function saveFileToNativeDownloads(options: {
  fileName: string;
  mimeType: string;
  contentEncoded: string;
  downloadId?: number;
  displayTitle?: string;
}): Promise<NativeFileSaveResult> {
  if (!Capacitor.isNativePlatform()) {
    return {
      saved: false,
      error: "Penyimpanan native hanya tersedia di aplikasi Android.",
    };
  }
  try {
    const res = await SatupenaNative.saveFileToDownloads(options);
    return {
      saved: Boolean(res.saved),
      fileName: res.fileName,
      relativePath: res.relativePath,
      uri: res.uri,
      error: res.error,
    };
  } catch (err) {
    if (isPluginNotImplementedError(err)) {
      return {
        saved: false,
        pluginMissing: true,
        error: OUTDATED_APK_MESSAGE,
      };
    }
    return {
      saved: false,
      error:
        err instanceof Error
          ? err.message
          : "Gagal menyimpan berkas ke penyimpanan HP.",
    };
  }
}

export async function openAppNotificationSettings(): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;
  try {
    await SatupenaNative.openAppNotificationSettings();
  } catch {
    // Abaikan jika gagal membuka pengaturan sistem
  }
}

export async function openAppSettings(): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;
  try {
    await SatupenaNative.openAppSettings();
  } catch {
    // Abaikan jika gagal membuka pengaturan aplikasi
  }
}

export function isBiometricLockEnabled(uid?: string | null): boolean {
  if (!uid || typeof window === "undefined") return false;
  try {
    return window.localStorage.getItem(`${BIO_ENABLED_PREFIX}${uid}`) === "1";
  } catch {
    return false;
  }
}

export function setBiometricLockEnabled(uid: string, enabled: boolean): void {
  if (typeof window === "undefined") return;
  try {
    if (enabled) {
      window.localStorage.setItem(`${BIO_ENABLED_PREFIX}${uid}`, "1");
    } else {
      window.localStorage.removeItem(`${BIO_ENABLED_PREFIX}${uid}`);
      window.sessionStorage.removeItem(`${BIO_UNLOCKED_PREFIX}${uid}`);
    }
  } catch {
    // Abaikan storage error
  }
}

export function isBiometricUnlockedThisSession(uid?: string | null): boolean {
  if (!uid || typeof window === "undefined") return false;
  try {
    return window.sessionStorage.getItem(`${BIO_UNLOCKED_PREFIX}${uid}`) === "1";
  } catch {
    return false;
  }
}

export function markBiometricUnlockedThisSession(uid: string): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(`${BIO_UNLOCKED_PREFIX}${uid}`, "1");
  } catch {
    // Abaikan storage error
  }
}

export function clearBiometricSession(uid?: string | null): void {
  if (!uid || typeof window === "undefined") return;
  try {
    window.sessionStorage.removeItem(`${BIO_UNLOCKED_PREFIX}${uid}`);
  } catch {
    // Abaikan storage error
  }
}

const MEMBER_LAST_ACTIVE_PREFIX = "satupena_last_active_";
const LAST_EMAIL_KEY = "satupena_last_email_v1";
export const INACTIVITY_REAUTH_MS = 60 * 24 * 60 * 60 * 1000; // 60 hari (2 bulan)

export function touchMemberActivity(uid: string): void {
  if (!uid || typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      `${MEMBER_LAST_ACTIVE_PREFIX}${uid}`,
      String(Date.now())
    );
  } catch {
    // Abaikan storage error
  }
}

export function isMemberSessionStale(uid?: string | null): boolean {
  if (!uid || typeof window === "undefined") return false;
  try {
    const raw = window.localStorage.getItem(`${MEMBER_LAST_ACTIVE_PREFIX}${uid}`);
    if (!raw) return false;
    const ts = Number(raw);
    if (!Number.isFinite(ts) || ts <= 0) return false;
    return Date.now() - ts >= INACTIVITY_REAUTH_MS;
  } catch {
    return false;
  }
}

export function saveLastSignedInEmail(email: string): void {
  if (!email || typeof window === "undefined") return;
  try {
    window.localStorage.setItem(LAST_EMAIL_KEY, email.trim().toLowerCase());
  } catch {
    // Abaikan storage error
  }
}

export function getLastSignedInEmail(): string {
  if (typeof window === "undefined") return "";
  try {
    return window.localStorage.getItem(LAST_EMAIL_KEY) ?? "";
  } catch {
    return "";
  }
}

