"use client";

import * as React from "react";
import Link from "next/link";
import { Bell, CheckCheck } from "lucide-react";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import { PortalNav } from "@/components/portal/PortalNav";
import { useAuth } from "@/context/AuthContext";
import {
  getUserNotifications,
  markNotificationRead,
} from "@/lib/firebase/queries";
import type { NotificationDoc } from "@/types/database";
import { formatDateID } from "@/lib/utils";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { LoadingState } from "@/components/ui/LoadingState";

function NotifikasiContent() {
  const { firebaseUser } = useAuth();
  const [items, setItems] = React.useState<NotificationDoc[]>([]);
  const [loading, setLoading] = React.useState(true);

  React.useEffect(() => {
    if (!firebaseUser) return;
    let active = true;
    getUserNotifications(firebaseUser.uid)
      .then((res) => {
        if (active) setItems(res);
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

  const unreadCount = items.filter((n) => !n.readStatus).length;

  return (
    <div className="mx-auto max-w-5xl space-y-4 px-3.5 py-4 sm:space-y-6 sm:px-6 sm:py-8">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[11px] font-extrabold tracking-[0.12em] text-navy-800 uppercase">
            Pusat Pemberitahuan
          </p>
          <h1 className="mt-1 text-xl font-extrabold text-ink sm:text-3xl">
            Notifikasi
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

      {loading ? (
        <LoadingState label="Memuat notifikasi..." />
      ) : items.length === 0 ? (
        <EmptyState
          icon={Bell}
          title="Belum ada notifikasi"
          description="Notifikasi asli dari peristiwa sistem (verifikasi anggota, penerbitan kartu, moderasi karya, pendaftaran kegiatan) akan muncul di sini."
        />
      ) : (
        <div className="space-y-3">
          {items.map((n) => (
            <Card
              key={n.notificationId}
              className={n.readStatus ? "opacity-80" : "border-navy-700/40"}
            >
              <CardContent className="flex flex-col gap-3 p-5 sm:flex-row sm:items-start sm:justify-between">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    {!n.readStatus ? <Badge variant="gold">Baru</Badge> : null}
                    <span className="text-xs text-ink-muted">
                      {formatDateID(n.createdAt)}
                    </span>
                  </div>
                  <h2 className="text-sm font-semibold text-navy-900">
                    {n.title}
                  </h2>
                  <p className="text-sm text-ink-muted">{n.message}</p>
                  {n.relatedPath ? (
                    <Link
                      href={n.relatedPath}
                      className="inline-block pt-1 text-xs font-medium text-navy-800 hover:underline underline-offset-4"
                    >
                      Buka halaman terkait &rarr;
                    </Link>
                  ) : null}
                </div>
                {!n.readStatus ? (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => handleMarkRead(n.notificationId)}
                  >
                    Tandai dibaca
                  </Button>
                ) : null}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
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
