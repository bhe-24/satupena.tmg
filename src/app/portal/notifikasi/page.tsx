"use client";

import * as React from "react";
import Link from "next/link";
import { Bell, BellRing, CheckCheck, Megaphone, Pin, Send } from "lucide-react";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import { PortalNav } from "@/components/portal/PortalNav";
import { useAuth } from "@/context/AuthContext";
import { useNotifications } from "@/context/NotificationContext";
import {
  getUserNotifications,
  markNotificationRead,
} from "@/lib/firebase/queries";
import {
  getUserReadAnnouncementIds,
  listPublishedAnnouncements,
  markAnnouncementRead,
} from "@/lib/phase2/service";
import {
  ANNOUNCEMENT_CATEGORY_LABELS,
  type AnnouncementDoc,
  type NotificationDoc,
} from "@/types/database";
import { formatDateID } from "@/lib/utils";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { LoadingState } from "@/components/ui/LoadingState";

function NotifikasiContent() {
  const { firebaseUser } = useAuth();
  const {
    permissionStatus,
    pluginOutdated,
    requestNotificationPermission,
    openNotificationSettings,
    sendTestNotification,
    refreshReadAnnouncements,
  } = useNotifications();
  const [items, setItems] = React.useState<NotificationDoc[]>([]);
  const [announcements, setAnnouncements] = React.useState<AnnouncementDoc[]>([]);
  const [readAnnIds, setReadAnnIds] = React.useState<Set<string>>(new Set());
  const [loading, setLoading] = React.useState(true);
  const [testMsg, setTestMsg] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (!firebaseUser) return;
    let active = true;
    Promise.all([
      getUserNotifications(firebaseUser.uid).catch(() => []),
      listPublishedAnnouncements().catch(() => []),
      getUserReadAnnouncementIds(firebaseUser.uid).catch(() => new Set<string>()),
    ])
      .then(([notifs, anns, reads]) => {
        if (!active) return;
        setItems(notifs);
        setAnnouncements(anns);
        setReadAnnIds(reads);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [firebaseUser]);

  const handleMarkRead = async (id: string) => {
    await markNotificationRead(id).catch(() => {});
    setItems((prev) =>
      prev.map((n) => (n.notificationId === id ? { ...n, readStatus: true } : n))
    );
  };

  const handleMarkAllRead = async () => {
    const unread = items.filter((n) => !n.readStatus);
    await Promise.all(
      unread.map((n) => markNotificationRead(n.notificationId).catch(() => {}))
    );
    setItems((prev) => prev.map((n) => ({ ...n, readStatus: true })));
  };

  const handleReadAnnouncement = async (id: string) => {
    if (!firebaseUser) return;
    await markAnnouncementRead(id, firebaseUser.uid).catch(() => {});
    setReadAnnIds((prev) => {
      const next = new Set(prev);
      next.add(id);
      return next;
    });
    void refreshReadAnnouncements();
  };

  const handleTest = async () => {
    const res = await sendTestNotification();
    setTestMsg(res.detail);
  };

  const unreadCount = items.filter((n) => !n.readStatus).length;

  return (
    <div className="mx-auto max-w-5xl space-y-5 px-3.5 py-4 pb-10 sm:px-6 sm:py-8">
      <div className="flex flex-wrap items-center justify-between gap-2 sm:items-end">
        <div className="hidden sm:block">
          <p className="text-[11px] font-extrabold tracking-[0.12em] text-navy-800 uppercase">
            Pusat Komunikasi
          </p>
          <h1 className="mt-1 text-3xl font-extrabold text-ink">
            Pengumuman &amp; Notifikasi
          </h1>
        </div>
        {unreadCount > 0 ? (
          <Button variant="outline" size="sm" onClick={handleMarkAllRead}>
            <CheckCheck className="h-4 w-4" aria-hidden="true" />
            Tandai Semua Dibaca ({unreadCount})
          </Button>
        ) : null}
      </div>

      <PortalNav />

      {pluginOutdated ? (
        <Alert variant="warning">
          <p className="font-semibold">
            APK Satupena di HP Anda masih versi lama sehingga dialog izin
            notifikasi native belum tersedia.
          </p>
          <Link
            href="/unduh"
            className="mt-2 inline-flex min-h-[36px] items-center rounded-lg bg-[#0756a8] px-3 text-xs font-bold text-white"
          >
            Unduh &amp; Perbarui ke v1.2.2
          </Link>
        </Alert>
      ) : null}

      {/* Pengaturan Notifikasi HP Nyata */}
      <Card className="border-[#b7d3ec] bg-[#f4f9ff]">
        <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#0756a8] text-white">
              <BellRing className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <p className="text-[14px] font-extrabold text-ink">
                {permissionStatus === "granted"
                  ? "Notifikasi HP Aktif"
                  : "Aktifkan Notifikasi HP"}
              </p>
              <p className="mt-0.5 text-[12.5px] leading-relaxed text-ink-muted">
                Dapatkan pemberitahuan bunyi &amp; popup layar langsung saat ada
                pengumuman, jadwal kegiatan, atau sertifikat terbit (selama
                aplikasi aktif/di latar belakang).
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            {permissionStatus === "denied" ? (
              <Button
                size="sm"
                onClick={() => void openNotificationSettings()}
                className="min-h-[42px]"
              >
                <Bell className="h-4 w-4" aria-hidden="true" />
                Buka Pengaturan Notifikasi HP
              </Button>
            ) : permissionStatus !== "granted" ? (
              <Button
                size="sm"
                onClick={() => void requestNotificationPermission()}
                className="min-h-[42px]"
              >
                <Bell className="h-4 w-4" aria-hidden="true" />
                Aktifkan
              </Button>
            ) : null}
            <Button
              size="sm"
              variant="outline"
              onClick={() => void handleTest()}
              className="min-h-[42px]"
            >
              <Send className="h-4 w-4" aria-hidden="true" />
              Uji Notifikasi Sekarang
            </Button>
          </div>
        </CardContent>
      </Card>

      {testMsg ? <Alert variant="info">{testMsg}</Alert> : null}

      {/* Pengumuman Resmi Organisasi */}
      <section className="space-y-3">
        <h2 className="flex items-center gap-2 text-lg font-extrabold text-ink">
          <Megaphone className="h-5 w-5 text-[#0756a8]" aria-hidden="true" />
          Pengumuman Organisasi ({announcements.length})
        </h2>
        {loading ? (
          <LoadingState label="Memuat pengumuman..." />
        ) : announcements.length === 0 ? (
          <EmptyState
            icon={Megaphone}
            title="Belum ada pengumuman resmi"
            description="Pengumuman tersemat dan informasi penting pengurus akan tampil di sini."
          />
        ) : (
          <div className="space-y-3">
            {announcements.map((a) => {
              const isRead = readAnnIds.has(a.announcementId);
              return (
                <Card
                  key={a.announcementId}
                  className={
                    a.isPinned
                      ? "border-[#0756a8]/50 bg-[#f8fbff]"
                      : isRead
                        ? "opacity-85"
                        : "border-[#b7d3ec]"
                  }
                >
                  <CardContent className="space-y-2 p-4">
                    <div className="flex flex-wrap items-center gap-2">
                      {a.isPinned ? (
                        <Badge variant="gold">
                          <Pin className="mr-1 h-3 w-3" aria-hidden="true" />
                          Disematkan
                        </Badge>
                      ) : null}
                      <Badge variant="navy">
                        {ANNOUNCEMENT_CATEGORY_LABELS[a.category]}
                      </Badge>
                      {!isRead ? <Badge variant="danger">Baru</Badge> : null}
                      <span className="text-xs text-ink-muted">
                        {formatDateID(a.publishedAt ?? a.updatedAt)}
                      </span>
                    </div>
                    <h3 className="text-[15px] font-bold text-ink">{a.title}</h3>
                    <p className="whitespace-pre-line text-[13.5px] leading-relaxed text-ink-muted">
                      {a.body}
                    </p>
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      {a.relatedPath && a.relatedPath !== "/portal/notifikasi" ? (
                        <Link
                          href={a.relatedPath}
                          className="text-xs font-bold text-[#0756a8] hover:underline underline-offset-4"
                        >
                          Buka informasi terkait &rarr;
                        </Link>
                      ) : null}
                      {!isRead ? (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => void handleReadAnnouncement(a.announcementId)}
                          className="ml-auto min-h-[36px]"
                        >
                          Tandai Sudah Dibaca
                        </Button>
                      ) : null}
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </section>

      {/* Notifikasi Pribadi */}
      <section className="space-y-3">
        <h2 className="flex items-center gap-2 text-lg font-extrabold text-ink">
          <Bell className="h-5 w-5 text-[#0756a8]" aria-hidden="true" />
          Notifikasi Akun ({items.length})
        </h2>
        {loading ? (
          <LoadingState label="Memuat notifikasi..." />
        ) : items.length === 0 ? (
          <EmptyState
            icon={Bell}
            title="Belum ada notifikasi pribadi"
            description="Status pendaftaran, moderasi karya, dan sertifikat Anda akan tercatat di sini."
          />
        ) : (
          <div className="space-y-2.5">
            {items.map((n) => (
              <Card
                key={n.notificationId}
                className={n.readStatus ? "opacity-80" : "border-[#b7d3ec]"}
              >
                <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-start sm:justify-between">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      {!n.readStatus ? <Badge variant="danger">Baru</Badge> : null}
                      <span className="text-xs text-ink-muted">
                        {formatDateID(n.createdAt)}
                      </span>
                    </div>
                    <h3 className="text-[14px] font-bold text-ink">{n.title}</h3>
                    <p className="text-[13px] text-ink-muted">{n.message}</p>
                    {n.relatedPath ? (
                      <Link
                        href={n.relatedPath}
                        className="inline-block pt-1 text-xs font-bold text-[#0756a8] hover:underline"
                      >
                        Buka halaman terkait &rarr;
                      </Link>
                    ) : null}
                  </div>
                  {!n.readStatus ? (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => void handleMarkRead(n.notificationId)}
                    >
                      Tandai dibaca
                    </Button>
                  ) : null}
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

export default function PortalNotifikasiPage() {
  return (
    <ProtectedRoute>
      <NotifikasiContent />
    </ProtectedRoute>
  );
}
