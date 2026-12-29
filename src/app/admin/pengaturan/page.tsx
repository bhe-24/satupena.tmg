"use client";

import * as React from "react";
import { Loader2, Save } from "lucide-react";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import { AdminNav } from "@/components/admin/AdminNav";
import { useAuth } from "@/context/AuthContext";
import { getSiteConfig } from "@/lib/firebase/queries";
import {
  listAllUsers,
  saveSiteConfig,
  updateUserRole,
} from "@/lib/admin/content-service";
import { ROLE_LABELS } from "@/lib/auth/permissions";
import {
  USER_ROLES,
  type AccountStatus,
  type UserDoc,
  type UserRole,
} from "@/types/database";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { LoadingState } from "@/components/ui/LoadingState";

function AdminPengaturanContent() {
  const { firebaseUser, profile } = useAuth();
  const isSuperAdmin = profile?.role === "SUPER_ADMIN";

  const [orgName, setOrgName] = React.useState("Satupena Temanggung");
  const [tagline, setTagline] = React.useState("Ruang Bertemu, Berkarya, dan Bertumbuh.");
  const [description, setDescription] = React.useState("");
  const [vision, setVision] = React.useState("");
  const [missionText, setMissionText] = React.useState("");
  const [objectivesText, setObjectivesText] = React.useState("");
  const [instagramUrl, setInstagramUrl] = React.useState("");
  const [contactEmail, setContactEmail] = React.useState("");
  const [logoUrl, setLogoUrl] = React.useState("");
  const [loading, setLoading] = React.useState(true);
  const [saving, setSaving] = React.useState(false);

  const [users, setUsers] = React.useState<UserDoc[]>([]);
  const [msg, setMsg] = React.useState<string | null>(null);
  const [err, setErr] = React.useState<string | null>(null);

  const actor = React.useMemo(
    () => ({ uid: firebaseUser?.uid ?? "", role: profile?.role }),
    [firebaseUser, profile]
  );

  React.useEffect(() => {
    let active = true;
    Promise.all([
      getSiteConfig(),
      isSuperAdmin ? listAllUsers() : Promise.resolve([]),
    ])
      .then(([cfg, userList]) => {
        if (!active) return;
        if (cfg) {
          setOrgName(cfg.organizationName || "Satupena Temanggung");
          setTagline(cfg.tagline || "");
          setDescription(cfg.description || "");
          setVision(cfg.vision || "");
          setMissionText((cfg.mission ?? []).join("\n"));
          setObjectivesText((cfg.objectives ?? []).join("\n"));
          setInstagramUrl(cfg.instagramUrl || "");
          setContactEmail(cfg.contactEmail || "");
          setLogoUrl(cfg.logoUrl || "");
        }
        setUsers(userList);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [isSuperAdmin]);

  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMsg(null);
    setErr(null);
    try {
      await saveSiteConfig(
        {
          organizationName: orgName,
          tagline,
          description,
          vision,
          mission: missionText.split("\n").map((s) => s.trim()).filter(Boolean),
          objectives: objectivesText.split("\n").map((s) => s.trim()).filter(Boolean),
          instagramUrl: instagramUrl.trim() || undefined,
          contactEmail: contactEmail.trim() || undefined,
          logoUrl: logoUrl.trim() || null,
        },
        actor
      );
      setMsg("Pengaturan organisasi berhasil disimpan.");
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Gagal menyimpan pengaturan.");
    } finally {
      setSaving(false);
    }
  };

  const handleRoleChange = async (
    uid: string,
    role: UserRole,
    accountStatus: AccountStatus
  ) => {
    try {
      await updateUserRole(uid, role, accountStatus, actor);
      setUsers((prev) =>
        prev.map((u) => (u.uid === uid ? { ...u, role, accountStatus } : u))
      );
      setMsg(`Peran pengguna ${uid} diperbarui ke ${ROLE_LABELS[role]}.`);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Gagal mengubah peran pengguna.");
    }
  };

  return (
    <div className="mx-auto max-w-6xl space-y-4 px-3.5 py-4 sm:space-y-6 sm:px-6 sm:py-8">
      <div>
        <p className="text-[11px] font-extrabold tracking-[0.12em] text-navy-800 uppercase">
          Konfigurasi Sistem
        </p>
        <h1 className="mt-1 text-xl font-extrabold text-ink sm:text-3xl">
          Pengaturan &amp; Peran Akun
        </h1>
      </div>

      <AdminNav />

      {msg ? <Alert variant="success">{msg}</Alert> : null}
      {err ? <Alert variant="error">{err}</Alert> : null}

      {loading ? (
        <LoadingState label="Memuat pengaturan..." />
      ) : (
        <>
          <Card>
            <CardHeader>
              <CardTitle>Identitas Organisasi (siteConfig/general)</CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSaveConfig} className="space-y-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <Input label="Nama Organisasi" value={orgName} onChange={(e) => setOrgName(e.target.value)} required />
                  <Input label="Tagline" value={tagline} onChange={(e) => setTagline(e.target.value)} />
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="cfg-desc" className="block text-sm font-medium text-ink">
                    Deskripsi Organisasi
                  </label>
                  <textarea
                    id="cfg-desc"
                    rows={3}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    className="w-full rounded-lg border border-border-strong bg-surface p-3 text-sm"
                  />
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="cfg-vision" className="block text-sm font-medium text-ink">
                    Visi
                  </label>
                  <textarea
                    id="cfg-vision"
                    rows={2}
                    value={vision}
                    onChange={(e) => setVision(e.target.value)}
                    className="w-full rounded-lg border border-border-strong bg-surface p-3 text-sm"
                  />
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <label htmlFor="cfg-mission" className="block text-sm font-medium text-ink">
                      Misi (satu poin per baris)
                    </label>
                    <textarea
                      id="cfg-mission"
                      rows={4}
                      value={missionText}
                      onChange={(e) => setMissionText(e.target.value)}
                      className="w-full rounded-lg border border-border-strong bg-surface p-3 text-sm"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label htmlFor="cfg-obj" className="block text-sm font-medium text-ink">
                      Tujuan (satu poin per baris)
                    </label>
                    <textarea
                      id="cfg-obj"
                      rows={4}
                      value={objectivesText}
                      onChange={(e) => setObjectivesText(e.target.value)}
                      className="w-full rounded-lg border border-border-strong bg-surface p-3 text-sm"
                    />
                  </div>
                </div>
                <div className="grid gap-4 sm:grid-cols-3">
                  <Input label="URL Instagram" value={instagramUrl} onChange={(e) => setInstagramUrl(e.target.value)} />
                  <Input label="Email Kontak" type="email" value={contactEmail} onChange={(e) => setContactEmail(e.target.value)} />
                  <Input label="URL Logo Resmi (opsional)" value={logoUrl} onChange={(e) => setLogoUrl(e.target.value)} />
                </div>
                <Button type="submit" disabled={saving}>
                  {saving ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Save className="h-4 w-4" aria-hidden="true" />}
                  Simpan Pengaturan
                </Button>
              </form>
            </CardContent>
          </Card>

          {isSuperAdmin ? (
            <Card>
              <CardHeader>
                <CardTitle>Manajemen Peran Akun (Khusus Super Admin)</CardTitle>
              </CardHeader>
              <CardContent className="overflow-x-auto">
                <table className="w-full min-w-[600px] text-left text-xs">
                  <thead className="border-b border-border text-ink-muted">
                    <tr>
                      <th className="py-2 pr-4 font-medium">Nama / Email</th>
                      <th className="py-2 pr-4 font-medium">Peran</th>
                      <th className="py-2 font-medium">Status Akun</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {users.map((u) => (
                      <tr key={u.uid}>
                        <td className="py-3 pr-4">
                          <p className="font-semibold text-navy-900">{u.displayName}</p>
                          <p className="text-ink-muted">{u.email}</p>
                        </td>
                        <td className="py-3 pr-4">
                          <select
                            value={u.role}
                            onChange={(e) =>
                              handleRoleChange(
                                u.uid,
                                e.target.value as UserRole,
                                u.accountStatus
                              )
                            }
                            className="h-9 rounded-md border border-border-strong bg-surface px-2 text-xs"
                          >
                            {USER_ROLES.map((r) => (
                              <option key={r} value={r}>
                                {ROLE_LABELS[r]}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="py-3">
                          <select
                            value={u.accountStatus}
                            onChange={(e) =>
                              handleRoleChange(
                                u.uid,
                                u.role,
                                e.target.value as AccountStatus
                              )
                            }
                            className="h-9 rounded-md border border-border-strong bg-surface px-2 text-xs"
                          >
                            <option value="ACTIVE">ACTIVE</option>
                            <option value="SUSPENDED">SUSPENDED</option>
                            <option value="PENDING">PENDING</option>
                          </select>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </CardContent>
            </Card>
          ) : null}
        </>
      )}
    </div>
  );
}

export default function AdminPengaturanPage() {
  return (
    <ProtectedRoute allowedRoles={["SUPER_ADMIN", "ADMIN"]}>
      <AdminPengaturanContent />
    </ProtectedRoute>
  );
}
