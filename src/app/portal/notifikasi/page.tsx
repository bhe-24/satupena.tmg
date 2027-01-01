"use client";

import * as React from "react";
import Link from "next/link";
import {
  Bell,
  BellRing,
  CheckCheck,
  CheckCircle2,
  Megaphone,
  Pin,
  Send,
} from "lucide-react";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import { useNotifications } from "@/context/NotificationContext";
import { ANNOUNCEMENT_CATEGORY_LABELS } from "@/types/database";
import { formatDateID } from "@/lib/utils";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { LoadingState } from "@/components/ui/LoadingState";
import { APP_VERSION } from "@/lib/platform";

function NotifikasiContent() {
  const {
    notifications,
    announcements,
    readAnnouncementIds,
    notificationsLoaded,
    unreadCount,
    unreadNotifications,
    unreadAnnouncements,
    permissionStatus,
    notificationVerified,
    pluginOutdated,
    requestNotificationPermission,
    openNotificationSettings,
    sendTestNotification,
    markNotificationAsRead,
    markAnnouncementAsRead,
    markAllAsRead,
  } = useNotifications();

  const [testing, setTesting] = React.useState(false);
  const [markingAll, setMarkingAll] = React.useState(false);
  const [testFeedback, setTestFeedback] = React.useState<{
    ok: boolean;
    detail: string;
  } | null>(null);

  const showSetupCard = permissionStatus !== "granted" || !notificationVerified;

  const handleTest = async () => {
    setTesting(true);
    setTestFeedback(null);
    try {
      const res = await sendTestNotification();
      setTestFeedback({ ok: res.verified, detail: res.detail });
    } finally {
      setTesting(false);
    }
  };

  const handleMarkAll = async () => {
    setMarkingAll(true);
    try {
      await markAllAsRead();
    } finally {
      setMarkingAll(false);
    }
  };

  return (
    <div className="mx-auto max-w-5xl space-y-4 px-3.5 py-4 pb-10 sm:space-y-5 sm:px-6 sm:py-8">
      <div className="hidden lg:block">
        <p className="text-[11px] font-extrabold tracking-[0.12em] text-navy-800 uppercase">
          Pusat Komunikasi
        </p>
        <h1 className="mt-1 text-3xl font-extrabold text-ink">
          Pengumuman &amp; Notifikasi
        </h1>
      </div>

      {/* Ringkasan jumlah belum dibaca & tombol jelas menghilangkan seluruh angka badge */}
      {unreadCount > 0 ? (
        <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-[#b7d3ec] bg-[#eef5fc] px-3.5 py-3">
          <div className="min-w-0">
            <p className="text-[13px] font-extrabold text-[#082c62]">
              {unreadCount} belum dibaca
            </p>
            <p className="text-[11.5px] text-ink-muted">
              {unreadAnnouncements > 0 && unreadNotifications > 0
                ? `${unreadAnnouncements} pengumuman · ${unreadNotifications} notifikasi akun`
                : unreadAnnouncements > 0
                  ? `${unreadAnnouncements} pengumuman baru`
                  : `${unreadNotifications} notifikasi akun baru`}
            </p>
          </div>
          <Button
            size="sm"
            variant="primary"
            disabled={markingAll}
            onClick={() => void handleMarkAll()}
            className="min-h-[38px]"
          >
            <CheckCheck className="h-4 w-4" aria-hidden="true" />
            Tandai Semua Dibaca
          </Button>
        </div>
      ) : null}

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
            Unduh &amp; Perbarui APK {APP_VERSION}
          </Link>
        </Alert>
      ) : null}

      {/* Kartu pengaturan notifikasi hanya tampil selama belum diizinkan atau belum terverifikasi muncul */}
      {showSetupCard ? (
        <Card className="border-[#b7d3ec] bg-[#f4f9ff]">
          <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#0756a8] text-white">
                <BellRing className="h-5 w-5" aria-hidden="true" />
              </span>
              <div>
                <p className="text-[14px] font-extrabold text-ink">
                  {permissionStatus === "granted"
                    ? "Verifikasi Notifikasi HP"
                    : "Aktifkan Notifikasi HP"}
                </p>
                <p className="mt-0.5 text-[12px] leading-relaxed text-ink-muted">
                  {permissionStatus === "granted"
                    ? "Tekan uji notifikasi untuk memastikan pemberitahuan benar-benar muncul di perangkat. Kartu ini akan otomatis tersembunyi setelah terverifikasi."
                    : "Izinkan notifikasi agar pengumuman resmi, kegiatan, dan info akun langsung muncul di HP Anda."}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              {permissionStatus === "denied" ? (
                <Button
                  size="sm"
                  onClick={() => void openNotificationSettings()}
                  className="min-h-[40px]"
                >
                  <Bell className="h-4 w-4" aria-hidden="true" />
                  Buka Pengaturan Notifikasi HP
                </Button>
              ) : permissionStatus !== "granted" ? (
                <Button
                  size="sm"
                  onClick={() => void requestNotificationPermission()}
                  className="min-h-[40px]"
                >
                  <Bell className="h-4 w-4" aria-hidden="true" />
                  Aktifkan
                </Button>
              ) : null}
              <Button
                size="sm"
                variant="outline"
                disabled={testing}
                onClick={() => void handleTest()}
                className="min-h-[40px]"
              >
                <Send className="h-4 w-4" aria-hidden="true" />
                {testing ? "Memverifikasi..." : "Uji Notifikasi"}
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : null}

      {testFeedback ? (
        <Alert variant={testFeedback.ok ? "success" : "warning"}>
          <span className="inline-flex items-start gap-2">
            {testFeedback.ok ? (
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            ) : null}
            <span>{testFeedback.detail}</span>
          </span>
        </Alert>
      ) : null}

      {/* Pengumuman Resmi Organisasi */}
      <section className="space-y-2.5">
        <h2 className="flex items-center gap-2 text-[15px] font-extrabold text-ink sm:text-lg">
          <Megaphone className="h-4.5 w-4.5 text-[#0756a8]" aria-hidden="true" />
          Pengumuman Organisasi ({announcements.length})
        </h2>
        {!notificationsLoaded ? (
          <LoadingState label="Memuat pengumuman..." />
        ) : announcements.length === 0 ? (
          <EmptyState
            icon={Megaphone}
            title="Belum ada pengumuman resmi"
            description="Pengumuman tersemat dan informasi penting pengurus akan tampil di sini."
          />
        ) : (
          <div className="space-y-2.5">
            {announcements.map((a) => {
              const isRead = readAnnouncementIds.has(a.announcementId);
              return (
                <Card
                  key={a.announcementId}
                  onClick={() => {
                    if (!isRead) void markAnnouncementAsRead(a.announcementId);
                  }}
                  className={
                    a.isPinned
                      ? "cursor-pointer border-[#0756a8]/50 bg-[#f8fbff]"
                      : isRead
                        ? "opacity-85"
                        : "cursor-pointer border-[#b7d3ec]"
                  }
                >
                  <CardContent className="space-y-2 p-3.5 sm:p-4">
                    <div className="flex flex-wrap items-center gap-1.5">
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
                      <span className="text-[11px] text-ink-muted">
                        {formatDateID(a.publishedAt ?? a.updatedAt)}
                      </span>
                    </div>
                    <h3 className="text-[14.5px] font-bold text-ink">{a.title}</h3>
                    <p className="whitespace-pre-line text-[13px] leading-relaxed text-ink-muted">
                      {a.body}
                    </p>
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      {a.relatedPath && a.relatedPath !== "/portal/notifikasi" ? (
                        <Link
                          href={a.relatedPath}
                          onClick={(e) => {
                            e.stopPropagation();
                            if (!isRead) void markAnnouncementAsRead(a.announcementId);
                          }}
                          className="text-xs font-bold text-[#0756a8] hover:underline underline-offset-4"
                        >
                          Buka informasi terkait &rarr;
                        </Link>
                      ) : null}
                      {!isRead ? (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={(e) => {
                            e.stopPropagation();
                            void markAnnouncementAsRead(a.announcementId);
                          }}
                          className="ml-auto min-h-[34px]"
                        >
                          Tandai Dibaca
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

      {/* Notifikasi Pribadi Akun */}
      <section className="space-y-2.5">
        <h2 className="flex items-center gap-2 text-[15px] font-extrabold text-ink sm:text-lg">
          <Bell className="h-4.5 w-4.5 text-[#0756a8]" aria-hidden="true" />
          Notifikasi Akun ({notifications.length})
        </h2>
        {!notificationsLoaded ? (
          <LoadingState label="Memuat notifikasi..." />
        ) : notifications.length === 0 ? (
          <EmptyState
            icon={Bell}
            title="Belum ada notifikasi pribadi"
            description="Status pendaftaran, moderasi karya, dan sertifikat Anda akan tercatat di sini."
          />
        ) : (
          <div className="space-y-2.5">
            {notifications.map((n) => (
              <Card
                key={n.notificationId}
                onClick={() => {
                  if (!n.readStatus) void markNotificationAsRead(n.notificationId);
                }}
                className={
                  n.readStatus ? "opacity-80" : "cursor-pointer border-[#b7d3ec]"
                }
              >
                <CardContent className="flex flex-col gap-2.5 p-3.5 sm:flex-row sm:items-start sm:justify-between sm:p-4">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {!n.readStatus ? <Badge variant="danger">Baru</Badge> : null}
                      <span className="text-[11px] text-ink-muted">
                        {formatDateID(n.createdAt)}
                      </span>
                    </div>
                    <h3 className="text-[14px] font-bold text-ink">{n.title}</h3>
                    <p className="text-[13px] text-ink-muted">{n.message}</p>
                    {n.relatedPath ? (
                      <Link
                        href={n.relatedPath}
                        onClick={(e) => {
                          e.stopPropagation();
                          if (!n.readStatus)
                            void markNotificationAsRead(n.notificationId);
                        }}
                        className="inline-block pt-1 text-xs font-bold text-[#0756a8] hover:underline"
                      >
                        Buka halaman terkait &rarr;
                      </Link>
                    ) : null}
                  </div>
                  {!n.readStatus ? (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={(e) => {
                        e.stopPropagation();
                        void markNotificationAsRead(n.notificationId);
                      }}
                      className="min-h-[34px] shrink-0"
                    >
                      Tandai Dibaca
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
