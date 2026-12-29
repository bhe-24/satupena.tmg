"use client";

import * as React from "react";
import { History, Search } from "lucide-react";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import { AdminNav } from "@/components/admin/AdminNav";
import { listAuditLogs } from "@/lib/admin/content-service";
import type { AuditLogDoc } from "@/types/database";
import { formatDateID } from "@/lib/utils";
import { Badge } from "@/components/ui/Badge";
import { Card, CardContent } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { LoadingState } from "@/components/ui/LoadingState";

function AdminAuditContent() {
  const [logs, setLogs] = React.useState<AuditLogDoc[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [search, setSearch] = React.useState("");

  React.useEffect(() => {
    let active = true;
    listAuditLogs(150)
      .then((res) => {
        if (active) setLogs(res);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const filtered = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return logs;
    return logs.filter(
      (l) =>
        l.action.toLowerCase().includes(q) ||
        l.target.toLowerCase().includes(q) ||
        l.actorId.toLowerCase().includes(q)
    );
  }, [logs, search]);

  return (
    <div className="mx-auto max-w-6xl space-y-4 px-3.5 py-4 sm:space-y-6 sm:px-6 sm:py-8">
      <div>
        <p className="text-[11px] font-extrabold tracking-[0.12em] text-navy-800 uppercase">
          Keamanan &amp; Transparansi
        </p>
        <h1 className="mt-1 text-xl font-extrabold text-ink sm:text-3xl">
          Log Audit Administrator
        </h1>
      </div>

      <AdminNav />

      <div className="relative w-full max-w-sm">
        <Search
          className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted"
          aria-hidden="true"
        />
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Cari aksi, target, atau actor ID..."
          className="flex h-10 w-full rounded-lg border border-border-strong bg-surface pl-9 pr-3 text-sm"
        />
      </div>

      {loading ? (
        <LoadingState label="Memuat catatan audit..." />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={History}
          title="Belum ada catatan audit"
          description="Perubahan penting oleh administrator dan editor akan tercatat otomatis di sini."
        />
      ) : (
        <Card>
          <CardContent className="overflow-x-auto p-0">
            <table className="w-full min-w-[640px] text-left text-xs">
              <thead className="border-b border-border bg-paper text-ink-muted">
                <tr>
                  <th className="px-4 py-3 font-medium">Waktu</th>
                  <th className="px-4 py-3 font-medium">Aksi</th>
                  <th className="px-4 py-3 font-medium">Target</th>
                  <th className="px-4 py-3 font-medium">Peran</th>
                  <th className="px-4 py-3 font-medium">Actor UID</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filtered.map((log) => (
                  <tr key={log.logId}>
                    <td className="px-4 py-3 whitespace-nowrap text-ink-muted">
                      {formatDateID(log.timestamp)}
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant="navy">{log.action}</Badge>
                    </td>
                    <td className="px-4 py-3 font-mono text-ink">{log.target}</td>
                    <td className="px-4 py-3 text-ink-muted">
                      {log.actorRole || "-"}
                    </td>
                    <td className="px-4 py-3 font-mono text-[11px] text-ink-muted">
                      {log.actorId}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

export default function AdminAuditPage() {
  return (
    <ProtectedRoute allowedRoles={["SUPER_ADMIN", "ADMIN"]}>
      <AdminAuditContent />
    </ProtectedRoute>
  );
}
