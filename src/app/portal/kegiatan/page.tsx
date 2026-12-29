"use client";

import * as React from "react";
import Link from "next/link";
import { CalendarDays } from "lucide-react";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import { PortalNav } from "@/components/portal/PortalNav";
import { useAuth } from "@/context/AuthContext";
import { getUserEventRegistrations } from "@/lib/firebase/queries";
import type { EventRegistrationDoc } from "@/types/database";
import { formatDateID } from "@/lib/utils";
import { Badge } from "@/components/ui/Badge";
import { Card, CardContent } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { LoadingState } from "@/components/ui/LoadingState";
import { buttonClasses } from "@/components/ui/Button";

function PortalKegiatanContent() {
  const { firebaseUser } = useAuth();
  const [items, setItems] = React.useState<EventRegistrationDoc[]>([]);
  const [loading, setLoading] = React.useState(true);

  React.useEffect(() => {
    if (!firebaseUser) return;
    let active = true;
    getUserEventRegistrations(firebaseUser.uid)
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

  return (
    <div className="mx-auto max-w-5xl space-y-4 px-3.5 py-4 sm:space-y-6 sm:px-6 sm:py-8">
      <div>
        <p className="text-[11px] font-extrabold tracking-[0.12em] text-navy-800 uppercase">
          Portal Pribadi
        </p>
        <h1 className="mt-1 text-xl font-extrabold text-ink sm:text-3xl">
          Riwayat Kegiatan
        </h1>
      </div>

      <PortalNav />

      {loading ? (
        <LoadingState label="Memuat riwayat kegiatan..." />
      ) : items.length === 0 ? (
        <EmptyState
          icon={CalendarDays}
          title="Belum ada pendaftaran kegiatan"
          description="Kegiatan yang Anda daftarkan melalui halaman Agenda akan tercatat otomatis di sini."
          action={
            <Link
              href="/kegiatan"
              className={buttonClasses({ variant: "primary", size: "sm" })}
            >
              Jelajahi Agenda
            </Link>
          }
        />
      ) : (
        <div className="space-y-3">
          {items.map((reg) => (
            <Card key={reg.registrationId}>
              <CardContent className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="font-mono text-xs text-ink-muted">
                    ID: {reg.eventId}
                  </p>
                  <p className="mt-1 text-sm font-semibold text-navy-900">
                    {reg.attendeeName}
                  </p>
                  <p className="text-xs text-ink-muted">
                    Didaftarkan pada {formatDateID(reg.createdAt)}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant="success">{reg.status}</Badge>
                  <Link
                    href={`/kegiatan/${reg.eventId}`}
                    className={buttonClasses({ variant: "outline", size: "sm" })}
                  >
                    Detail
                  </Link>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

export default function PortalKegiatanPage() {
  return (
    <ProtectedRoute>
      <PortalKegiatanContent />
    </ProtectedRoute>
  );
}
