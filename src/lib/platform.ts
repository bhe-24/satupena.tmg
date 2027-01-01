import { Capacitor } from "@capacitor/core";

export type AppMode = "web" | "member" | "admin";

export const APP_VERSION = "v1.2.3";
export const APP_SHARE_URL = "https://satupenatmg.vercel.app/unduh";

export const RELEASE_BASE_URL =
  "https://github.com/bhe-24/satupena.tmg/releases/latest/download";

export const MEMBER_APK_URL = `${RELEASE_BASE_URL}/satupena-temanggung-release.apk`;
export const ADMIN_APK_URL = `${RELEASE_BASE_URL}/satupena-pengurus-release.apk`;
export const RELEASES_PAGE_URL =
  "https://github.com/bhe-24/satupena.tmg/releases/latest";

export function detectAppMode(): AppMode {
  if (typeof window === "undefined") {
    return "web";
  }

  const ua = navigator.userAgent || "";
  if (ua.includes("SatupenaAdminApp")) {
    return "admin";
  }
  if (ua.includes("SatupenaMemberApp")) {
    return "member";
  }

  // Dukungan pratinjau/testing via query ?app=admin atau ?app=member di browser
  try {
    const params = new URLSearchParams(window.location.search);
    const paramMode = params.get("app");
    if (paramMode === "admin" || paramMode === "member") {
      return paramMode;
    }
  } catch {
    // Abaikan jika URLSearchParams gagal
  }

  try {
    if (Capacitor.isNativePlatform()) {
      return "member";
    }
  } catch {
    // Abaikan pada browser non-native
  }

  return "web";
}

export function isNativeCapacitor(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return Capacitor.isNativePlatform();
  } catch {
    return false;
  }
}
