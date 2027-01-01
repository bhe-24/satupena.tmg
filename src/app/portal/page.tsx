"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Award,
  Bell,
  BookOpenText,
  CalendarCheck,
  Check,
  ChevronRight,
  CreditCard,
  Download,
  Fingerprint,
  Info,
  Languages,
  RefreshCw,
  Share2,
  Shield,
  ShieldCheck,
  Sparkles,
  Trash2,
  UserPlus,
  X,
} from "lucide-react";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import { useAuth } from "@/context/AuthContext";
import { useAppMode } from "@/context/AppModeContext";
import { useLanguage, type AppLanguage } from "@/context/LanguageContext";
import { useNotifications } from "@/context/NotificationContext";
import { isAdminRole } from "@/lib/auth/permissions";
import { getMembershipValidityInfo } from "@/lib/membership/validity";
import { getUserApplication } from "@/lib/membership/service";
import {
  getNativeAppDiagnostics,
  isBiometricLockEnabled,
  markBiometricUnlockedThisSession,
  promptBiometricAuth,
  setBiometricLockEnabled,
} from "@/lib/native/satupenaNative";
import { getUserCertificates, submitRenewalRequest } from "@/lib/phase2/service";
import { getUserEventRegistrations } from "@/lib/firebase/queries";
import { listMyWorks } from "@/lib/works/service";
import { APP_SHARE_URL, APP_VERSION } from "@/lib/platform";
import type { MembershipApplicationDoc } from "@/types/database";
import { cn, formatDateID } from "@/lib/utils";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";

function getInitials(name: string): string {
  return (
    name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((p) => p[0] ?? "")
      .join("")
      .toUpperCase() || "ST"
  );
}

function estimateCacheBytes(): number {
  if (typeof window === "undefined") return 0;
  let total = 0;
  try {
    for (let i = 0; i < window.localStorage.length; i++) {
      const k = window.localStorage.key(i) ?? "";
      // Hanya hitung kunci non-auth/pengaturan UI
      if (
        k.startsWith("satupena_notif_seen_") ||
        k.startsWith("satupena_newyear_dismissed_")
      ) {
        total += (k.length + (window.localStorage.getItem(k)?.length ?? 0)) * 2;
      }
    }
  } catch {
    // Abaikan storage error
  }
  return total;
}

function formatBytes(bytes: number): string {
  if (bytes <= 0) return "0 KB";
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function PortalContent() {
  const router = useRouter();
  const { firebaseUser, profile, member, signOut, refreshProfile } = useAuth();
  const { isMemberApp } = useAppMode();
  const { lang, setLang, t } = useLanguage();
  const { unreadCount } = useNotifications();

  const [application, setApplication] =
    React.useState<MembershipApplicationDoc | null>(null);
  const [worksCount, setWorksCount] = React.useState(0);
  const [eventsCertsCount, setEventsCertsCount] = React.useState(0);
  const [renewing, setRenewing] = React.useState(false);
  const [feedback, setFeedback] = React.useState<{
    variant: "success" | "info" | "warning" | "error";
    text: string;
  } | null>(null);

  // Pengaturan lokal
  const [langModalOpen, setLangModalOpen] = React.useState(false);
  const [aboutModalOpen, setAboutModalOpen] = React.useState(false);
  const [logoutModalOpen, setLogoutModalOpen] = React.useState(false);
  const [cacheLabel, setCacheLabel] = React.useState("0 KB");
  const [bioAvailable, setBioAvailable] = React.useState(false);
  const [bioIsNative, setBioIsNative] = React.useState(false);
  const [bioEnabled, setBioEnabled] = React.useState(false);
  const [bioBusy, setBioBusy] = React.useState(false);

  const uid = firebaseUser?.uid ?? null;
  const isAdmin = isAdminRole(profile?.role);
  const validity = member ? getMembershipValidityInfo(member) : null;
  const currentYear = new Date().getFullYear();

  React.useEffect(() => {
    if (!uid) return;
    let active = true;

    Promise.all([
      listMyWorks(uid).catch(() => []),
      getUserEventRegistrations(uid).catch(() => []),
      getUserCertificates(uid).catch(() => []),
      member ? Promise.resolve(null) : getUserApplication(uid).catch(() => null),
    ]).then(([works, regs, certs, app]) => {
      if (!active) return;
      setWorksCount(works.length);
      setEventsCertsCount(regs.length + certs.length);
      setApplication(app);
    });

    void getNativeAppDiagnostics().then((diag) => {
      if (!active) return;
      setBioEnabled(isBiometricLockEnabled(uid));
      setBioIsNative(diag.isNative);
      setBioAvailable(
        diag.isNative
          ? diag.biometricAvailable
          : diag.biometricAvailable || false
      );
    });

    // Hitung ukuran cache lokal + Cache Storage PWA
    const computeCache = async () => {
      let bytes = estimateCacheBytes();
      try {
        if ("storage" in navigator && navigator.storage?.estimate) {
          const est = await navigator.storage.estimate();
          if (typeof est.usage === "number" && est.usage > 0 && est.usage < 200 * 1024 * 1024) {
            bytes = Math.max(bytes, est.usage);
          }
        }
      } catch {
        // Fallback localStorage estimate
      }
      if (active) setCacheLabel(formatBytes(bytes));
    };
    void computeCache();

    return () => {
      active = false;
    };
  }, [uid, member]);

  React.useEffect(() => {
    if (!langModalOpen && !aboutModalOpen && !logoutModalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setLangModalOpen(false);
        setAboutModalOpen(false);
        setLogoutModalOpen(false);
      }
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [langModalOpen, aboutModalOpen, logoutModalOpen]);

  const handleLogout = async () => {
    await signOut();
    router.replace("/");
  };

  const handleRequestRenewal = async () => {
    if (!member) return;
    setRenewing(true);
    setFeedback(null);
    try {
      await submitRenewalRequest({ member });
      await refreshProfile();
      setFeedback({
        variant: "success",
        text: "Pengajuan perpanjangan 5 tahun (gratis) telah dikirim ke pengurus.",
      });
    } catch (err) {
      setFeedback({
        variant: "error",
        text:
          err instanceof Error ? err.message : "Gagal mengajukan perpanjangan.",
      });
    } finally {
      setRenewing(false);
    }
  };

  const handleShareApp = async () => {
    const shareData = {
      title: "Satupena Temanggung",
      text: t.portal.shareMessage,
      url: APP_SHARE_URL,
    };
    try {
      if (typeof navigator !== "undefined" && navigator.share) {
        await navigator.share(shareData);
        return;
      }
    } catch {
      // User cancel atau fallback clipboard
    }
    try {
      await navigator.clipboard.writeText(`${t.portal.shareMessage}\n${APP_SHARE_URL}`);
      setFeedback({ variant: "success", text: t.portal.copiedShare });
    } catch {
      setFeedback({ variant: "info", text: APP_SHARE_URL });
    }
  };

  const handleToggleBiometric = async () => {
    if (!uid) return;
    setFeedback(null);
    if (!bioIsNative) {
      setFeedback({
        variant: "info",
        text: "Kunci biometrik (sidik jari / wajah) aktif di aplikasi Android Satupena pada perangkat yang mendukung sensor.",
      });
      return;
    }
    if (bioEnabled) {
      setBiometricLockEnabled(uid, false);
      setBioEnabled(false);
      setFeedback({ variant: "info", text: t.portal.bioDisabledMsg });
      return;
    }
    setBioBusy(true);
    const res = await promptBiometricAuth({
      title: "Aktifkan Kunci Biometrik",
      subtitle: "Verifikasi sidik jari atau wajah perangkat Anda",
    });
    setBioBusy(false);
    if (res.verified) {
      setBiometricLockEnabled(uid, true);
      markBiometricUnlockedThisSession(uid);
      setBioEnabled(true);
      setFeedback({ variant: "success", text: t.portal.bioEnabledMsg });
    } else {
      setFeedback({
        variant: "warning",
        text: res.error || t.portal.bioFailedMsg,
      });
    }
  };

  const handleClearCache = async () => {
    try {
      const toRemove: string[] = [];
      for (let i = 0; i < window.localStorage.length; i++) {
        const k = window.localStorage.key(i) ?? "";
        if (k.startsWith("satupena_notif_seen_")) {
          toRemove.push(k);
        }
      }
      toRemove.forEach((k) => window.localStorage.removeItem(k));

      if ("caches" in window) {
        const keys = await window.caches.keys();
        await Promise.all(keys.map((k) => window.caches.delete(k)));
      }
      setCacheLabel("0 KB");
      setFeedback({ variant: "success", text: t.portal.cacheCleared });
    } catch {
      setFeedback({ variant: "warning", text: t.portal.cacheCleared });
    }
  };

  const displayName =
    member?.fullName ||
    profile?.displayName ||
    firebaseUser?.displayName ||
    profile?.email?.split("@")[0] ||
    "Sahabat Literasi";
  const avatarSrc = member?.profilePhoto || profile?.photoURL || null;
  const subIdentity =
    member?.memberNumber || profile?.email || firebaseUser?.email || "";

  const memberStatusLabel = validity
    ? validity.effectiveStatus === "ACTIVE"
      ? t.portal.memberActive
      : validity.effectiveStatus === "EXPIRED"
        ? t.portal.memberExpired
        : validity.effectiveStatus === "PENDING_RENEWAL"
          ? t.portal.memberPendingRenewal
          : t.portal.memberInactive
    : t.portal.memberApplicant;

  const expireYear = member?.expiresAt
    ? String(new Date(member.expiresAt).getFullYear())
    : "";

  const gridItems = [
    {
      href: "/portal/kartu",
      label: t.portal.memberCard,
      icon: CreditCard,
    },
    {
      href: "/portal/karya",
      label: t.portal.myWorks,
      icon: BookOpenText,
    },
    {
      href: "/portal/kegiatan",
      label: lang === "id" ? "Kegiatan" : "Events",
      icon: CalendarCheck,
    },
    {
      href: "/portal/kontribusi",
      label: t.portal.contributions,
      icon: Award,
    },
    {
      href: "/portal/notifikasi",
      label: t.portal.announcements,
      icon: Bell,
      badge: unreadCount,
    },
    {
      href: "/kebijakan-privasi",
      label: t.portal.privacyPolicy,
      icon: ShieldCheck,
    },
    ...(isAdmin && !isMemberApp
      ? [
          {
            href: "/admin",
            label: t.portal.adminPanel,
            icon: Shield,
          },
        ]
      : []),
    ...(!member
      ? [
          {
            href: "/pendaftaran",
            label: t.portal.registerMember,
            icon: UserPlus,
          },
        ]
      : []),
  ];

  // Hanya sembunyikan baris Biometrik pada APK Android yang memang tidak memiliki sensor biometrik
  const showBiometricRow = !bioIsNative || bioAvailable;

  return (
    <div className="mx-auto max-w-2xl pb-10 lg:py-6">
      {/* Header Biru Profil (menyatu penuh di atas di mobile seperti referensi) */}
      <div className="relative overflow-hidden bg-gradient-to-b from-[#0756a8] via-[#0756a8] to-[#082c62] px-4 pb-11 pt-[calc(1.5rem+var(--safe-top))] text-white lg:rounded-t-3xl lg:px-6 lg:pt-6">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-10 -top-10 h-36 w-36 rounded-full bg-white/10"
        />
        <div className="relative flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            {avatarSrc ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={avatarSrc}
                alt={displayName}
                className="h-14 w-14 shrink-0 rounded-full border-2 border-white object-cover shadow-md"
              />
            ) : (
              <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full border-2 border-white/90 bg-white/18 text-lg font-extrabold text-white shadow-md">
                {getInitials(displayName)}
              </span>
            )}
            <div className="min-w-0">
              <p className="truncate text-[16px] font-extrabold leading-tight">
                {displayName}
              </p>
              <p className="mt-0.5 truncate font-mono text-[11.5px] text-[#dbeeff]">
                {subIdentity}
              </p>
            </div>
          </div>

          <Link
            href="/portal/profil"
            className="inline-flex min-h-[34px] shrink-0 items-center rounded-full bg-white px-3.5 text-[12px] font-extrabold text-[#0756a8] shadow-xs transition-colors hover:bg-[#e8f2fb]"
          >
            {t.portal.myProfile}
          </Link>
        </div>
      </div>

      <div className="relative z-10 -mt-7 space-y-3 px-3.5 lg:px-0">
        {/* Kartu Status Melayang 2 Kolom */}
        <div className="grid grid-cols-2 divide-x divide-border rounded-2xl border border-border bg-white py-3 shadow-[0_6px_20px_rgba(9,42,82,0.08)]">
          <Link
            href={member ? "/portal/kartu" : "/pendaftaran"}
            className="flex items-center gap-2.5 px-3.5 transition-colors hover:bg-[#f5f8fc]/70"
          >
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#fff8e9] text-[#9a7b3b]">
              <CreditCard className="h-4 w-4" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <p className="truncate text-[11px] font-medium text-ink-muted">
                {member && /^\d{4}$/.test(expireYear)
                  ? t.portal.validUntil(expireYear)
                  : t.portal.freeFiveYears}
              </p>
              <p className="truncate text-[12.5px] font-extrabold text-ink">
                {memberStatusLabel}
              </p>
            </div>
          </Link>

          <Link
            href="/portal/notifikasi"
            className="flex items-center gap-2.5 px-3.5 transition-colors hover:bg-[#f5f8fc]/70"
          >
            <span className="relative flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#e8f2fb] text-[#0756a8]">
              <Bell className="h-4 w-4" aria-hidden="true" />
              {unreadCount > 0 ? (
                <span className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full bg-[#e11d48] ring-2 ring-white" />
              ) : null}
            </span>
            <div className="min-w-0">
              <p className="truncate text-[11px] font-medium text-ink-muted">
                {t.portal.announcements}
              </p>
              <p className="truncate text-[12.5px] font-extrabold text-ink">
                {unreadCount > 0
                  ? t.portal.unreadCount(unreadCount)
                  : t.portal.allRead}
              </p>
            </div>
          </Link>
        </div>

        {/* Umpan balik aksi */}
        {feedback ? (
          <Alert variant={feedback.variant}>{feedback.text}</Alert>
        ) : null}

        {/* Pengingat perpanjangan 5 tahun jika sudah mendekati masa berakhir */}
        {validity?.reminderMessage ? (
          <Alert
            variant={validity.reminderWindow === "EXPIRED" ? "error" : "warning"}
            title={t.portal.renewReminderTitle}
          >
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <span>{validity.reminderMessage}</span>
              {validity.canRequestRenewal && member ? (
                <Button
                  size="sm"
                  variant="outline"
                  disabled={renewing}
                  onClick={() => void handleRequestRenewal()}
                >
                  <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                  {t.portal.renewButton}
                </Button>
              ) : null}
            </div>
          </Alert>
        ) : !member && application ? (
          <Link
            href="/pendaftaran"
            className="flex items-center justify-between gap-2 rounded-2xl border border-[#b7d3ec] bg-[#eef5fc] px-3.5 py-2.5 text-[12.5px]"
          >
            <span className="truncate text-ink">
              Pengajuan <strong>{application.registrationNumber}</strong> ·{" "}
              <strong className="text-[#0756a8]">{application.status}</strong>{" "}
              ({formatDateID(application.submissionDate)})
            </span>
            <ChevronRight className="h-4 w-4 shrink-0 text-[#0756a8]" aria-hidden="true" />
          </Link>
        ) : null}

        {/* Dua Kartu Ringkasan Berdampingan (ala Dari Saya / Untuk Saya) */}
        <div className="grid grid-cols-2 gap-2.5">
          <Link
            href="/portal/karya"
            className="relative flex flex-col justify-between overflow-hidden rounded-2xl border border-border bg-white p-3.5 shadow-[0_2px_8px_rgba(9,42,82,0.04)] transition-colors hover:border-[#b7d3ec]"
          >
            <span
              aria-hidden="true"
              className="absolute left-0 top-3 h-5 w-1 rounded-r-full bg-[#0756a8]"
            />
            <p className="text-[12px] font-semibold leading-snug text-ink-muted">
              {t.portal.myWorks}
            </p>
            <div className="mt-2 flex items-end justify-between gap-2">
              <p className="text-2xl font-extrabold leading-none text-ink tabular-nums">
                {worksCount}
              </p>
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#e8f2fb] text-[#0756a8]">
                <BookOpenText className="h-[18px] w-[18px]" aria-hidden="true" />
              </span>
            </div>
          </Link>

          <Link
            href="/portal/kegiatan"
            className="relative flex flex-col justify-between overflow-hidden rounded-2xl border border-border bg-white p-3.5 shadow-[0_2px_8px_rgba(9,42,82,0.04)] transition-colors hover:border-[#b7d3ec]"
          >
            <span
              aria-hidden="true"
              className="absolute left-0 top-3 h-5 w-1 rounded-r-full bg-[#087fc3]"
            />
            <p className="text-[12px] font-semibold leading-snug text-ink-muted">
              {t.portal.eventsAndCerts}
            </p>
            <div className="mt-2 flex items-end justify-between gap-2">
              <p className="text-2xl font-extrabold leading-none text-ink tabular-nums">
                {eventsCertsCount}
              </p>
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#e8f2fb] text-[#087fc3]">
                <CalendarCheck className="h-[18px] w-[18px]" aria-hidden="true" />
              </span>
            </div>
          </Link>
        </div>

        {/* Grid Ikon Layanan 4 Kolom */}
        <section
          aria-label="Menu layanan akun"
          className="rounded-2xl border border-border bg-white px-2 py-3.5 shadow-[0_2px_8px_rgba(9,42,82,0.04)]"
        >
          <div className="grid grid-cols-4 gap-y-4">
            {gridItems.map(({ href, label, icon: Icon, badge }) => (
              <Link
                key={href}
                href={href}
                className="flex flex-col items-center gap-1.5 px-1 text-center transition-opacity active:opacity-75"
              >
                <span className="relative flex h-10 w-10 items-center justify-center rounded-xl bg-[#f4f8fd] text-[#0756a8]">
                  <Icon className="h-5 w-5" aria-hidden="true" />
                  {badge && badge > 0 ? (
                    <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#e11d48] px-1 text-[9px] font-extrabold text-white ring-2 ring-white">
                      {badge > 9 ? "9+" : badge}
                    </span>
                  ) : null}
                </span>
                <span className="text-[11px] font-semibold leading-tight text-ink line-clamp-2">
                  {label}
                </span>
              </Link>
            ))}
          </div>
        </section>

        {/* Banner Undang Penulis Lain */}
        <button
          type="button"
          onClick={() => void handleShareApp()}
          className="flex w-full items-center gap-3 rounded-2xl border border-[#cbdceb] bg-gradient-to-r from-[#eef5fc] via-[#f6faff] to-[#fff8e9] px-3.5 py-3 text-left shadow-[0_2px_8px_rgba(9,42,82,0.03)] transition-colors hover:border-[#0756a8]/40 cursor-pointer"
        >
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#0756a8] text-white">
            <Sparkles className="h-5 w-5 text-[#f0dfb9]" aria-hidden="true" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[13.5px] font-extrabold text-[#082c62]">
              {t.portal.inviteTitle}
            </p>
            <p className="truncate text-[11.5px] text-ink-muted">
              {t.portal.inviteDesc}
            </p>
          </div>
          <ChevronRight className="h-4 w-4 shrink-0 text-[#0756a8]" aria-hidden="true" />
        </button>

        {/* Bagian Pengaturan */}
        <section className="overflow-hidden rounded-2xl border border-border bg-white shadow-[0_2px_8px_rgba(9,42,82,0.04)]">
          <p className="px-4 pt-3 pb-1 text-[11.5px] font-semibold text-ink-muted">
            {t.portal.settings}
          </p>
          <div className="divide-y divide-border/70">
            <button
              type="button"
              onClick={() => setLangModalOpen(true)}
              className="flex w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-[#f5f8fc] cursor-pointer"
            >
              <Languages className="h-4.5 w-4.5 shrink-0 text-ink" aria-hidden="true" />
              <span className="flex-1 text-[13.5px] font-semibold text-ink">
                {t.portal.language}
              </span>
              <span className="text-[12px] font-medium text-ink-muted">
                {t.portal.languageName}
              </span>
              <ChevronRight className="h-4 w-4 shrink-0 text-[#94a3b8]" aria-hidden="true" />
            </button>

            <Link
              href="/portal/notifikasi"
              className="flex items-center gap-3 px-4 py-3 transition-colors hover:bg-[#f5f8fc]"
            >
              <Bell className="h-4.5 w-4.5 shrink-0 text-ink" aria-hidden="true" />
              <span className="flex-1 text-[13.5px] font-semibold text-ink">
                {t.portal.notifications}
              </span>
              {unreadCount > 0 ? (
                <span className="rounded-full bg-[#e11d48] px-1.5 py-0.5 text-[10px] font-extrabold text-white">
                  {unreadCount > 9 ? "9+" : unreadCount}
                </span>
              ) : null}
              <ChevronRight className="h-4 w-4 shrink-0 text-[#94a3b8]" aria-hidden="true" />
            </Link>

            {showBiometricRow ? (
              <button
                type="button"
                disabled={bioBusy}
                onClick={() => void handleToggleBiometric()}
                className="flex w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-[#f5f8fc] cursor-pointer disabled:opacity-60"
              >
                <Fingerprint className="h-4.5 w-4.5 shrink-0 text-ink" aria-hidden="true" />
                <span className="flex-1 text-[13.5px] font-semibold text-ink">
                  {t.portal.biometricLock}
                </span>
                <span
                  className={cn(
                    "rounded-full px-2 py-0.5 text-[10.5px] font-bold",
                    bioIsNative
                      ? bioEnabled
                        ? "bg-emerald-100 text-emerald-700"
                        : "bg-slate-100 text-slate-600"
                      : "bg-[#e8f2fb] text-[#0756a8]"
                  )}
                >
                  {bioIsNative
                    ? bioEnabled
                      ? t.portal.biometricActive
                      : t.portal.biometricInactive
                    : t.portal.biometricWebOnly}
                </span>
                <ChevronRight className="h-4 w-4 shrink-0 text-[#94a3b8]" aria-hidden="true" />
              </button>
            ) : null}

            <button
              type="button"
              onClick={() => void handleClearCache()}
              className="flex w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-[#f5f8fc] cursor-pointer"
            >
              <Trash2 className="h-4.5 w-4.5 shrink-0 text-ink" aria-hidden="true" />
              <span className="flex-1 text-[13.5px] font-semibold text-ink">
                {t.portal.clearCache}
              </span>
              <span className="text-[12px] font-medium text-ink-muted">
                {cacheLabel}
              </span>
              <ChevronRight className="h-4 w-4 shrink-0 text-[#94a3b8]" aria-hidden="true" />
            </button>
          </div>
        </section>

        {/* Bagian Lainnya */}
        <section className="overflow-hidden rounded-2xl border border-border bg-white shadow-[0_2px_8px_rgba(9,42,82,0.04)]">
          <p className="px-4 pt-3 pb-1 text-[11.5px] font-semibold text-ink-muted">
            {t.portal.others}
          </p>
          <div className="divide-y divide-border/70">
            <button
              type="button"
              onClick={() => void handleShareApp()}
              className="flex w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-[#f5f8fc] cursor-pointer"
            >
              <Share2 className="h-4.5 w-4.5 shrink-0 text-ink" aria-hidden="true" />
              <span className="flex-1 text-[13.5px] font-semibold text-ink">
                {t.portal.shareApp}
              </span>
              <ChevronRight className="h-4 w-4 shrink-0 text-[#94a3b8]" aria-hidden="true" />
            </button>

            <Link
              href="/unduh"
              className="flex items-center gap-3 px-4 py-3 transition-colors hover:bg-[#f5f8fc]"
            >
              <Download className="h-4.5 w-4.5 shrink-0 text-ink" aria-hidden="true" />
              <span className="flex-1 text-[13.5px] font-semibold text-ink">
                {t.portal.latestVersion}
              </span>
              <ChevronRight className="h-4 w-4 shrink-0 text-[#94a3b8]" aria-hidden="true" />
            </Link>

            <button
              type="button"
              onClick={() => setAboutModalOpen(true)}
              className="flex w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-[#f5f8fc] cursor-pointer"
            >
              <Info className="h-4.5 w-4.5 shrink-0 text-ink" aria-hidden="true" />
              <span className="flex-1 text-[13.5px] font-semibold text-ink">
                {t.portal.aboutApp}
              </span>
              <ChevronRight className="h-4 w-4 shrink-0 text-[#94a3b8]" aria-hidden="true" />
            </button>
          </div>
        </section>

        {/* Tombol Keluar & Nomor Versi */}
        <div className="pt-2 text-center">
          <button
            type="button"
            onClick={() => setLogoutModalOpen(true)}
            className="inline-flex min-h-[44px] w-full max-w-xs items-center justify-center rounded-xl border border-rose-300 bg-white px-6 text-[13.5px] font-extrabold text-rose-600 shadow-xs transition-colors hover:bg-rose-50 cursor-pointer"
          >
            {t.portal.logout}
          </button>
          <p className="mt-3 text-[11px] font-medium text-ink-muted">
            {t.portal.versionLabel(APP_VERSION)}
          </p>
        </div>
      </div>

      {/* Modal Pilih Bahasa Kustom */}
      {langModalOpen ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={t.portal.chooseLanguageTitle}
          className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-4"
        >
          <button
            type="button"
            aria-label={t.portal.close}
            onClick={() => setLangModalOpen(false)}
            className="fixed inset-0 bg-[#082c62]/45 backdrop-blur-[2px] cursor-pointer"
          />
          <div className="relative z-10 w-full overflow-hidden rounded-t-3xl border border-border bg-white shadow-2xl sm:max-w-sm sm:rounded-2xl">
            <div className="flex justify-center pt-2.5 sm:hidden" aria-hidden="true">
              <span className="h-1 w-10 rounded-full bg-[#cbdceb]" />
            </div>
            <div className="flex items-center justify-between border-b border-border px-4 py-3">
              <h2 className="text-[15px] font-extrabold text-[#082c62]">
                {t.portal.chooseLanguageTitle}
              </h2>
              <button
                type="button"
                onClick={() => setLangModalOpen(false)}
                aria-label={t.portal.close}
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-ink-muted hover:bg-surface-muted cursor-pointer"
              >
                <X className="h-4.5 w-4.5" aria-hidden="true" />
              </button>
            </div>
            <div className="space-y-2 p-4 pb-[calc(1.25rem+var(--safe-bottom))]">
              {(
                [
                  { code: "id", label: t.portal.indonesian },
                  { code: "en", label: t.portal.english },
                ] as Array<{ code: AppLanguage; label: string }>
              ).map((opt) => {
                const active = lang === opt.code;
                return (
                  <button
                    key={opt.code}
                    type="button"
                    onClick={() => {
                      setLang(opt.code);
                      setLangModalOpen(false);
                    }}
                    className={cn(
                      "flex min-h-[46px] w-full items-center justify-between rounded-xl border px-3.5 text-[13.5px] font-bold transition-colors cursor-pointer",
                      active
                        ? "border-[#0756a8] bg-[#e8f2fb] text-[#0756a8]"
                        : "border-border bg-white text-ink hover:bg-[#f5f8fc]"
                    )}
                  >
                    <span>{opt.label}</span>
                    {active ? <Check className="h-4 w-4" aria-hidden="true" /> : null}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      ) : null}

      {/* Modal Tentang Aplikasi Kustom */}
      {aboutModalOpen ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={t.portal.aboutApp}
          className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-4"
        >
          <button
            type="button"
            aria-label={t.portal.close}
            onClick={() => setAboutModalOpen(false)}
            className="fixed inset-0 bg-[#082c62]/45 backdrop-blur-[2px] cursor-pointer"
          />
          <div className="relative z-10 w-full overflow-hidden rounded-t-3xl border border-border bg-white px-5 pt-4 pb-[calc(1.5rem+var(--safe-bottom))] text-center shadow-2xl sm:max-w-sm sm:rounded-2xl sm:p-5">
            <div className="mb-3 flex justify-center sm:hidden" aria-hidden="true">
              <span className="h-1 w-10 rounded-full bg-[#cbdceb]" />
            </div>
            <button
              type="button"
              onClick={() => setAboutModalOpen(false)}
              aria-label={t.portal.close}
              className="absolute right-3 top-3 inline-flex h-8 w-8 items-center justify-center rounded-lg text-ink-muted hover:bg-surface-muted cursor-pointer"
            >
              <X className="h-4.5 w-4.5" aria-hidden="true" />
            </button>

            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl border border-[#cbdceb] bg-white p-2 shadow-xs">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/images/logo-satupena-hd.png"
                alt="Logo Resmi Satupena Temanggung"
                className="h-full w-full object-contain"
              />
            </div>
            <h2 className="mt-3 text-[17px] font-extrabold text-[#082c62]">
              Satupena Temanggung
            </h2>
            <p className="mt-0.5 text-[11.5px] font-bold text-[#0756a8]">
              {t.portal.versionLabel(APP_VERSION)}
            </p>
            <p className="mt-2.5 text-[12.5px] leading-relaxed text-ink-muted">
              {t.portal.aboutDesc}
            </p>

            <div className="mt-4 flex flex-col gap-2">
              <Link
                href="/tentang"
                onClick={() => setAboutModalOpen(false)}
                className="inline-flex min-h-[40px] items-center justify-center rounded-xl border border-[#cbdceb] bg-[#f4f8fd] px-4 text-[13px] font-bold text-[#0756a8]"
              >
                {t.portal.aboutOrgLink}
              </Link>
              <Link
                href="/kebijakan-privasi"
                onClick={() => setAboutModalOpen(false)}
                className="inline-flex min-h-[40px] items-center justify-center rounded-xl border border-border bg-white px-4 text-[13px] font-semibold text-ink"
              >
                {t.portal.aboutPrivacyLink}
              </Link>
            </div>

            <p className="mt-4 text-[11px] text-ink-muted">
              &copy; <span suppressHydrationWarning>{currentYear}</span> Satupena Temanggung
            </p>
          </div>
        </div>
      ) : null}

      {/* Modal Konfirmasi Keluar */}
      {logoutModalOpen ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Konfirmasi keluar akun"
          className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-4"
        >
          <button
            type="button"
            aria-label={t.portal.close}
            onClick={() => setLogoutModalOpen(false)}
            className="fixed inset-0 bg-[#082c62]/45 backdrop-blur-[2px] cursor-pointer"
          />
          <div className="relative z-10 w-full overflow-hidden rounded-t-3xl border border-border bg-white px-5 pt-4 pb-[calc(1.5rem+var(--safe-bottom))] text-center shadow-2xl sm:max-w-sm sm:rounded-2xl sm:p-5">
            <div className="mb-3 flex justify-center sm:hidden" aria-hidden="true">
              <span className="h-1 w-10 rounded-full bg-[#cbdceb]" />
            </div>
            <h2 className="text-[16px] font-extrabold text-ink">
              Keluar dari Akun?
            </h2>
            <p className="mt-2 text-[13px] leading-relaxed text-ink-muted">
              Yakin ingin keluar dari akun? Akun Anda tetap tersimpan otomatis
              meski aplikasi ditutup, jadi Anda tidak perlu keluar setiap selesai
              memakai.
            </p>
            <div className="mt-5 grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setLogoutModalOpen(false)}
                className="inline-flex min-h-[42px] items-center justify-center rounded-xl border border-border bg-white px-4 text-[13px] font-bold text-ink hover:bg-[#f5f8fc] cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={() => {
                  setLogoutModalOpen(false);
                  void handleLogout();
                }}
                className="inline-flex min-h-[42px] items-center justify-center rounded-xl bg-rose-600 px-4 text-[13px] font-extrabold text-white hover:bg-rose-700 cursor-pointer"
              >
                Ya, Keluar
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

export default function PortalPage() {
  return (
    <ProtectedRoute>
      <PortalContent />
    </ProtectedRoute>
  );
}
