"use client";

import * as React from "react";
import {
  Activity,
  CheckCircle2,
  Database,
  Download,
  ExternalLink,
  RefreshCw,
  Smartphone,
  Terminal,
  XCircle,
} from "lucide-react";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import { AdminNav } from "@/components/admin/AdminNav";
import {
  fetchOperationalReportData,
  type OperationalReportData,
} from "@/lib/phase2/service";
import {
  ADMIN_APK_URL,
  APP_VERSION,
  MEMBER_APK_URL,
  RELEASES_PAGE_URL,
} from "@/lib/platform";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";

interface HealthPayload {
  status?: string;
  firebaseClientConfigured?: boolean;
  firebaseAdminConfigured?: boolean;
  aiModerationConfigured?: boolean;
  booksCollection?: string;
  timestamp?: string;
}

function StatusChip({ ok, label }: { ok?: boolean; label: string }) {
  return (
    <div className="flex items-center justify-between rounded-xl border border-border bg-paper px-3.5 py-2.5 text-sm">
      <span className="font-medium text-ink">{label}</span>
      {ok ? (
        <Badge variant="success">
          <CheckCircle2 className="mr-1 h-3 w-3" aria-hidden="true" />
          Aktif
        </Badge>
      ) : (
        <Badge variant="warning">
          <XCircle className="mr-1 h-3 w-3" aria-hidden="true" />
          Belum dikonfigurasi
        </Badge>
      )}
    </div>
  );
}

function DeveloperConsoleContent() {
  const [health, setHealth] = React.useState<HealthPayload | null>(null);
  const [counts, setCounts] = React.useState<OperationalReportData | null>(null);
  const [checking, setChecking] = React.useState(false);

  const runDiagnostics = React.useCallback(async () => {
    setChecking(true);
    try {
      const [res, rep] = await Promise.all([
        fetch("/api/health").then((r) => r.json()).catch(() => null),
        fetchOperationalReportData().catch(() => null),
      ]);
      setHealth(res);
      setCounts(rep);
    } finally {
      setChecking(false);
    }
  }, []);

  React.useEffect(() => {
    let active = true;
    Promise.all([
      fetch("/api/health").then((r) => r.json()).catch(() => null),
      fetchOperationalReportData().catch(() => null),
    ]).then(([res, rep]) => {
      if (!active) return;
      setHealth(res);
      setCounts(rep);
    });
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="mx-auto max-w-6xl space-y-5 px-3.5 py-4 pb-10 sm:px-6 sm:py-8">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[11px] font-extrabold tracking-[0.12em] text-navy-800 uppercase">
            Pemantauan Teknis
          </p>
          <h1 className="mt-1 flex items-center gap-2 text-xl font-extrabold text-ink sm:text-3xl">
            <Terminal className="h-6 w-6 text-[#092f68]" aria-hidden="true" />
            Konsol Developer &amp; Aplikasi
          </h1>
        </div>
        <Button size="sm" variant="outline" disabled={checking} onClick={() => void runDiagnostics()} className="min-h-[42px]">
          <RefreshCw className={`h-4 w-4 ${checking ? "animate-spin" : ""}`} aria-hidden="true" />
          Segarkan Diagnostik
        </Button>
      </div>

      <AdminNav />

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardContent className="space-y-3 p-5">
            <h2 className="flex items-center gap-2 text-base font-extrabold text-ink">
              <Activity className="h-4.5 w-4.5 text-[#092f68]" aria-hidden="true" />
              Status Backend &amp; Integrasi (/api/health)
            </h2>
            <StatusChip ok={health?.status === "ok"} label="API Server Next.js" />
            <StatusChip ok={health?.firebaseClientConfigured} label="Firebase Client SDK (Auth & Firestore)" />
            <StatusChip ok={health?.firebaseAdminConfigured} label="Firebase Admin SDK (Server Session)" />
            <StatusChip ok={health?.aiModerationConfigured} label="Moderasi Karya Otomatis (AI)" />
            <p className="text-xs text-ink-muted">
              Koleksi buku Satupena terisolasi pada:{" "}
              <code className="font-mono font-bold text-[#092f68]">
                {health?.booksCollection || "satupena_books"}
              </code>{" "}
              (terpisah dari koleksi <code>books</code> Cendekia Aksara).
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="space-y-3 p-5">
            <h2 className="flex items-center gap-2 text-base font-extrabold text-ink">
              <Smartphone className="h-4.5 w-4.5 text-[#092f68]" aria-hidden="true" />
              Distribusi Dual Aplikasi Android (.APK {APP_VERSION})
            </h2>
            <div className="space-y-2.5 text-sm">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-paper p-3">
                <div>
                  <p className="font-bold text-ink">Satupena Temanggung (Umum)</p>
                  <p className="font-mono text-xs text-ink-muted">id.satupena.temanggung</p>
                </div>
                <a href={MEMBER_APK_URL} className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#0756a8] px-3 text-xs font-bold text-white">
                  <Download className="h-3.5 w-3.5" aria-hidden="true" />
                  APK
                </a>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-paper p-3">
                <div>
                  <p className="font-bold text-ink">Satupena Pengurus (Admin/Dev)</p>
                  <p className="font-mono text-xs text-ink-muted">id.satupena.temanggung.admin</p>
                </div>
                <a href={ADMIN_APK_URL} className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#092f68] px-3 text-xs font-bold text-white">
                  <Download className="h-3.5 w-3.5" aria-hidden="true" />
                  APK
                </a>
              </div>
            </div>
            <a
              href={RELEASES_PAGE_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-xs font-bold text-[#092f68] hover:underline"
            >
              Buka halaman GitHub Releases
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            </a>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardContent className="space-y-3 p-5">
          <h2 className="flex items-center gap-2 text-base font-extrabold text-ink">
            <Database className="h-4.5 w-4.5 text-[#092f68]" aria-hidden="true" />
            Statistik Koleksi Firestore Langsung
          </h2>
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            {[
              { name: "satupena_users", count: counts?.usersCount ?? 0 },
              { name: "satupena_members", count: counts?.members.length ?? 0 },
              { name: "satupena_membership_renewals", count: counts?.renewals.length ?? 0 },
              { name: "satupena_events", count: counts?.events.length ?? 0 },
              { name: "satupena_event_registrations", count: counts?.registrations.length ?? 0 },
              { name: "satupena_certificates", count: counts?.certificates.length ?? 0 },
              { name: "satupena_works", count: counts?.works.length ?? 0 },
              { name: "satupena_books", count: counts?.booksCount ?? 0 },
              { name: "satupena_organization_archives", count: (counts?.archivesPublic ?? 0) + (counts?.archivesInternal ?? 0) },
              { name: "satupena_member_contributions", count: counts?.contributions.length ?? 0 },
              { name: "satupena_audit_logs (max 200)", count: counts?.auditLogs.length ?? 0 },
            ].map((c) => (
              <div key={c.name} className="rounded-xl border border-border bg-paper p-3">
                <p className="truncate font-mono text-[11px] text-ink-muted">{c.name}</p>
                <p className="mt-1 text-xl font-extrabold text-[#092f68] tabular-nums">{c.count}</p>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      <Alert variant="info" title="Catatan Notifikasi Latar Belakang (FCM)">
        Saat ini notifikasi popup layar, suara, dan getaran berjalan nyata melalui{" "}
        <code>@capacitor/local-notifications</code> + Firestore real-time selama
        aplikasi terbuka/aktif di latar belakang (tanpa risiko crash). Untuk push
        notification saat aplikasi benar-benar ditutup (<em>killed-app</em>),
        tambahkan berkas <code>google-services.json</code> Firebase Cloud Messaging
        di proyek Android pada tahap berikutnya.
      </Alert>
    </div>
  );
}

export default function AdminDeveloperPage() {
  return (
    <ProtectedRoute allowedRoles={["SUPER_ADMIN", "ADMIN"]}>
      <DeveloperConsoleContent />
    </ProtectedRoute>
  );
}
