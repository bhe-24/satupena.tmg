"use client";

import * as React from "react";
import { Award, CheckCircle2 } from "lucide-react";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import { PortalNav } from "@/components/portal/PortalNav";
import { useAuth } from "@/context/AuthContext";
import { getUserCombinedContributions } from "@/lib/phase2/service";
import {
  CONTRIBUTION_TYPE_LABELS,
  type MemberContributionDoc,
} from "@/types/database";
import { formatDateID } from "@/lib/utils";
import { Badge } from "@/components/ui/Badge";
import { Card, CardContent } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { LoadingState } from "@/components/ui/LoadingState";

function PortalKontribusiContent() {
  const { firebaseUser } = useAuth();
  const [items, setItems] = React.useState<MemberContributionDoc[]>([]);
  const [loading, setLoading] = React.useState(true);

  React.useEffect(() => {
    if (!firebaseUser) return;
    let active = true;
    getUserCombinedContributions(firebaseUser.uid)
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
    <div className="mx-auto max-w-5xl space-y-3.5 px-3.5 py-4 pb-10 sm:space-y-5 sm:px-6 sm:py-8">
      <div className="hidden lg:block">
        <p className="text-[11px] font-extrabold tracking-[0.12em] text-navy-800 uppercase">
          Portal Anggota
        </p>
        <h1 className="mt-1 text-3xl font-extrabold text-ink">
          Riwayat Kontribusi
        </h1>
      </div>

      <p className="rounded-lg border border-border bg-[#f4f8fd] px-2.5 py-1.5 text-[11px] leading-snug text-ink-muted">
        Catatan keterlibatan Anda dalam karya, kegiatan, kepanitiaan, dan literasi
        Satupena Temanggung.
      </p>

      <PortalNav />

      {loading ? (
        <LoadingState label="Memuat riwayat kontribusi..." />
      ) : items.length === 0 ? (
        <EmptyState
          icon={Award}
          title="Belum ada riwayat kontribusi"
          description="Karya terbit, kehadiran kegiatan, dan peran yang diverifikasi pengurus akan tercatat rapi di sini."
        />
      ) : (
        <div className="space-y-3">
          {items.map((item) => (
            <Card key={item.contributionId}>
              <CardContent className="flex flex-col gap-2 p-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="navy">
                      {CONTRIBUTION_TYPE_LABELS[item.type]}
                    </Badge>
                    {item.verified ? (
                      <Badge variant="success">
                        <CheckCircle2 className="mr-1 h-3 w-3" aria-hidden="true" />
                        Terverifikasi
                      </Badge>
                    ) : null}
                  </div>
                  <h2 className="mt-1.5 text-[15px] font-bold text-ink">
                    {item.title}
                  </h2>
                  {item.notes ? (
                    <p className="mt-0.5 text-[13px] text-ink-muted">
                      {item.notes}
                    </p>
                  ) : null}
                </div>
                <span className="shrink-0 text-xs font-semibold text-ink-muted">
                  {formatDateID(item.date)}
                </span>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

export default function PortalKontribusiPage() {
  return (
    <ProtectedRoute>
      <PortalKontribusiContent />
    </ProtectedRoute>
  );
}
