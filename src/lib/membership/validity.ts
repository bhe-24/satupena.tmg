import type { MemberDoc, MembershipStatus } from "@/types/database";

export type RenewalReminderWindow =
  | "90_DAYS"
  | "30_DAYS"
  | "7_DAYS"
  | "EXPIRED"
  | null;

export interface MembershipValidityInfo {
  daysRemaining: number;
  effectiveStatus: MembershipStatus;
  reminderWindow: RenewalReminderWindow;
  canRequestRenewal: boolean;
  reminderMessage: string | null;
}

const MS_PER_DAY = 1000 * 60 * 60 * 24;

export function addFiveYears(isoDate: string): string {
  const base = new Date(isoDate);
  if (Number.isNaN(base.getTime())) {
    const fallback = new Date();
    fallback.setFullYear(fallback.getFullYear() + 5);
    return fallback.toISOString();
  }
  const next = new Date(base);
  next.setFullYear(next.getFullYear() + 5);
  return next.toISOString();
}

export function getMembershipValidityInfo(
  member: Pick<
    MemberDoc,
    "expiresAt" | "membershipStatus" | "administrativeStatus"
  >,
  now: Date = new Date()
): MembershipValidityInfo {
  const expiry = new Date(member.expiresAt);
  const diffMs = Number.isNaN(expiry.getTime())
    ? 0
    : expiry.getTime() - now.getTime();
  const daysRemaining = Math.ceil(diffMs / MS_PER_DAY);

  let effectiveStatus: MembershipStatus = member.membershipStatus;
  if (member.administrativeStatus === "INACTIVE") {
    effectiveStatus = "INACTIVE";
  } else if (
    member.membershipStatus !== "PENDING_RENEWAL" &&
    daysRemaining <= 0
  ) {
    effectiveStatus = "EXPIRED";
  }

  let reminderWindow: RenewalReminderWindow = null;
  let reminderMessage: string | null = null;

  if (daysRemaining <= 0) {
    reminderWindow = "EXPIRED";
    reminderMessage =
      "Masa berlaku keanggotaan 5 tahun Anda telah berakhir. Ajukan perpanjangan untuk mempertahankan nomor anggota Anda.";
  } else if (daysRemaining <= 7) {
    reminderWindow = "7_DAYS";
    reminderMessage = `Masa berlaku keanggotaan berakhir dalam ${daysRemaining} hari. Segera ajukan perpanjangan.`;
  } else if (daysRemaining <= 30) {
    reminderWindow = "30_DAYS";
    reminderMessage = `Masa berlaku keanggotaan tersisa ${daysRemaining} hari (pengingat 30 hari).`;
  } else if (daysRemaining <= 90) {
    reminderWindow = "90_DAYS";
    reminderMessage = `Masa berlaku keanggotaan tersisa ${daysRemaining} hari (pengingat 90 hari). Anda sudah dapat mengajukan perpanjangan.`;
  }

  const canRequestRenewal =
    member.membershipStatus !== "PENDING_RENEWAL" && daysRemaining <= 90;

  return {
    daysRemaining,
    effectiveStatus,
    reminderWindow,
    canRequestRenewal,
    reminderMessage,
  };
}
