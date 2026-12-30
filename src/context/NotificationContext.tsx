"use client";

import * as React from "react";
import { Capacitor } from "@capacitor/core";
import {
  collection,
  limit,
  onSnapshot,
  query,
  where,
} from "firebase/firestore";
import { useAuth } from "@/context/AuthContext";
import { getFirebaseDb } from "@/lib/firebase/client";
import { COLLECTIONS } from "@/lib/firebase/collections";
import { getUserReadAnnouncementIds } from "@/lib/phase2/service";
import {
  OUTDATED_APK_MESSAGE,
  getNativeAppDiagnostics,
  openAppNotificationSettings,
  requestNativeNotificationPermission,
} from "@/lib/native/satupenaNative";
import type { AnnouncementDoc, NotificationDoc } from "@/types/database";

const CHANNEL_ID = "satupena_alerts";
const SEEN_KEY_PREFIX = "satupena_notif_seen_";

export interface ToastAlert {
  id: string;
  title: string;
  message: string;
  href?: string;
}

interface NotificationContextValue {
  unreadCount: number;
  unreadNotifications: number;
  unreadAnnouncements: number;
  permissionStatus: "default" | "granted" | "denied" | "unsupported";
  pluginOutdated: boolean;
  activeToast: ToastAlert | null;
  dismissToast: () => void;
  requestNotificationPermission: () => Promise<boolean>;
  openNotificationSettings: () => Promise<void>;
  sendTestNotification: () => Promise<{ ok: boolean; detail: string }>;
  refreshReadAnnouncements: () => Promise<void>;
}

const NotificationContext = React.createContext<NotificationContextValue>({
  unreadCount: 0,
  unreadNotifications: 0,
  unreadAnnouncements: 0,
  permissionStatus: "default",
  pluginOutdated: false,
  activeToast: null,
  dismissToast: () => {},
  requestNotificationPermission: async () => false,
  openNotificationSettings: async () => {},
  sendTestNotification: async () => ({ ok: false, detail: "Belum siap" }),
  refreshReadAnnouncements: async () => {},
});

function loadSeenIds(key: string): Set<string> {
  if (typeof window === "undefined") return new Set();
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return new Set();
    const arr = JSON.parse(raw) as unknown;
    if (!Array.isArray(arr)) return new Set();
    return new Set(arr.map(String).slice(-200));
  } catch {
    return new Set();
  }
}

function saveSeenIds(key: string, set: Set<string>) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(key, JSON.stringify(Array.from(set).slice(-200)));
  } catch {
    // Abaikan quota error
  }
}

async function ensureNativeChannel() {
  if (!Capacitor.isNativePlatform()) return;
  try {
    const { LocalNotifications } = await import("@capacitor/local-notifications");
    await LocalNotifications.createChannel({
      id: CHANNEL_ID,
      name: "Pemberitahuan Satupena",
      description: "Pengumuman resmi, jadwal kegiatan, sertifikat, dan status keanggotaan.",
      importance: 5, // IMPORTANCE_HIGH -> heads-up popup
      visibility: 1, // PUBLIC
      sound: "default",
      vibration: true,
      lights: true,
      lightColor: "#0756A8",
    });
  } catch {
    // Abaikan jika plugin belum tersedia
  }
}

async function fireSystemNotification(title: string, body: string, href?: string) {
  if (Capacitor.isNativePlatform()) {
    try {
      const { LocalNotifications } = await import("@capacitor/local-notifications");
      await ensureNativeChannel();
      const id = Math.floor(Date.now() % 2147483000);
      await LocalNotifications.schedule({
        notifications: [
          {
            id,
            title,
            body,
            largeBody: body,
            channelId: CHANNEL_ID,
            smallIcon: "ic_stat_satupena",
            extra: { href: href || "/portal/notifikasi" },
          },
        ],
      });
      return true;
    } catch {
      return false;
    }
  }

  if (typeof window !== "undefined" && "Notification" in window) {
    if (Notification.permission === "granted") {
      try {
        const notif = new Notification(title, {
          body,
          icon: "/icons/icon-192.png",
          badge: "/icons/icon-192.png",
        });
        notif.onclick = () => {
          window.focus();
          if (href) window.location.href = href;
          notif.close();
        };
        return true;
      } catch {
        return false;
      }
    }
  }
  return false;
}

export function NotificationProvider({ children }: { children: React.ReactNode }) {
  const { firebaseUser } = useAuth();
  const [unreadNotifications, setUnreadNotifications] = React.useState(0);
  const [announcements, setAnnouncements] = React.useState<AnnouncementDoc[]>([]);
  const [readAnnouncementIds, setReadAnnouncementIds] = React.useState<Set<string>>(
    new Set()
  );
  const [permissionStatus, setPermissionStatus] = React.useState<
    "default" | "granted" | "denied" | "unsupported"
  >("default");
  const [pluginOutdated, setPluginOutdated] = React.useState(false);
  const [activeToast, setActiveToast] = React.useState<ToastAlert | null>(null);
  const toastTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  const initialNotifLoadedRef = React.useRef(false);
  const initialAnnLoadedRef = React.useRef(false);

  const showToast = React.useCallback((toast: ToastAlert) => {
    setActiveToast(toast);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => {
      setActiveToast(null);
    }, 5500);
  }, []);

  const dismissToast = React.useCallback(() => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    setActiveToast(null);
  }, []);

  // Cek status izin notifikasi secara async + sinkron ulang saat aplikasi kembali aktif
  React.useEffect(() => {
    let active = true;
    let cleanupAppState: (() => void) | undefined;

    const check = async () => {
      if (Capacitor.isNativePlatform()) {
        try {
          await ensureNativeChannel();
          const diag = await getNativeAppDiagnostics();
          if (!active) return;
          if (!diag.pluginAvailable) {
            setPluginOutdated(true);
          } else {
            setPluginOutdated(false);
            if (diag.notifications) {
              setPermissionStatus("granted");
              return;
            }
          }

          const { LocalNotifications } = await import("@capacitor/local-notifications");
          const res = await LocalNotifications.checkPermissions();
          if (!active) return;
          if (res.display === "granted") setPermissionStatus("granted");
          else if (res.display === "denied") setPermissionStatus("denied");
          else setPermissionStatus("default");
        } catch {
          if (active) setPermissionStatus("unsupported");
        }
        return;
      }
      if (typeof window !== "undefined" && "Notification" in window) {
        if (active) setPermissionStatus(Notification.permission);
      } else if (active) {
        setPermissionStatus("unsupported");
      }
    };

    const handleVisibility = () => {
      if (document.visibilityState === "visible") {
        void check();
      }
    };

    void check();
    document.addEventListener("visibilitychange", handleVisibility);

    if (Capacitor.isNativePlatform()) {
      void (async () => {
        try {
          const { App } = await import("@capacitor/app");
          const handle = await App.addListener("appStateChange", ({ isActive }) => {
            if (isActive) {
              void check();
            }
          });
          cleanupAppState = () => {
            void handle.remove();
          };
        } catch {
          // Abaikan jika plugin App belum tersedia
        }
      })();
    }

    return () => {
      active = false;
      document.removeEventListener("visibilitychange", handleVisibility);
      cleanupAppState?.();
    };
  }, []);

  // Listener tap notifikasi native -> arahkan ke relatedPath
  React.useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;
    let cleanup: (() => void) | undefined;
    (async () => {
      try {
        const { LocalNotifications } = await import("@capacitor/local-notifications");
        const handle = await LocalNotifications.addListener(
          "localNotificationActionPerformed",
          (action) => {
            const href = action.notification?.extra?.href as string | undefined;
            if (href && typeof window !== "undefined") {
              window.location.assign(href);
            }
          }
        );
        cleanup = () => {
          void handle.remove();
        };
      } catch {
        // Abaikan jika belum tersedia
      }
    })();
    return () => {
      cleanup?.();
    };
  }, []);

  const refreshReadAnnouncements = React.useCallback(async () => {
    if (!firebaseUser?.uid) {
      setReadAnnouncementIds(new Set());
      return;
    }
    const ids = await getUserReadAnnouncementIds(firebaseUser.uid);
    setReadAnnouncementIds(ids);
  }, [firebaseUser]);

  React.useEffect(() => {
    const uid = firebaseUser?.uid;
    if (!uid) return;
    let active = true;
    getUserReadAnnouncementIds(uid)
      .then((ids) => {
        if (active) setReadAnnouncementIds(ids);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [firebaseUser?.uid]);

  // Real-time listener pengumuman resmi (PUBLISHED)
  React.useEffect(() => {
    const db = getFirebaseDb();
    if (!db) return;
    initialAnnLoadedRef.current = false;
    const seenKey = `${SEEN_KEY_PREFIX}ann`;

    const q = query(
      collection(db, COLLECTIONS.announcements),
      where("status", "==", "PUBLISHED"),
      limit(50)
    );

    const unsub = onSnapshot(
      q,
      (snap) => {
        const docs = snap.docs.map((d) => ({
          ...(d.data() as AnnouncementDoc),
          announcementId: d.id,
        }));
        setAnnouncements(docs);

        const seen = loadSeenIds(seenKey);
        if (!initialAnnLoadedRef.current) {
          initialAnnLoadedRef.current = true;
          docs.forEach((d) => seen.add(d.announcementId));
          saveSeenIds(seenKey, seen);
          return;
        }

        const newlyAdded = snap
          .docChanges()
          .filter((c) => c.type === "added")
          .map((c) => ({
            ...(c.doc.data() as AnnouncementDoc),
            announcementId: c.doc.id,
          }))
          .filter((d) => !seen.has(d.announcementId));

        if (newlyAdded.length > 0) {
          const item = newlyAdded[0];
          newlyAdded.forEach((d) => seen.add(d.announcementId));
          saveSeenIds(seenKey, seen);
          const href = item.relatedPath || "/portal/notifikasi";
          showToast({
            id: item.announcementId,
            title: item.title,
            message: item.body.slice(0, 120),
            href,
          });
          void fireSystemNotification(
            `Pengumuman: ${item.title}`,
            item.body.slice(0, 120),
            href
          );
        }
      },
      () => {
        // Diam bila rules membatasi / offline
      }
    );

    return () => unsub();
  }, [showToast]);

  // Real-time listener notifikasi pribadi user
  React.useEffect(() => {
    const db = getFirebaseDb();
    const uid = firebaseUser?.uid;
    if (!db || !uid) {
      return;
    }

    initialNotifLoadedRef.current = false;
    const seenKey = `${SEEN_KEY_PREFIX}${uid}`;

    const q = query(
      collection(db, COLLECTIONS.notifications),
      where("recipientId", "==", uid),
      limit(100)
    );

    const unsub = onSnapshot(
      q,
      (snap) => {
        const docs = snap.docs.map((d) => ({
          ...(d.data() as NotificationDoc),
          notificationId: d.id,
        }));
        const unread = docs.filter((n) => !n.readStatus).length;
        setUnreadNotifications(unread);

        const seen = loadSeenIds(seenKey);
        if (!initialNotifLoadedRef.current) {
          initialNotifLoadedRef.current = true;
          docs.forEach((d) => seen.add(d.notificationId));
          saveSeenIds(seenKey, seen);
          return;
        }

        const fresh = snap
          .docChanges()
          .filter((c) => c.type === "added")
          .map((c) => ({
            ...(c.doc.data() as NotificationDoc),
            notificationId: c.doc.id,
          }))
          .filter((n) => !n.readStatus && !seen.has(n.notificationId));

        if (fresh.length > 0) {
          const item = fresh[0];
          fresh.forEach((n) => seen.add(n.notificationId));
          saveSeenIds(seenKey, seen);
          const href = item.relatedPath || "/portal/notifikasi";
          showToast({
            id: item.notificationId,
            title: item.title,
            message: item.message,
            href,
          });
          void fireSystemNotification(item.title, item.message, href);
        }
      },
      () => {
        // Diam bila offline
      }
    );

    return () => unsub();
  }, [firebaseUser?.uid, showToast]);

  const requestNotificationPermission = React.useCallback(async () => {
    if (Capacitor.isNativePlatform()) {
      try {
        await ensureNativeChannel();
        const nativeRes = await requestNativeNotificationPermission();
        if (nativeRes.pluginMissing) {
          setPluginOutdated(true);
        } else if (nativeRes.granted) {
          setPluginOutdated(false);
          setPermissionStatus("granted");
          return true;
        }
        const { LocalNotifications } = await import("@capacitor/local-notifications");
        const res = await LocalNotifications.requestPermissions();
        const ok = res.display === "granted";
        setPermissionStatus(ok ? "granted" : "denied");
        return ok;
      } catch {
        setPermissionStatus("denied");
        return false;
      }
    }
    if (typeof window !== "undefined" && "Notification" in window) {
      const res = await Notification.requestPermission();
      setPermissionStatus(res);
      return res === "granted";
    }
    setPermissionStatus("unsupported");
    return false;
  }, []);

  const openNotificationSettings = React.useCallback(async () => {
    await openAppNotificationSettings();
  }, []);

  const sendTestNotification = React.useCallback(async () => {
    let ok = permissionStatus === "granted";
    if (!ok) {
      ok = await requestNotificationPermission();
    }
    const title = "Satupena Temanggung";
    const body =
      "Notifikasi aktif! Pengumuman, agenda kegiatan, dan sertifikat akan muncul langsung di HP Anda.";
    showToast({
      id: `test-${Date.now()}`,
      title,
      message: body,
      href: "/portal/notifikasi",
    });

    if (ok) {
      const fired = await fireSystemNotification(title, body, "/portal/notifikasi");
      return {
        ok: fired,
        detail: fired
          ? "Notifikasi sistem berhasil dikirim. Cek panel atas HP atau layar Anda."
          : "Izin aktif, namun sistem belum bisa menampilkan popup di perangkat ini.",
      };
    }

    return {
      ok: false,
      detail: pluginOutdated
        ? OUTDATED_APK_MESSAGE
        : "Izin notifikasi belum diizinkan di perangkat. Tekan 'Buka Pengaturan Notifikasi HP' untuk mengaktifkannya.",
    };
  }, [permissionStatus, pluginOutdated, requestNotificationPermission, showToast]);

  const effectiveUnreadNotifs = firebaseUser?.uid ? unreadNotifications : 0;
  const unreadAnnouncements = firebaseUser?.uid
    ? announcements.filter((a) => !readAnnouncementIds.has(a.announcementId)).length
    : 0;

  return (
    <NotificationContext.Provider
      value={{
        unreadCount: effectiveUnreadNotifs + unreadAnnouncements,
        unreadNotifications: effectiveUnreadNotifs,
        unreadAnnouncements,
        permissionStatus,
        pluginOutdated,
        activeToast,
        dismissToast,
        requestNotificationPermission,
        openNotificationSettings,
        sendTestNotification,
        refreshReadAnnouncements,
      }}
    >
      {children}
    </NotificationContext.Provider>
  );
}

export function useNotifications() {
  return React.useContext(NotificationContext);
}
