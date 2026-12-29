export const COLLECTIONS = {
  users: "users",
  membershipApplications: "membershipApplications",
  members: "members",
  works: "works",
  pendingWorkVault: "pendingWorkVault",
  events: "events",
  eventRegistrations: "eventRegistrations",
  books: "satupena_books",
  news: "news",
  organizationStructure: "organizationStructure",
  organizationTimeline: "organizationTimeline",
  siteConfig: "siteConfig",
  notifications: "notifications",
  auditLogs: "auditLogs",
  counters: "counters",
} as const;

/**
 * Menghasilkan nomor anggota resmi Satupena Temanggung.
 * Contoh: formatMemberNumber(2027, 1) -> "STP-TMG-2027-0001"
 */
export function formatMemberNumber(year: number, sequence: number): string {
  const padded = String(Math.max(1, Math.floor(sequence))).padStart(4, "0");
  return `STP-TMG-${year}-${padded}`;
}

/**
 * Menghasilkan nomor registrasi pendaftaran sementara.
 * Contoh: formatRegistrationNumber(2027, 12) -> "REG-TMG-2027-0012"
 */
export function formatRegistrationNumber(
  year: number,
  sequence: number
): string {
  const padded = String(Math.max(1, Math.floor(sequence))).padStart(4, "0");
  return `REG-TMG-${year}-${padded}`;
}
