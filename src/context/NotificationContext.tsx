"use client";

import * as React from "react";
import { Capacitor } from "@capacitor/core";
import {
  collection,
  doc,
  limit,
  onSnapshot,
  query,
  setDoc,
  where,
} from "firebase/firestore";
import { useAuth } from "@/context/AuthContext";
import { getFirebaseDb } from "@/lib/firebase/client";
import { COLLECTIONS } from "@/lib/firebase/collections";
import { markNotificationRead } from "@/lib/firebase/queries";
import {
  getUserReadAnnouncementIds,
  markAnnouncementRead,
} from "@/lib/phase2/service";
import {
  OUTDATED_APK_MESSAGE,
  getNativeAppDiagnostics,
  openAppNotificationSettings,
  requestNativeNotificationPermission,
} from "@/lib/native/satupenaNative";
import type { AnnouncementDoc, NotificationDoc, WorkDoc } from "@/types/database";

const CHANNEL_ID = "satupena_alerts";
const SEEN_KEY_PREFIX = "satupena_notif_seen_";
const VERIFIED_KEY = "satupena_notif_verified_v1";
const ANN_BASELINE_KEY = "satupena_ann_baseline_ts_v1";
const NOTIF_BASELINE_KEY_PREFIX = "satupena_notif_baseline_ts_";
const MOD_BASELINE_KEY_PREFIX = "satupena_mod_baseline_ts_";
const NEW_YEAR_OS_NOTIFIED_PREFIX = "satupena_newyear_os_notified_";
const RECENT_CATCHUP_WINDOW_MS = 24 * 60 * 60 * 1000;

let nativeNotifSeq = 0;
function nextNativeNotifId(): number {
  nativeNotifSeq = (nativeNotifSeq + 1) % 1000;
  return Math.floor((Date.now() % 2000000000) + nativeNotifSeq * 37);
}

function readBaselineTs(key: string): number {
  if (typeof window === "undefined") return Date.now() - RECENT_CATCHUP_WINDOW_MS;
  try {
    const raw = window.localStorage.getItem(key);
    const parsed = raw ? Number(raw) : NaN;
    if (Number.isFinite(parsed) && parsed > 0) return parsed;
  } catch {
    // Abaikan storage error
  }
  return Date.now() - RECENT_CATCHUP_WINDOW_MS;
}

function writeBaselineTs(key: string, ts: number) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(key, String(ts));
  } catch {
    // Abaikan storage error
  }
}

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
  pendingModerationCount: number;
  notifications: NotificationDoc[];
  announcements: AnnouncementDoc[];
  readAnnouncementIds: Set<string>;
  notificationsLoaded: boolean;
  permissionStatus: "default" | "granted" | "denied" | "unsupported";
  notificationVerified: boolean;
  pluginOutdated: boolean;
  activeToast: ToastAlert | null;
  dismissToast: () => void;
  requestNotificationPermission: () => Promise<boolean>;
  openNotificationSettings: () => Promise<void>;
  sendTestNotification: () => Promise<{
    ok: boolean;
    verified: boolean;
    detail: string;
  }>;
  markNotificationAsRead: (id: string) => Promise<void>;
  markAnnouncementAsRead: (id: string) => Promise<void>;
  markAllAsRead: () => Promise<void>;
  refreshReadAnnouncements: () => Promise<void>;
}

const NotificationContext = React.createContext<NotificationContextValue>({
  unreadCount: 0,
  unreadNotifications: 0,
  unreadAnnouncements: 0,
  pendingModerationCount: 0,
  notifications: [],
  announcements: [],
  readAnnouncementIds: new Set(),
  notificationsLoaded: false,
  permissionStatus: "default",
  notificationVerified: false,
  pluginOutdated: false,
  activeToast: null,
  dismissToast: () => {},
  requestNotificationPermission: async () => false,
  openNotificationSettings: async () => {},
  sendTestNotification: async () => ({
    ok: false,
    verified: false,
    detail: "Belum siap",
  }),
  markNotificationAsRead: async () => {},
  markAnnouncementAsRead: async () => {},
  markAllAsRead: async () => {},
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

function readVerifiedFlag(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.localStorage.getItem(VERIFIED_KEY) === "true";
  } catch {
    return false;
  }
}

function writeVerifiedFlag(value: boolean) {
  if (typeof window === "undefined") return;
  try {
    if (value) window.localStorage.setItem(VERIFIED_KEY, "true");
    else window.localStorage.removeItem(VERIFIED_KEY);
  } catch {
    // Abaikan storage error
  }
}

function sortAnnouncements(list: AnnouncementDoc[]): AnnouncementDoc[] {
  return [...list].sort((a, b) => {
    if (Boolean(b.isPinned) !== Boolean(a.isPinned)) {
      return b.isPinned ? 1 : -1;
    }
    return (b.publishedAt ?? b.updatedAt ?? "").localeCompare(
      a.publishedAt ?? a.updatedAt ?? ""
    );
  });
}

function sortNotifications(list: NotificationDoc[]): NotificationDoc[] {
  return [...list].sort((a, b) =>
    (b.createdAt ?? "").localeCompare(a.createdAt ?? "")
  );
}

async function ensureNativeChannel() {
  if (!Capacitor.isNativePlatform()) return;
  try {
    const { LocalNotifications } = await import("@capacitor/local-notifications");
    await LocalNotifications.createChannel({
      id: CHANNEL_ID,
      name: "Pemberitahuan Satupena",
      description:
        "Pengumuman resmi, jadwal kegiatan, sertifikat, dan status keanggotaan.",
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

async function fireSystemNotification(
  title: string,
  body: string,
  href?: string
): Promise<boolean> {
  if (Capacitor.isNativePlatform()) {
    try {
      const { LocalNotifications } = await import("@capacitor/local-notifications");
      await ensureNativeChannel();
      const id = nextNativeNotifId();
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
  const { firebaseUser, profile } = useAuth();
  const [notifications, setNotifications] = React.useState<NotificationDoc[]>([]);
  const [announcements, setAnnouncements] = React.useState<AnnouncementDoc[]>([]);
  const [readAnnouncementIds, setReadAnnouncementIds] = React.useState<Set<string>>(
    new Set()
  );
  const [pendingModerationCount, setPendingModerationCount] = React.useState(0);
  const [notificationsLoaded, setNotificationsLoaded] = React.useState(false);
  const [announcementsLoaded, setAnnouncementsLoaded] = React.useState(false);
  const [permissionStatus, setPermissionStatus] = React.useState<
    "default" | "granted" | "denied" | "unsupported"
  >("default");
  const [notificationVerified, setNotificationVerified] = React.useState(false);
  const [pluginOutdated, setPluginOutdated] = React.useState(false);
  const [activeToast, setActiveToast] = React.useState<ToastAlert | null>(null);
  const toastTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  const initialNotifLoadedRef = React.useRef(false);
  const initialAnnLoadedRef = React.useRef(false);
  const initialModLoadedRef = React.useRef(false);

  const isEditorOrAdmin = Boolean(
    firebaseUser?.uid &&
      profile &&
      profile.accountStatus === "ACTIVE" &&
      (profile.role === "SUPER_ADMIN" ||
        profile.role === "ADMIN" ||
        profile.role === "EDITOR")
  );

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

  // Cek status izin notifikasi + sinkron ulang status terverifikasi
  React.useEffect(() => {
    let active = true;
    let cleanupAppState: (() => void) | undefined;

    const applyStatus = (next: "default" | "granted" | "denied" | "unsupported") => {
      if (!active) return;
      setPermissionStatus(next);
      if (next === "granted") {
        setNotificationVerified(readVerifiedFlag());
      } else {
        writeVerifiedFlag(false);
        setNotificationVerified(false);
      }
    };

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
              applyStatus("granted");
              return;
            }
          }

          const { LocalNotifications } = await import("@capacitor/local-notifications");
          const res = await LocalNotifications.checkPermissions();
          if (!active) return;
          if (res.display === "granted") applyStatus("granted");
          else if (res.display === "denied") applyStatus("denied");
          else applyStatus("default");
        } catch {
          applyStatus("unsupported");
        }
        return;
      }
      await Promise.resolve();
      if (typeof window !== "undefined" && "Notification" in window) {
        applyStatus(Notification.permission);
      } else {
        applyStatus("unsupported");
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

  // Kirim notifikasi eksternal (bilah notifikasi HP) otomatis sekali per tahun saat Tahun Baru (1–7 Jan)
  React.useEffect(() => {
    if (typeof window === "undefined") return;
    if (permissionStatus !== "granted") return;

    const now = new Date();
    const isNewYearWeek =
      now.getMonth() === 0 && now.getDate() >= 1 && now.getDate() <= 7;
    if (!isNewYearWeek) return;

    const year = now.getFullYear();
    const key = `${NEW_YEAR_OS_NOTIFIED_PREFIX}${year}`;
    try {
      if (window.localStorage.getItem(key) === "1") return;
    } catch {
      // Lanjut bila storage terbatas
    }

    let cancelled = false;
    void fireSystemNotification(
      `Selamat Tahun Baru ${year}! — Satupena Temanggung`,
      `Semoga tahun ${year} membawa semangat baru untuk terus berkarya, membaca, dan berbagi literasi bersama Satupena Temanggung.`,
      "/"
    ).then((sent) => {
      if (!cancelled && sent) {
        try {
          window.localStorage.setItem(key, "1");
        } catch {
          // Abaikan storage error
        }
      }
    });

    return () => {
      cancelled = true;
    };
  }, [permissionStatus]);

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
        const docs = sortAnnouncements(
          snap.docs.map((d) => ({
            ...(d.data() as AnnouncementDoc),
            announcementId: d.id,
          }))
        );
        setAnnouncements(docs);
        setAnnouncementsLoaded(true);

        const seen = loadSeenIds(seenKey);
        if (!initialAnnLoadedRef.current) {
          initialAnnLoadedRef.current = true;
          const cutoffTs = readBaselineTs(ANN_BASELINE_KEY);
          const recentUnseen = docs
            .filter((d) => {
              if (seen.has(d.announcementId)) return false;
              const ts = Date.parse(d.publishedAt ?? d.updatedAt ?? "");
              return Number.isFinite(ts) && ts > cutoffTs;
            })
            .slice(0, 2);

          if (recentUnseen.length > 0) {
            const newest = recentUnseen[0];
            const newestHref = newest.relatedPath || "/portal/notifikasi";
            showToast({
              id: newest.announcementId,
              title: newest.title,
              message: newest.body.slice(0, 120),
              href: newestHref,
            });
            recentUnseen.forEach((item) => {
              const href = item.relatedPath || "/portal/notifikasi";
              void fireSystemNotification(
                `Pengumuman: ${item.title}`,
                item.body.slice(0, 140),
                href
              );
            });
          }

          docs.forEach((d) => seen.add(d.announcementId));
          saveSeenIds(seenKey, seen);
          writeBaselineTs(ANN_BASELINE_KEY, Date.now());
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
          writeBaselineTs(ANN_BASELINE_KEY, Date.now());
          const href = item.relatedPath || "/portal/notifikasi";
          showToast({
            id: item.announcementId,
            title: item.title,
            message: item.body.slice(0, 120),
            href,
          });
          void fireSystemNotification(
            `Pengumuman: ${item.title}`,
            item.body.slice(0, 140),
            href
          );
        }
      },
      () => {
        setAnnouncementsLoaded(true);
      }
    );

    return () => unsub();
  }, [showToast]);

  // Real-time listener notifikasi pribadi user (single source of truth)
  React.useEffect(() => {
    const db = getFirebaseDb();
    const uid = firebaseUser?.uid;
    if (!db || !uid) {
      return;
    }

    initialNotifLoadedRef.current = false;
    const seenKey = `${SEEN_KEY_PREFIX}${uid}`;
    const baselineKey = `${NOTIF_BASELINE_KEY_PREFIX}${uid}`;

    const q = query(
      collection(db, COLLECTIONS.notifications),
      where("recipientId", "==", uid),
      limit(100)
    );

    const unsub = onSnapshot(
      q,
      (snap) => {
        const docs = sortNotifications(
          snap.docs.map((d) => ({
            ...(d.data() as NotificationDoc),
            notificationId: d.id,
          }))
        );
        setNotifications(docs);
        setNotificationsLoaded(true);

        const seen = loadSeenIds(seenKey);
        if (!initialNotifLoadedRef.current) {
          initialNotifLoadedRef.current = true;
          const cutoffTs = readBaselineTs(baselineKey);
          const recentUnseen = docs
            .filter((n) => {
              if (n.readStatus || seen.has(n.notificationId)) return false;
              const ts = Date.parse(n.createdAt ?? "");
              return Number.isFinite(ts) && ts > cutoffTs;
            })
            .slice(0, 2);

          if (recentUnseen.length > 0) {
            const newest = recentUnseen[0];
            showToast({
              id: newest.notificationId,
              title: newest.title,
              message: newest.message,
              href: newest.relatedPath || "/portal/notifikasi",
            });
            recentUnseen.forEach((item) => {
              void fireSystemNotification(
                item.title,
                item.message,
                item.relatedPath || "/portal/notifikasi"
              );
            });
          }

          docs.forEach((d) => seen.add(d.notificationId));
          saveSeenIds(seenKey, seen);
          writeBaselineTs(baselineKey, Date.now());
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
          writeBaselineTs(baselineKey, Date.now());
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
        setNotificationsLoaded(true);
      }
    );

    return () => unsub();
  }, [firebaseUser?.uid, showToast]);

  // Real-time listener karya PENDING khusus Admin/Editor -> notifikasi HP eksternal, toast, & kotak masuk
  React.useEffect(() => {
    const db = getFirebaseDb();
    const uid = firebaseUser?.uid;
    if (!db || !uid || !isEditorOrAdmin) {
      return;
    }

    initialModLoadedRef.current = false;
    const seenKey = `${SEEN_KEY_PREFIX}mod_${uid}`;
    const baselineKey = `${MOD_BASELINE_KEY_PREFIX}${uid}`;

    const notifyPendingWork = (work: WorkDoc) => {
      const title = "Karya Perlu Tinjauan Manual";
      const authorLabel = work.authorPenName || work.authorName || "Anggota";
      const message = `Naskah "${work.title}" oleh ${authorLabel} perlu ditinjau manual oleh redaksi.`;
      void fireSystemNotification(title, message, "/admin/moderasi");
      void setDoc(
        doc(db, COLLECTIONS.notifications, `mod_${work.workId}_${uid}`),
        {
          recipientId: uid,
          title,
          message,
          type: "WORK_PENDING_REVIEW",
          readStatus: false,
          relatedPath: "/admin/moderasi",
          createdAt: work.submittedAt || new Date().toISOString(),
        },
        { merge: true }
      ).catch(() => {});
    };

    const q = query(
      collection(db, COLLECTIONS.works),
      where("status", "==", "PENDING"),
      limit(50)
    );

    const unsub = onSnapshot(
      q,
      (snap) => {
        setPendingModerationCount(snap.size);

        const docs = snap.docs.map((d) => ({
          ...(d.data() as WorkDoc),
          workId: d.id,
        }));
        const seen = loadSeenIds(seenKey);

        if (!initialModLoadedRef.current) {
          initialModLoadedRef.current = true;
          const cutoffTs = readBaselineTs(baselineKey);
          const recentUnseen = docs
            .filter((w) => {
              if (seen.has(w.workId)) return false;
              const ts = Date.parse(w.submittedAt ?? w.updatedAt ?? "");
              return Number.isFinite(ts) && ts > cutoffTs;
            })
            .slice(0, 2);

          if (recentUnseen.length > 0) {
            const newest = recentUnseen[0];
            const authorLabel =
              newest.authorPenName || newest.authorName || "Anggota";
            showToast({
              id: `mod-${newest.workId}`,
              title: "Karya Perlu Tinjauan Manual",
              message: `Naskah "${newest.title}" oleh ${authorLabel} menunggu tinjauan redaksi.`,
              href: "/admin/moderasi",
            });
            recentUnseen.forEach((w) => notifyPendingWork(w));
          }

          docs.forEach((w) => seen.add(w.workId));
          saveSeenIds(seenKey, seen);
          writeBaselineTs(baselineKey, Date.now());
          return;
        }

        const fresh = snap
          .docChanges()
          .filter((c) => c.type === "added")
          .map((c) => ({
            ...(c.doc.data() as WorkDoc),
            workId: c.doc.id,
          }))
          .filter((w) => !seen.has(w.workId));

        if (fresh.length > 0) {
          const newest = fresh[0];
          const authorLabel =
            newest.authorPenName || newest.authorName || "Anggota";
          fresh.forEach((w) => {
            seen.add(w.workId);
            notifyPendingWork(w);
          });
          saveSeenIds(seenKey, seen);
          writeBaselineTs(baselineKey, Date.now());
          showToast({
            id: `mod-${newest.workId}`,
            title: "Karya Perlu Tinjauan Manual",
            message: `Naskah "${newest.title}" oleh ${authorLabel} menunggu tinjauan redaksi.`,
            href: "/admin/moderasi",
          });
        }
      },
      () => {
        // Abaikan jika user tidak memiliki hak baca antrean moderasi
      }
    );

    return () => unsub();
  }, [firebaseUser?.uid, isEditorOrAdmin, showToast]);

  const markNotificationAsRead = React.useCallback(async (id: string) => {
    setNotifications((prev) =>
      prev.map((n) => (n.notificationId === id ? { ...n, readStatus: true } : n))
    );
    await markNotificationRead(id).catch(() => {});
  }, []);

  const currentUid = firebaseUser?.uid;

  const markAnnouncementAsRead = React.useCallback(
    async (id: string) => {
      if (!currentUid) return;
      setReadAnnouncementIds((prev) => {
        const next = new Set(prev);
        next.add(id);
        return next;
      });
      await markAnnouncementRead(id, currentUid).catch(() => {});
    },
    [currentUid]
  );

  const markAllAsRead = React.useCallback(async () => {
    const unreadNotifIds = notifications
      .filter((n) => !n.readStatus)
      .map((n) => n.notificationId);
    const unreadAnnIds = currentUid
      ? announcements
          .filter((a) => !readAnnouncementIds.has(a.announcementId))
          .map((a) => a.announcementId)
      : [];

    if (unreadNotifIds.length > 0) {
      setNotifications((prev) => prev.map((n) => ({ ...n, readStatus: true })));
    }
    if (unreadAnnIds.length > 0) {
      setReadAnnouncementIds((prev) => {
        const next = new Set(prev);
        unreadAnnIds.forEach((id) => next.add(id));
        return next;
      });
    }

    await Promise.all([
      ...unreadNotifIds.map((id) => markNotificationRead(id).catch(() => {})),
      ...(currentUid
        ? unreadAnnIds.map((id) => markAnnouncementRead(id, currentUid).catch(() => {}))
        : []),
    ]);
  }, [currentUid, notifications, announcements, readAnnouncementIds]);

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
        if (!ok) {
          writeVerifiedFlag(false);
          setNotificationVerified(false);
        }
        return ok;
      } catch {
        setPermissionStatus("denied");
        writeVerifiedFlag(false);
        setNotificationVerified(false);
        return false;
      }
    }
    if (typeof window !== "undefined" && "Notification" in window) {
      const res = await Notification.requestPermission();
      setPermissionStatus(res);
      if (res !== "granted") {
        writeVerifiedFlag(false);
        setNotificationVerified(false);
      }
      return res === "granted";
    }
    setPermissionStatus("unsupported");
    writeVerifiedFlag(false);
    setNotificationVerified(false);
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
    if (!ok) {
      writeVerifiedFlag(false);
      setNotificationVerified(false);
      return {
        ok: false,
        verified: false,
        detail: pluginOutdated
          ? OUTDATED_APK_MESSAGE
          : "Izin notifikasi belum aktif di perangkat. Tekan 'Buka Pengaturan Notifikasi HP' untuk mengaktifkannya.",
      };
    }

    const title = "Satupena Temanggung";
    const body =
      "Notifikasi berhasil terhubung! Pengumuman, agenda, dan informasi akun Anda akan muncul di sini.";

    // Verifikasi nyata Android Native: dengarkan event localNotificationReceived + polling getDeliveredNotifications
    if (Capacitor.isNativePlatform()) {
      try {
        const { LocalNotifications } = await import("@capacitor/local-notifications");
        await ensureNativeChannel();
        const testId = Math.floor((Date.now() % 2000000000) + 100);
        let receivedConfirmed = false;
        let removeListener: (() => Promise<void>) | null = null;

        try {
          const handle = await LocalNotifications.addListener(
            "localNotificationReceived",
            (notif) => {
              if (Number(notif.id) === testId) {
                receivedConfirmed = true;
              }
            }
          );
          removeListener = () => handle.remove();
        } catch {
          removeListener = null;
        }

        await LocalNotifications.schedule({
          notifications: [
            {
              id: testId,
              title,
              body,
              largeBody: body,
              channelId: CHANNEL_ID,
              smallIcon: "ic_stat_satupena",
              extra: { href: "/portal/notifikasi" },
            },
          ],
        });

        let deliveredConfirmed = false;
        for (let attempt = 0; attempt < 7; attempt++) {
          if (receivedConfirmed) {
            deliveredConfirmed = true;
            break;
          }
          await new Promise((r) => setTimeout(r, 250));
          try {
            const delivered = await LocalNotifications.getDeliveredNotifications();
            if (
              delivered.notifications?.some((n) => Number(n.id) === testId)
            ) {
              deliveredConfirmed = true;
              break;
            }
          } catch {
            // Lanjut polling
          }
        }

        if (removeListener) {
          await removeListener().catch(() => {});
        }

        if (deliveredConfirmed) {
          writeVerifiedFlag(true);
          setNotificationVerified(true);
          showToast({
            id: `test-${testId}`,
            title,
            message: body,
            href: "/portal/notifikasi",
          });
          return {
            ok: true,
            verified: true,
            detail: "Notifikasi berhasil muncul dan terverifikasi di perangkat Anda.",
          };
        }

        return {
          ok: false,
          verified: false,
          detail:
            "Notifikasi dikirim, namun sistem belum mendeteksi tampil di bilah HP. Periksa mode Jangan Ganggu atau Pengaturan Notifikasi HP lalu uji kembali.",
        };
      } catch {
        return {
          ok: false,
          verified: false,
          detail:
            "Sistem belum berhasil memverifikasi notifikasi di perangkat ini. Pastikan izin notifikasi aktif di Pengaturan HP.",
        };
      }
    }

    // Verifikasi nyata Web Browser: tunggu event onshow
    if (typeof window !== "undefined" && "Notification" in window) {
      const shown = await new Promise<boolean>((resolve) => {
        let settled = false;
        const done = (val: boolean) => {
          if (settled) return;
          settled = true;
          resolve(val);
        };
        const timer = window.setTimeout(() => done(false), 1500);
        try {
          const notif = new Notification(title, {
            body,
            icon: "/icons/icon-192.png",
            badge: "/icons/icon-192.png",
          });
          notif.onshow = () => {
            window.clearTimeout(timer);
            done(true);
          };
          notif.onerror = () => {
            window.clearTimeout(timer);
            done(false);
          };
          notif.onclick = () => {
            window.focus();
            notif.close();
          };
        } catch {
          window.clearTimeout(timer);
          done(false);
        }
      });

      if (shown) {
        writeVerifiedFlag(true);
        setNotificationVerified(true);
        showToast({
          id: `test-${Date.now()}`,
          title,
          message: body,
          href: "/portal/notifikasi",
        });
        return {
          ok: true,
          verified: true,
          detail: "Notifikasi berhasil muncul dan terverifikasi di perangkat Anda.",
        };
      }

      return {
        ok: false,
        verified: false,
        detail:
          "Notifikasi dikirim, namun browser belum mendeteksi tampilan pop-up. Periksa izin notifikasi perangkat/mode Jangan Ganggu lalu coba lagi.",
      };
    }

    return {
      ok: false,
      verified: false,
      detail: "Perangkat ini belum mendukung notifikasi sistem.",
    };
  }, [permissionStatus, pluginOutdated, requestNotificationPermission, showToast]);

  const effectiveNotifications = React.useMemo(
    () => (firebaseUser?.uid ? notifications : []),
    [firebaseUser?.uid, notifications]
  );
  const unreadNotifications = effectiveNotifications.filter(
    (n) => !n.readStatus
  ).length;
  const unreadAnnouncements = firebaseUser?.uid
    ? announcements.filter((a) => !readAnnouncementIds.has(a.announcementId)).length
    : 0;

  return (
    <NotificationContext.Provider
      value={{
        unreadCount: unreadNotifications + unreadAnnouncements,
        unreadNotifications,
        unreadAnnouncements,
        pendingModerationCount: isEditorOrAdmin ? pendingModerationCount : 0,
        notifications: effectiveNotifications,
        announcements,
        readAnnouncementIds,
        notificationsLoaded: Boolean(!firebaseUser?.uid || (notificationsLoaded && announcementsLoaded)),
        permissionStatus,
        notificationVerified,
        pluginOutdated,
        activeToast,
        dismissToast,
        requestNotificationPermission,
        openNotificationSettings,
        sendTestNotification,
        markNotificationAsRead,
        markAnnouncementAsRead,
        markAllAsRead,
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
