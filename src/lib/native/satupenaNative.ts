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

export interface SatupenaNativePlugin {
  checkBiometric(): Promise<BiometricStatus>;
  authenticateBiometric(options: {
    title: string;
    subtitle?: string;
    description?: string;
    allowDeviceCredential?: boolean;
  }): Promise<BiometricAuthResult>;
  requestNotificationPermission(): Promise<NotificationPermissionResult>;
  openAppNotificationSettings(): Promise<void>;
  openAppSettings(): Promise<void>;
}

const SatupenaNative = registerPlugin<SatupenaNativePlugin>("SatupenaNative");

const BIO_ENABLED_PREFIX = "satupena_bio_enabled_";
const BIO_UNLOCKED_PREFIX = "satupena_bio_unlocked_";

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
        "Verifikasi sidik jari/biometrik perangkat aktif di aplikasi Android Satupena Pengurus.",
    };
  }
  try {
    return await SatupenaNative.authenticateBiometric({
      allowDeviceCredential: true,
      ...options,
    });
  } catch (err) {
    return {
      verified: false,
      error:
        err instanceof Error
          ? err.message
          : "Verifikasi biometrik dibatalkan atau gagal.",
    };
  }
}

export async function requestNativeNotificationPermission(): Promise<NotificationPermissionResult> {
  if (!Capacitor.isNativePlatform()) {
    if (typeof window !== "undefined" && "Notification" in window) {
      const res = await Notification.requestPermission();
      return { granted: res === "granted", status: res };
    }
    return { granted: false, status: "unsupported" };
  }
  try {
    return await SatupenaNative.requestNotificationPermission();
  } catch {
    return { granted: false, status: "error" };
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
