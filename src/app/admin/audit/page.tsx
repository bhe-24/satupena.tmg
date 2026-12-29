"use client";

import * as React from "react";
import { ChevronDown, ChevronRight, History, Search } from "lucide-react";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import { AdminNav } from "@/components/admin/AdminNav";
import { listAuditLogs } from "@/lib/admin/content-service";
import type { AuditLogDoc } from "@/types/database";
import { formatDateID } from "@/lib/utils";
import { Badge } from "@/components/ui/Badge";
import { Card, CardContent } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { LoadingState } from "@/components/ui/LoadingState";

const ACTION_GROUPS = [
  { key: "ALL", label: "Semua Aktivitas" },
  { key: "EVENT", label: "Kegiatan & Presensi" },
  { key: "CERT", label: "Sertifikat" },
  { key: "RENEWAL", label: "Perpanjangan" },
  { key: "ANNOUNCEMENT", label: "Pengumuman" },
  { key: "ARCHIVE", label: "Arsip Digital" },
  { key: "CONTRIBUTION", label: "Kontribusi" },
];

function AdminAuditContent() {
  const [logs, setLogs] = React.useState<AuditLogDoc[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [search, setSearch] = React.useState("");
  const [group, setGroup] = React.useState("ALL");
  const [expandedId, setExpandedId] = React.useState<string | null>(null);

  React.useEffect(() => {
    let active = true;
    listAuditLogs(200)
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
    return logs.filter((l) => {
      const matchGroup =
        group === "ALL" ||
        l.action.toUpperCase().includes(group) ||
        (group === "EVENT" && l.action.toUpperCase().includes("ATTENDANCE"));
      const matchSearch =
        !q ||
        l.action.toLowerCase().includes(q) ||
        l.target.toLowerCase().includes(q) ||
        l.actorId.toLowerCase().includes(q);
      return matchGroup && matchSearch;
    });
  }, [logs, search, group]);

  return (
    <div className="mx-auto max-w-6xl space-y-5 px-3.5 py-4 pb-10 sm:px-6 sm:py-8">
      <div>
        <p className="text-[11px] font-extrabold tracking-[0.12em] text-navy-800 uppercase">
          Keamanan &amp; Transparansi
        </p>
        <h1 className="mt-1 text-xl font-extrabold text-ink sm:text-3xl">
          Audit Log (Tidak Dapat Diubah)
        </h1>
      </div>

      <AdminNav />

      <div className="flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1 max-w-sm">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted"
            aria-hidden="true"
          />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari aksi, target, atau actor ID..."
            className="flex min-h-[42px] w-full rounded-xl border border-border-strong bg-surface pl-9 pr-3 text-sm"
          />
        </div>
        <select
          value={group}
          onChange={(e) => setGroup(e.target.value)}
          aria-label="Filter kategori audit"
          className="min-h-[42px] rounded-xl border border-border-strong bg-surface px-3 text-sm"
        >
          {ACTION_GROUPS.map((g) => (
            <option key={g.key} value={g.key}>{g.label}</option>
          ))}
        </select>
      </div>

      {loading ? (
        <LoadingState label="Memuat catatan audit..." />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={History}
          title="Belum ada catatan audit"
          description="Perubahan penting oleh administrator, editor, dan panitia tercatat otomatis di sini."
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
                  <th className="px-4 py-3 font-medium">Detail</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filtered.map((log) => {
                  const open = expandedId === log.logId;
                  return (
                    <React.Fragment key={log.logId}>
                      <tr>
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
                        <td className="px-4 py-3">
                          <button
                            type="button"
                            onClick={() => setExpandedId(open ? null : log.logId)}
                            className="inline-flex items-center gap-1 font-bold text-[#092f68] cursor-pointer"
                          >
                            {open ? (
                              <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                            ) : (
                              <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                            )}
                            {open ? "Tutup" : "Lihat"}
                          </button>
                        </td>
                      </tr>
                      {open ? (
                        <tr className="bg-paper">
                          <td colSpan={5} className="px-4 py-3">
                            <p className="mb-1 text-[11px] font-semibold text-ink-muted">
                              Actor UID: <span className="font-mono text-ink">{log.actorId}</span>
                            </p>
                            <pre className="overflow-x-auto rounded-lg bg-white p-2.5 font-mono text-[11px] text-ink ring-1 ring-border">
                              {JSON.stringify(log.metadata ?? {}, null, 2)}
                            </pre>
                          </td>
                        </tr>
                      ) : null}
                    </React.Fragment>
                  );
                })}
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
