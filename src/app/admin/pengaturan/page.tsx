"use client";

import * as React from "react";
import {
  Camera,
  CheckCircle2,
  Copy,
  Fingerprint,
  KeyRound,
  Loader2,
  MailCheck,
  Plus,
  Save,
  Trash2,
  UserCheck,
  XCircle,
} from "lucide-react";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import { AdminNav } from "@/components/admin/AdminNav";
import { useAuth } from "@/context/AuthContext";
import { getSiteConfig } from "@/lib/firebase/queries";
import {
  listAllUsers,
  saveSiteConfig,
  updateUserRole,
} from "@/lib/admin/content-service";
import {
  isBiometricLockEnabled,
  markBiometricUnlockedThisSession,
  promptBiometricAuth,
  setBiometricLockEnabled,
} from "@/lib/native/satupenaNative";
import {
  createStaffInvite,
  listStaffApplications,
  listStaffInvites,
  resolveStaffApplication,
  revokeStaffInvite,
} from "@/lib/phase2/staff-auth";
import { ROLE_LABELS } from "@/lib/auth/permissions";
import {
  USER_ROLES,
  type AccountStatus,
  type StaffApplicationDoc,
  type StaffInviteDoc,
  type StaffTargetRole,
  type StaffTrack,
  type UserDoc,
  type UserRole,
} from "@/types/database";
import { formatDateID } from "@/lib/utils";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { LoadingState } from "@/components/ui/LoadingState";

function AdminPengaturanContent() {
  const { firebaseUser, profile } = useAuth();
  const isSuperAdmin = profile?.role === "SUPER_ADMIN";
  const canApproveStaff = profile?.role === "SUPER_ADMIN" || profile?.role === "ADMIN";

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
  const [staffApps, setStaffApps] = React.useState<StaffApplicationDoc[]>([]);
  const [invites, setInvites] = React.useState<StaffInviteDoc[]>([]);
  const [inviteTrack, setInviteTrack] = React.useState<StaffTrack>("ADMIN");
  const [inviteRole, setInviteRole] = React.useState<StaffTargetRole>("ADMIN");
  const [inviteHours, setInviteHours] = React.useState("72");
  const [inviteNote, setInviteNote] = React.useState("");
  const [inviteBusy, setInviteBusy] = React.useState(false);
  const [bioActive, setBioActive] = React.useState(false);
  const [bioBusy, setBioBusy] = React.useState(false);
  const [msg, setMsg] = React.useState<string | null>(null);
  const [err, setErr] = React.useState<string | null>(null);

  const actor = React.useMemo(
    () => ({ uid: firebaseUser?.uid ?? "", email: firebaseUser?.email ?? null, role: profile?.role }),
    [firebaseUser, profile]
  );

  React.useEffect(() => {
    let active = true;
    Promise.all([
      getSiteConfig(),
      isSuperAdmin ? listAllUsers() : Promise.resolve([]),
      canApproveStaff ? listStaffApplications().catch(() => []) : Promise.resolve([]),
      isSuperAdmin ? listStaffInvites().catch(() => []) : Promise.resolve([]),
    ])
      .then(([cfg, userList, staffList, inviteList]) => {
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
        setStaffApps(staffList);
        setInvites(inviteList);
        if (firebaseUser?.uid) {
          setBioActive(isBiometricLockEnabled(firebaseUser.uid));
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [isSuperAdmin, canApproveStaff, firebaseUser?.uid]);

  const handleCreateInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    setInviteBusy(true);
    setErr(null);
    setMsg(null);
    try {
      const created = await createStaffInvite({
        track: inviteTrack,
        targetRole: inviteTrack === "ADMIN" ? "ADMIN" : inviteRole,
        expiresInHours: Number(inviteHours) || 72,
        note: inviteNote,
        actor,
      });
      setInvites(await listStaffInvites());
      setInviteNote("");
      setMsg(`Kode undangan ${created.code} berhasil dibuat (berlaku sekali pakai).`);
    } catch (error) {
      setErr(error instanceof Error ? error.message : "Gagal membuat kode undangan.");
    } finally {
      setInviteBusy(false);
    }
  };

  const handleRevokeInvite = async (code: string) => {
    setErr(null);
    setMsg(null);
    try {
      await revokeStaffInvite(code);
      setInvites(await listStaffInvites());
      setMsg(`Kode undangan ${code} dinonaktifkan.`);
    } catch (error) {
      setErr(error instanceof Error ? error.message : "Gagal menonaktifkan kode.");
    }
  };

  const handleCopyCode = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setMsg(`Kode ${code} disalin ke papan klip.`);
    } catch {
      setMsg(`Salin kode secara manual: ${code}`);
    }
  };

  const handleToggleBiometric = async () => {
    if (!firebaseUser?.uid) return;
    setErr(null);
    setMsg(null);
    if (bioActive) {
      setBiometricLockEnabled(firebaseUser.uid, false);
      setBioActive(false);
      setMsg("Kunci sidik jari dimatikan. Aplikasi akan langsung masuk saat dibuka.");
      return;
    }
    setBioBusy(true);
    const res = await promptBiometricAuth({
      title: "Aktifkan Sidik Jari / Wajah",
      subtitle: "Verifikasi perangkat Anda untuk masuk cepat",
    });
    setBioBusy(false);
    if (res.verified) {
      setBiometricLockEnabled(firebaseUser.uid, true);
      markBiometricUnlockedThisSession(firebaseUser.uid);
      setBioActive(true);
      setMsg("Masuk cepat sidik jari / wajah berhasil diaktifkan.");
    } else {
      setErr(res.error || "Aktivasi sidik jari dibatalkan atau belum tersedia di perangkat ini.");
    }
  };

  const handleStaffDecision = async (
    app: StaffApplicationDoc,
    decision: "APPROVED" | "REJECTED",
    roleOverride?: StaffTargetRole
  ) => {
    setErr(null);
    setMsg(null);
    try {
      await resolveStaffApplication({
        application: app,
        decision,
        roleOverride,
        actor,
      });
      setStaffApps(await listStaffApplications());
      setMsg(
        decision === "APPROVED"
          ? `${app.fullName} disetujui sebagai ${ROLE_LABELS[roleOverride ?? app.targetRole]}.`
          : `Pengajuan ${app.fullName} ditolak.`
      );
    } catch (error) {
      setErr(error instanceof Error ? error.message : "Gagal memproses pengajuan.");
    }
  };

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
    <div className="mx-auto max-w-6xl space-y-5 px-3.5 py-4 pb-10 sm:px-6 sm:py-8">
      <div>
        <p className="text-[11px] font-extrabold tracking-[0.12em] text-navy-800 uppercase">
          Konfigurasi &amp; Keamanan
        </p>
        <h1 className="mt-1 text-xl font-extrabold text-ink sm:text-3xl">
          Pengaturan &amp; Persetujuan Pengurus
        </h1>
      </div>

      <AdminNav />

      {msg ? <Alert variant="success">{msg}</Alert> : null}
      {err ? <Alert variant="error">{err}</Alert> : null}

      {/* Pengaturan Kunci Sidik Jari / Wajah Perangkat */}
      <Card className="border-[#b7c7df] bg-[#f4f7fc]">
        <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#092f68] text-white">
              <Fingerprint className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <p className="text-[14px] font-extrabold text-ink">
                Masuk Cepat Sidik Jari / Wajah
              </p>
              <p className="mt-0.5 text-[12.5px] text-ink-muted">
                {bioActive
                  ? "Aktif: aplikasi meminta sidik jari/wajah setiap kali dibuka kembali."
                  : "Nonaktif: akun langsung masuk ke panel pengurus."}
              </p>
            </div>
          </div>
          <Button
            type="button"
            variant={bioActive ? "outline" : "primary"}
            disabled={bioBusy}
            onClick={() => void handleToggleBiometric()}
            className={!bioActive ? "min-h-[42px] bg-[#092f68] hover:bg-[#072452]" : "min-h-[42px]"}
          >
            <Fingerprint className="h-4 w-4" aria-hidden="true" />
            {bioActive ? "Matikan Kunci Biometrik" : "Aktifkan Sidik Jari"}
          </Button>
        </CardContent>
      </Card>

      {loading ? (
        <LoadingState label="Memuat pengaturan..." />
      ) : (
        <>
          {/* Kode Undangan Admin & Pengurus (Khusus Super Admin) */}
          {isSuperAdmin ? (
            <Card className="border-[#cbdceb]">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <KeyRound className="h-4.5 w-4.5 text-[#092f68]" aria-hidden="true" />
                  Kode Undangan Admin &amp; Pengurus (Khusus Super Admin)
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <p className="text-xs leading-relaxed text-ink-muted">
                  Pendaftaran jalur <strong>Admin</strong> wajib memasukkan kode undangan
                  sekali pakai dari sini agar tidak sembarang orang bisa mendaftar.
                </p>
                <form onSubmit={handleCreateInvite} className="grid gap-3 sm:grid-cols-4">
                  <select
                    aria-label="Jalur kode undangan"
                    value={inviteTrack}
                    onChange={(e) => {
                      const next = e.target.value as StaffTrack;
                      setInviteTrack(next);
                      setInviteRole(next === "ADMIN" ? "ADMIN" : "CONTENT_MANAGER");
                    }}
                    className="flex min-h-[42px] w-full rounded-xl border border-border-strong bg-surface px-3 text-sm"
                  >
                    <option value="ADMIN">Jalur Admin</option>
                    <option value="PENGURUS">Jalur Pengurus</option>
                  </select>
                  <select
                    aria-label="Masa berlaku kode"
                    value={inviteHours}
                    onChange={(e) => setInviteHours(e.target.value)}
                    className="flex min-h-[42px] w-full rounded-xl border border-border-strong bg-surface px-3 text-sm"
                  >
                    <option value="24">Berlaku 24 Jam</option>
                    <option value="72">Berlaku 3 Hari</option>
                    <option value="168">Berlaku 7 Hari</option>
                  </select>
                  <input
                    type="text"
                    placeholder="Catatan penerima (opsional)"
                    value={inviteNote}
                    onChange={(e) => setInviteNote(e.target.value)}
                    className="flex min-h-[42px] w-full rounded-xl border border-border-strong bg-surface px-3 text-sm"
                  />
                  <Button
                    type="submit"
                    disabled={inviteBusy}
                    className="min-h-[42px] bg-[#092f68] hover:bg-[#072452]"
                  >
                    <Plus className="h-4 w-4" aria-hidden="true" />
                    Buat Kode
                  </Button>
                </form>

                {invites.length === 0 ? (
                  <p className="text-xs text-ink-muted">Belum ada kode undangan yang dibuat.</p>
                ) : (
                  <div className="space-y-2">
                    {invites.map((inv) => {
                      const used = Boolean(inv.usedByUid);
                      const statusLabel = used
                        ? "TERPAKAI"
                        : !inv.active
                          ? "NONAKTIF"
                          : "AKTIF";
                      return (
                        <div
                          key={inv.code}
                          className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-paper p-3 text-xs"
                        >
                          <div>
                            <div className="flex flex-wrap items-center gap-1.5">
                              <code className="font-mono text-[13px] font-extrabold text-[#092f68]">
                                {inv.code}
                              </code>
                              <Badge variant={inv.track === "ADMIN" ? "gold" : "navy"}>
                                {inv.track}
                              </Badge>
                              <Badge
                                variant={
                                  statusLabel === "AKTIF"
                                    ? "success"
                                    : statusLabel === "TERPAKAI"
                                      ? "neutral"
                                      : "danger"
                                }
                              >
                                {statusLabel}
                              </Badge>
                            </div>
                            <p className="mt-1 text-ink-muted">
                              Berakhir {formatDateID(inv.expiresAt)}
                              {inv.note ? ` · ${inv.note}` : ""}
                              {inv.usedByEmail ? ` · Dipakai oleh ${inv.usedByEmail}` : ""}
                            </p>
                          </div>
                          <div className="flex gap-1.5">
                            {statusLabel === "AKTIF" ? (
                              <>
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="outline"
                                  onClick={() => void handleCopyCode(inv.code)}
                                >
                                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                                  Salin
                                </Button>
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="ghost"
                                  onClick={() => void handleRevokeInvite(inv.code)}
                                >
                                  <Trash2 className="h-3.5 w-3.5 text-rose-700" aria-hidden="true" />
                                </Button>
                              </>
                            ) : null}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </CardContent>
            </Card>
          ) : null}

          {/* Persetujuan Pendaftaran Pengurus & Admin */}
          {canApproveStaff ? (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <UserCheck className="h-4.5 w-4.5 text-[#092f68]" aria-hidden="true" />
                  Persetujuan Pengurus &amp; Admin ({staffApps.filter((a) => a.status === "PENDING").length} menunggu)
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {staffApps.length === 0 ? (
                  <p className="text-sm text-ink-muted">
                    Belum ada pengajuan pendaftaran Pengurus atau Admin baru.
                  </p>
                ) : (
                  staffApps.map((app) => {
                    const needsSuperAdmin = app.requestedTrack === "ADMIN" && !isSuperAdmin;
                    return (
                      <div
                        key={app.applicationId}
                        className="flex flex-col gap-3 rounded-xl border border-border bg-paper p-4 sm:flex-row sm:items-center sm:justify-between"
                      >
                        <div className="flex items-start gap-3">
                          {app.facePhotoUrl ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={app.facePhotoUrl}
                              alt={`Foto wajah ${app.fullName}`}
                              className="h-14 w-14 shrink-0 rounded-full border-2 border-emerald-500 object-cover"
                            />
                          ) : null}
                          <div>
                            <div className="flex flex-wrap items-center gap-1.5">
                              <Badge variant={app.requestedTrack === "ADMIN" ? "gold" : "navy"}>
                                {app.requestedTrack}
                              </Badge>
                              <Badge
                                variant={
                                  app.status === "APPROVED"
                                    ? "success"
                                    : app.status === "REJECTED"
                                      ? "danger"
                                      : "warning"
                                }
                              >
                                {app.status}
                              </Badge>
                              {app.requestedTrack === "PENGURUS" ? (
                                <Badge variant={app.emailVerified ? "success" : "warning"}>
                                  <MailCheck className="mr-1 h-3 w-3" aria-hidden="true" />
                                  Email
                                </Badge>
                              ) : (
                                <>
                                  <Badge variant={app.faceVerified ? "success" : "neutral"}>
                                    <Camera className="mr-1 h-3 w-3" aria-hidden="true" />
                                    Wajah{app.faceVerified ? "" : " (Opsional)"}
                                  </Badge>
                                  <Badge variant={app.biometricVerified ? "success" : "neutral"}>
                                    <Fingerprint className="mr-1 h-3 w-3" aria-hidden="true" />
                                    Sidik Jari{app.biometricVerified ? "" : " (Opsional)"}
                                  </Badge>
                                </>
                              )}
                            </div>
                            <p className="mt-1.5 text-[14px] font-bold text-ink">
                              {app.fullName} — <span className="font-normal text-ink-muted">{app.positionTitle}</span>
                            </p>
                            <p className="text-xs text-ink-muted">
                              {app.email} · Peran: {ROLE_LABELS[app.targetRole]}
                              {app.inviteCode ? ` · Kode: ${app.inviteCode}` : ""}
                            </p>
                          </div>
                        </div>

                        {app.status === "PENDING" ? (
                          needsSuperAdmin ? (
                            <span className="text-xs font-semibold text-amber-800">
                              Menunggu persetujuan Super Admin
                            </span>
                          ) : (
                            <div className="flex flex-wrap gap-2">
                              <Button
                                size="sm"
                                onClick={() => void handleStaffDecision(app, "APPROVED")}
                                className="bg-[#092f68] hover:bg-[#072452]"
                              >
                                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                                Setujui
                              </Button>
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => void handleStaffDecision(app, "REJECTED")}
                                className="text-rose-700"
                              >
                                <XCircle className="h-4 w-4" aria-hidden="true" />
                                Tolak
                              </Button>
                            </div>
                          )
                        ) : null}
                      </div>
                    );
                  })
                )}
              </CardContent>
            </Card>
          ) : null}

          <Card>
            <CardHeader>
              <CardTitle>Identitas Organisasi (satupena_site_config/general)</CardTitle>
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
    <ProtectedRoute allowedRoles={["SUPER_ADMIN", "ADMIN", "EDITOR", "CONTENT_MANAGER"]}>
      <AdminPengaturanContent />
    </ProtectedRoute>
  );
}
