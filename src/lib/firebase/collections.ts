export const COLLECTIONS = {
  users: "satupena_users",
  membershipApplications: "satupena_membership_applications",
  members: "satupena_members",
  works: "satupena_works",
  pendingWorkVault: "satupena_pending_work_vault",
  events: "satupena_events",
  eventRegistrations: "satupena_event_registrations",
  // Terpisah tegas dari koleksi `books` milik Cendekia Aksara
  books: "satupena_books",
  news: "satupena_news",
  organizationStructure: "satupena_organization_structure",
  organizationTimeline: "satupena_organization_timeline",
  siteConfig: "satupena_site_config",
  notifications: "satupena_notifications",
  auditLogs: "satupena_audit_logs",
  counters: "satupena_counters",
  // Koleksi Phase 2 — Operasional Organisasi & Keterlibatan Anggota
  certificateTemplates: "satupena_certificate_templates",
  certificates: "satupena_certificates",
  announcements: "satupena_announcements",
  announcementReads: "satupena_announcement_reads",
  membershipRenewals: "satupena_membership_renewals",
  memberContributions: "satupena_member_contributions",
  organizationArchives: "satupena_organization_archives",
  transactions: "satupena_transactions",
  staffApplications: "satupena_staff_applications",
  staffInvites: "satupena_staff_invites",
  fileChunks: "satupena_file_chunks",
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

/**
 * Menghasilkan kode verifikasi sertifikat digital resmi.
 * Contoh: formatCertificateNumber(2027, 8) -> "SRT-TMG-2027-0008"
 */
export function formatCertificateNumber(year: number, sequence: number): string {
  const padded = String(Math.max(1, Math.floor(sequence))).padStart(4, "0");
  return `SRT-TMG-${year}-${padded}`;
}
