"use client";

import * as React from "react";

export type AppLanguage = "id" | "en";

const LANG_STORAGE_KEY = "satupena_lang_v1";
const listeners = new Set<() => void>();

function readStoredLanguage(): AppLanguage {
  if (typeof window === "undefined") return "id";
  try {
    const val = window.localStorage.getItem(LANG_STORAGE_KEY);
    return val === "en" ? "en" : "id";
  } catch {
    return "id";
  }
}

function subscribe(callback: () => void): () => void {
  listeners.add(callback);
  const onStorage = (e: StorageEvent) => {
    if (e.key === LANG_STORAGE_KEY) callback();
  };
  if (typeof window !== "undefined") {
    window.addEventListener("storage", onStorage);
  }
  return () => {
    listeners.delete(callback);
    if (typeof window !== "undefined") {
      window.removeEventListener("storage", onStorage);
    }
  };
}

function setStoredLanguage(next: AppLanguage) {
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(LANG_STORAGE_KEY, next);
    } catch {
      // Abaikan storage error
    }
    document.documentElement.lang = next;
  }
  listeners.forEach((cb) => cb());
}

export interface Dictionary {
  nav: {
    home: string;
    works: string;
    events: string;
    members: string;
    library: string;
    news: string;
    info: string;
    account: string;
    login: string;
    join: string;
    logout: string;
    downloadApk: string;
    portal: string;
    admin: string;
    back: string;
    search: string;
  };
  footer: {
    rights: string;
    about: string;
    privacy: string;
  };
  newYear: {
    title: (year: number) => string;
    message: string;
    closeAria: string;
  };
  portal: {
    myProfile: string;
    memberActive: string;
    memberApplicant: string;
    memberExpired: string;
    memberInactive: string;
    memberPendingRenewal: string;
    validUntil: (year: string) => string;
    freeFiveYears: string;
    unreadCount: (n: number) => string;
    allRead: string;
    announcements: string;
    myWorks: string;
    eventsAndCerts: string;
    memberCard: string;
    contributions: string;
    privacyPolicy: string;
    adminPanel: string;
    registerMember: string;
    inviteTitle: string;
    inviteDesc: string;
    settings: string;
    language: string;
    languageName: string;
    notifications: string;
    biometricLock: string;
    biometricActive: string;
    biometricInactive: string;
    biometricWebOnly: string;
    clearCache: string;
    others: string;
    shareApp: string;
    latestVersion: string;
    aboutApp: string;
    logout: string;
    versionLabel: (v: string) => string;
    chooseLanguageTitle: string;
    indonesian: string;
    english: string;
    aboutDesc: string;
    aboutOrgLink: string;
    aboutPrivacyLink: string;
    close: string;
    shareMessage: string;
    copiedShare: string;
    cacheCleared: string;
    bioEnabledMsg: string;
    bioDisabledMsg: string;
    bioFailedMsg: string;
    renewReminderTitle: string;
    renewButton: string;
  };
}

const DICTS: Record<AppLanguage, Dictionary> = {
  id: {
    nav: {
      home: "Beranda",
      works: "Karya",
      events: "Kegiatan",
      members: "Anggota",
      library: "Perpustakaan",
      news: "Berita",
      info: "Informasi",
      account: "Akun",
      login: "Masuk",
      join: "Bergabung",
      logout: "Keluar",
      downloadApk: "Unduh APK",
      portal: "Portal",
      admin: "Admin",
      back: "Kembali",
      search: "Cari",
    },
    footer: {
      rights: "Hak cipta dilindungi.",
      about: "Tentang",
      privacy: "Privasi",
    },
    newYear: {
      title: (year) => `Selamat Tahun Baru ${year}!`,
      message:
        "Semoga semangat berkarya, membaca, dan berbagi literasi terus bertumbuh bersama Satupena Temanggung.",
      closeAria: "Tutup ucapan Tahun Baru",
    },
    portal: {
      myProfile: "Profil Saya",
      memberActive: "Anggota Aktif",
      memberApplicant: "Calon Anggota",
      memberExpired: "Kedaluwarsa",
      memberInactive: "Tidak Aktif",
      memberPendingRenewal: "Perpanjangan",
      validUntil: (year) => `Berlaku s.d. ${year}`,
      freeFiveYears: "Gratis 5 Tahun",
      unreadCount: (n) => `${n} Belum Dibaca`,
      allRead: "Semua Terbaca",
      announcements: "Pengumuman",
      myWorks: "Karya Saya",
      eventsAndCerts: "Kegiatan & Sertifikat",
      memberCard: "Kartu Anggota",
      contributions: "Kontribusi",
      privacyPolicy: "Kebijakan Privasi",
      adminPanel: "Panel Pengurus",
      registerMember: "Daftar Anggota",
      inviteTitle: "Undang Penulis Lain",
      inviteDesc: "Ajak rekan penulis Temanggung bergabung di Satupena",
      settings: "Pengaturan",
      language: "Bahasa",
      languageName: "Indonesia",
      notifications: "Notifikasi",
      biometricLock: "Biometrik (Opsional)",
      biometricActive: "Aktif",
      biometricInactive: "Nonaktif",
      biometricWebOnly: "Sensor HP",
      clearCache: "Bersihkan Cache",
      others: "Lainnya",
      shareApp: "Bagikan Aplikasi",
      latestVersion: "Dapatkan versi terbaru",
      aboutApp: "Tentang Aplikasi",
      logout: "Keluar",
      versionLabel: (v) => `Versi Aplikasi ${v}`,
      chooseLanguageTitle: "Pilih Bahasa",
      indonesian: "Bahasa Indonesia",
      english: "English",
      aboutDesc:
        "Platform digital resmi Perkumpulan Penulis Indonesia (Satupena) Kabupaten Temanggung. Ruang bertemu, berkarya, dan bertumbuh bagi penulis dan pegiat literasi.",
      aboutOrgLink: "Tentang Organisasi",
      aboutPrivacyLink: "Kebijakan Privasi",
      close: "Tutup",
      shareMessage:
        "Yuk bergabung di aplikasi resmi Satupena Temanggung untuk baca karya sastra, agenda literasi, dan komunitas penulis.",
      copiedShare: "Tautan aplikasi berhasil disalin ke papan klip.",
      cacheCleared: "Cache lokal berhasil dibersihkan tanpa mengeluarkan akun.",
      bioEnabledMsg: "Biometrik aktif sebagai opsi cepat jika sesi tidak dipakai lebih dari 2 bulan. Akun Anda tidak akan dikunci setiap kali dibuka.",
      bioDisabledMsg: "Biometrik dinonaktifkan. Anda tetap dapat masuk dengan email dan kata sandi seperti biasa.",
      bioFailedMsg: "Verifikasi biometrik dibatalkan atau belum tersedia di perangkat ini.",
      renewReminderTitle: "Pengingat Masa Berlaku Keanggotaan",
      renewButton: "Ajukan Perpanjangan (Gratis)",
    },
  },
  en: {
    nav: {
      home: "Home",
      works: "Works",
      events: "Events",
      members: "Members",
      library: "Library",
      news: "News",
      info: "Info",
      account: "Account",
      login: "Sign In",
      join: "Join",
      logout: "Sign Out",
      downloadApk: "Get APK",
      portal: "Portal",
      admin: "Admin",
      back: "Back",
      search: "Search",
    },
    footer: {
      rights: "All rights reserved.",
      about: "About",
      privacy: "Privacy",
    },
    newYear: {
      title: (year) => `Happy New Year ${year}!`,
      message:
        "Wishing you a year full of creativity, reading, and literacy together with Satupena Temanggung.",
      closeAria: "Close New Year greeting",
    },
    portal: {
      myProfile: "My Profile",
      memberActive: "Active Member",
      memberApplicant: "Applicant",
      memberExpired: "Expired",
      memberInactive: "Inactive",
      memberPendingRenewal: "Renewing",
      validUntil: (year) => `Valid thru ${year}`,
      freeFiveYears: "Free · 5 Years",
      unreadCount: (n) => `${n} Unread`,
      allRead: "All Caught Up",
      announcements: "Announcements",
      myWorks: "My Works",
      eventsAndCerts: "Events & Certificates",
      memberCard: "Member Card",
      contributions: "Contributions",
      privacyPolicy: "Privacy Policy",
      adminPanel: "Admin Panel",
      registerMember: "Apply Membership",
      inviteTitle: "Invite Fellow Writers",
      inviteDesc: "Share Satupena Temanggung with writers in your community",
      settings: "Settings",
      language: "Language",
      languageName: "English",
      notifications: "Notifications",
      biometricLock: "Biometrics (Optional)",
      biometricActive: "On",
      biometricInactive: "Off",
      biometricWebOnly: "Device sensor",
      clearCache: "Clear Cache",
      others: "More",
      shareApp: "Share App",
      latestVersion: "Get latest version",
      aboutApp: "About App",
      logout: "Sign Out",
      versionLabel: (v) => `App Version ${v}`,
      chooseLanguageTitle: "Choose Language",
      indonesian: "Bahasa Indonesia",
      english: "English",
      aboutDesc:
        "Official digital platform of Satupena Kabupaten Temanggung — a space for writers and literacy advocates to connect, publish, and grow.",
      aboutOrgLink: "About Organization",
      aboutPrivacyLink: "Privacy Policy",
      close: "Close",
      shareMessage:
        "Join the official Satupena Temanggung app to read literary works, literacy events, and connect with writers.",
      copiedShare: "App link copied to clipboard.",
      cacheCleared: "Local cache cleared without signing out.",
      bioEnabledMsg: "Biometrics enabled as an optional quick check if your session is inactive for over 2 months. Your account won't lock on every open.",
      bioDisabledMsg: "Biometrics turned off. You can continue signing in with email and password as usual.",
      bioFailedMsg: "Biometric verification was cancelled or is unavailable on this device.",
      renewReminderTitle: "Membership Expiry Reminder",
      renewButton: "Request Renewal (Free)",
    },
  },
};

interface LanguageContextValue {
  lang: AppLanguage;
  setLang: (next: AppLanguage) => void;
  t: Dictionary;
}

const LanguageContext = React.createContext<LanguageContextValue>({
  lang: "id",
  setLang: () => {},
  t: DICTS.id,
});

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const lang = React.useSyncExternalStore(
    subscribe,
    readStoredLanguage,
    () => "id" as AppLanguage
  );

  React.useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  const setLang = React.useCallback((next: AppLanguage) => {
    setStoredLanguage(next);
  }, []);

  const value = React.useMemo<LanguageContextValue>(
    () => ({
      lang,
      setLang,
      t: DICTS[lang],
    }),
    [lang, setLang]
  );

  return (
    <LanguageContext.Provider value={value}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  return React.useContext(LanguageContext);
}
