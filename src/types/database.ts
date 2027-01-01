import { z } from "zod";

/* ============================================================================
   ENUM & TIPE STATUS — SATUPENA TEMANGGUNG DIGITAL ECOSYSTEM (FASE 1)
   ============================================================================ */

export const USER_ROLES = [
  "SUPER_ADMIN",
  "ADMIN",
  "EDITOR",
  "CONTENT_MANAGER",
  "MEMBER",
  "APPLICANT",
] as const;
export type UserRole = (typeof USER_ROLES)[number];

export const ACCOUNT_STATUSES = ["ACTIVE", "SUSPENDED", "PENDING"] as const;
export type AccountStatus = (typeof ACCOUNT_STATUSES)[number];

export const APPLICATION_STATUSES = [
  "PENDING",
  "UNDER_REVIEW",
  "NEEDS_CORRECTION",
  "APPROVED",
  "REJECTED",
] as const;
export type ApplicationStatus = (typeof APPLICATION_STATUSES)[number];

export const MEMBERSHIP_STATUSES = [
  "ACTIVE",
  "INACTIVE",
  "EXPIRED",
  "PENDING_RENEWAL",
] as const;
export type MembershipStatus = (typeof MEMBERSHIP_STATUSES)[number];

export const ADMINISTRATIVE_STATUSES = ["ACTIVE", "INACTIVE"] as const;
export type AdministrativeStatus = (typeof ADMINISTRATIVE_STATUSES)[number];

export const WORK_CATEGORIES = [
  "PUISI",
  "CERPEN",
  "ESAI",
  "ARTIKEL",
  "OPINI",
  "RESENSI",
  "PROSA",
  "CERITA_RAKYAT",
  "LAINNYA",
] as const;
export type WorkCategory = (typeof WORK_CATEGORIES)[number];

export const WORK_CATEGORY_LABELS: Record<WorkCategory, string> = {
  PUISI: "Puisi",
  CERPEN: "Cerpen",
  ESAI: "Esai",
  ARTIKEL: "Artikel",
  OPINI: "Opini",
  RESENSI: "Resensi",
  PROSA: "Prosa",
  CERITA_RAKYAT: "Cerita Rakyat",
  LAINNYA: "Lainnya",
};

export const WORK_STATUSES = [
  "DRAFT",
  "PENDING",
  "PUBLISHED",
  "REJECTED",
  "NEEDS_REVISION",
] as const;
export type WorkStatus = (typeof WORK_STATUSES)[number];

export const EVENT_REGISTRATION_STATUSES = [
  "UPCOMING",
  "OPEN",
  "CLOSED",
  "ONGOING",
  "COMPLETED",
] as const;
export type EventRegistrationStatus =
  (typeof EVENT_REGISTRATION_STATUSES)[number];

export const EVENT_STATUS_LABELS: Record<EventRegistrationStatus, string> = {
  UPCOMING: "Akan Datang",
  OPEN: "Pendaftaran Dibuka",
  CLOSED: "Pendaftaran Ditutup",
  ONGOING: "Berlangsung",
  COMPLETED: "Selesai",
};

export const BOOK_CATEGORIES = [
  "ANTOLOGI_PUISI",
  "ANTOLOGI_CERPEN",
  "CERITA_RAKYAT",
  "NONFIKSI",
  "DOKUMENTASI",
  "LAINNYA",
] as const;
export type BookCategory = (typeof BOOK_CATEGORIES)[number];

export const BOOK_CATEGORY_LABELS: Record<BookCategory, string> = {
  ANTOLOGI_PUISI: "Antologi Puisi",
  ANTOLOGI_CERPEN: "Antologi Cerpen",
  CERITA_RAKYAT: "Cerita Rakyat",
  NONFIKSI: "Buku Nonfiksi",
  DOKUMENTASI: "Buku Dokumentasi",
  LAINNYA: "Terbitan Lainnya",
};

export const BOOK_ACCESS_TYPES = [
  "CATALOG_ONLY",
  "READ_ONLINE",
  "DOWNLOADABLE",
  "MEMBERS_ONLY",
] as const;
export type BookAccessType = (typeof BOOK_ACCESS_TYPES)[number];

export const NEWS_CATEGORIES = [
  "BERITA_ORGANISASI",
  "KEGIATAN",
  "LITERASI",
  "SASTRA",
  "PENGUMUMAN",
  "KOLABORASI",
] as const;
export type NewsCategory = (typeof NEWS_CATEGORIES)[number];

export const NEWS_CATEGORY_LABELS: Record<NewsCategory, string> = {
  BERITA_ORGANISASI: "Berita Organisasi",
  KEGIATAN: "Kegiatan",
  LITERASI: "Literasi",
  SASTRA: "Sastra",
  PENGUMUMAN: "Pengumuman",
  KOLABORASI: "Kolaborasi",
};

export const NOTIFICATION_TYPES = [
  "APPLICATION_SUBMITTED",
  "APPLICATION_APPROVED",
  "APPLICATION_REJECTED",
  "APPLICATION_NEEDS_CORRECTION",
  "MEMBER_CARD_ISSUED",
  "MEMBERSHIP_EXPIRING",
  "WORK_PENDING_REVIEW",
  "WORK_PUBLISHED",
  "WORK_REJECTED",
  "WORK_NEEDS_REVISION",
  "EVENT_REGISTRATION_CONFIRMED",
  "ORGANIZATION_ANNOUNCEMENT",
] as const;
export type NotificationType = (typeof NOTIFICATION_TYPES)[number];

/* ============================================================================
   TIMESTAMP SERIALIZABLE TYPE
   ============================================================================ */

export type ISODateString = string;

/* ============================================================================
   1. USERS
   ============================================================================ */

export interface UserDoc {
  uid: string;
  email: string;
  displayName: string;
  role: UserRole;
  accountStatus: AccountStatus;
  photoURL?: string | null;
  memberId?: string | null;
  memberNumber?: string | null;
  createdAt: ISODateString;
  updatedAt: ISODateString;
}

/* ============================================================================
   2. MEMBERSHIP APPLICATIONS (Termasuk struktur opsional iuran masa depan)
   ============================================================================ */

export interface MembershipDuesInfo {
  required: boolean;
  amount: number;
  currency: "IDR";
  paymentStatus: "FREE" | "UNPAID" | "PAID" | "WAIVED";
  paidAt?: ISODateString | null;
  paymentReference?: string | null;
}

export interface MembershipApplicationDoc {
  applicationId: string;
  uid: string;
  registrationNumber: string;
  personalData: {
    fullName: string;
    penName?: string;
    birthPlace: string;
    birthDate: string;
    address: string;
    whatsappNumber: string;
    email: string;
    profilePhotoUrl?: string;
    writingFields: string[];
    writingExperience: string;
    reasonToJoin: string;
  };
  consents: {
    membershipTermsAccepted: boolean;
    privacyPolicyAccepted: boolean;
    acceptedAt: ISODateString;
  };
  /** Disiapkan opsional untuk fase masa depan (Fase 1 gratis) */
  dues?: MembershipDuesInfo;
  submissionDate: ISODateString;
  status: ApplicationStatus;
  reviewedBy?: string | null;
  reviewedAt?: ISODateString | null;
  reviewNotes?: string | null;
  updatedAt: ISODateString;
}

/* ============================================================================
   3. MEMBERS (Masa berlaku 5 tahun + pemisahan status administratif)
   ============================================================================ */

export interface MemberRenewalRecord {
  renewalId: string;
  renewedAt: ISODateString;
  previousExpiresAt: ISODateString;
  newExpiresAt: ISODateString;
  approvedBy: string;
  notes?: string;
}

export interface MemberSocialLinks {
  instagram?: string;
  facebook?: string;
  x?: string;
  website?: string;
}

export interface MemberDoc {
  memberId: string;
  uid: string;
  /** Format: STP-TMG-YYYY-NNNN (unik, tidak berubah saat perpanjangan) */
  memberNumber: string;
  fullName: string;
  penName?: string | null;
  profilePhoto?: string | null;
  publicBiography?: string | null;
  writingFields: string[];
  publishedBooks?: string[];
  socialLinks?: MemberSocialLinks;
  showSocialLinksPublicly?: boolean;
  joinedAt: ISODateString;
  /** Otomatis 5 tahun dari tanggal penerimaan / perpanjangan terakhir */
  expiresAt: ISODateString;
  /** Membedakan status administratif dari masa berlaku */
  administrativeStatus: AdministrativeStatus;
  membershipStatus: MembershipStatus;
  renewalHistory: MemberRenewalRecord[];
  privacyConsent: {
    directoryVisible: boolean;
    consentedAt: ISODateString;
  };
  dues?: MembershipDuesInfo;
  cardIssuedAt?: ISODateString | null;
  cardReissueCount?: number;
  createdAt: ISODateString;
  updatedAt: ISODateString;
}

/** Proyeksi aman untuk direktori & halaman verifikasi QR publik */
export type PublicMemberProfile = Pick<
  MemberDoc,
  | "memberId"
  | "memberNumber"
  | "fullName"
  | "penName"
  | "profilePhoto"
  | "publicBiography"
  | "writingFields"
  | "publishedBooks"
  | "joinedAt"
  | "expiresAt"
  | "membershipStatus"
  | "administrativeStatus"
> & {
  socialLinks?: MemberSocialLinks;
};

/* ============================================================================
   4. WORKS & PRIVATE PENDING WORK VAULT
   ============================================================================ */

export interface AiModerationResult {
  flagged: boolean;
  categories: string[];
  confidence: number;
  summary: string;
  model: string;
  analyzedAt: ISODateString;
}

export interface EditorReview {
  reviewedBy: string;
  decision: "APPROVED" | "REJECTED" | "NEEDS_REVISION";
  notes?: string;
  reviewedAt: ISODateString;
}

export interface WorkDoc {
  workId: string;
  authorId: string;
  authorName: string;
  authorPenName?: string | null;
  authorMemberNumber?: string | null;
  title: string;
  slug: string;
  category: WorkCategory;
  excerpt?: string;
  /** Kosong/tersembunyi pada dokumen publik ketika status === 'PENDING' */
  content: string;
  coverImageUrl?: string | null;
  copyrightNote?: string;
  status: WorkStatus;
  isFeatured?: boolean;
  readCount: number;
  aiModerationResult?: AiModerationResult | null;
  editorReview?: EditorReview | null;
  revisionOfWorkId?: string | null;
  appealNote?: string | null;
  submittedAt?: ISODateString | null;
  publishedAt?: ISODateString | null;
  createdAt: ISODateString;
  updatedAt: ISODateString;
}

/** Koleksi privat khusus admin/server selama karya berstatus PENDING */
export interface PendingWorkVaultDoc {
  workId: string;
  authorId: string;
  title: string;
  category: WorkCategory;
  content: string;
  coverImageUrl?: string | null;
  lockedAt: ISODateString;
  aiModerationResult?: AiModerationResult | null;
}

/* ============================================================================
   5. EVENTS & EVENT REGISTRATIONS
   ============================================================================ */

export const EVENT_PARTICIPANT_TYPES = [
  "MEMBERS_ONLY",
  "PUBLIC_ALLOWED",
  "PUBLIC_ONLY",
] as const;
export type EventParticipantType = (typeof EVENT_PARTICIPANT_TYPES)[number];

export const EVENT_PARTICIPANT_TYPE_LABELS: Record<EventParticipantType, string> = {
  MEMBERS_ONLY: "Khusus Anggota",
  PUBLIC_ALLOWED: "Anggota & Umum",
  PUBLIC_ONLY: "Umum",
};

export interface EventDoc {
  eventId: string;
  title: string;
  description: string;
  poster?: string | null;
  date: ISODateString;
  timeLabel?: string;
  location: string;
  organizer: string;
  quota?: number | null;
  registeredCount: number;
  registrationStatus: EventRegistrationStatus;
  registrationInfo?: string;
  // Ekstensi Phase 2 (opsional & backward-compatible)
  participantType?: EventParticipantType;
  registrationDeadline?: ISODateString | null;
  allowSelfCancel?: boolean;
  enableCertificate?: boolean;
  attendanceMode?: "QR_AND_MANUAL" | "MANUAL_ONLY";
  archived?: boolean;
  cancelledReason?: string | null;
  createdAt: ISODateString;
  updatedAt: ISODateString;
}

export type AttendanceStatus = "UNKNOWN" | "PRESENT" | "ABSENT" | "EXCUSED";

export const ATTENDANCE_STATUS_LABELS: Record<AttendanceStatus, string> = {
  UNKNOWN: "Belum Presensi",
  PRESENT: "Hadir",
  ABSENT: "Tidak Hadir",
  EXCUSED: "Izin",
};

export interface AttendanceHistoryEntry {
  from: AttendanceStatus;
  to: AttendanceStatus;
  by: string;
  at: ISODateString;
  method?: "QR" | "MANUAL";
  note?: string;
}

export interface EventRegistrationDoc {
  registrationId: string;
  eventId: string;
  eventTitle?: string;
  eventDate?: ISODateString;
  userId?: string | null;
  isGuest?: boolean;
  attendeeName: string;
  attendeeEmail: string;
  attendeePhone?: string;
  attendeeCategory?: "MEMBER" | "PUBLIC";
  status: "REGISTERED" | "CANCELLED" | "WAITLIST";
  attendance: AttendanceStatus;
  // Token acak kriptografis non-PII (disimpan hash + short display code)
  checkInToken?: string;
  checkInTokenHash?: string;
  checkedInAt?: ISODateString | null;
  checkedInBy?: string | null;
  attendanceHistory?: AttendanceHistoryEntry[];
  createdAt: ISODateString;
}

/* ============================================================================
   6. BOOKS (PERPUSTAKAAN DIGITAL)
   ============================================================================ */

export interface BookDoc {
  bookId: string;
  title: string;
  category: BookCategory;
  authors: string[];
  publisher?: string;
  publicationYear: number;
  isbn?: string | null;
  description?: string;
  cover?: string | null;
  fileUrl?: string | null;
  accessType: BookAccessType;
  distributionAllowed: boolean;
  createdAt: ISODateString;
  updatedAt: ISODateString;
}

/* ============================================================================
   7. NEWS (BERITA DAN INFORMASI)
   ============================================================================ */

export interface NewsDoc {
  newsId: string;
  title: string;
  slug: string;
  excerpt?: string;
  content: string;
  category: NewsCategory;
  thumbnail?: string | null;
  authorName: string;
  status: "DRAFT" | "PUBLISHED" | "ARCHIVED";
  publishedAt?: ISODateString | null;
  createdAt: ISODateString;
  updatedAt: ISODateString;
}

/* ============================================================================
   8. ORGANIZATION STRUCTURE & TIMELINE
   ============================================================================ */

export interface OrganizationStructureDoc {
  structureId: string;
  name: string;
  position: string;
  division: string;
  period: string;
  order?: number;
  profilePhoto?: string | null;
  updatedAt: ISODateString;
}

export interface OrganizationTimelineDoc {
  timelineId: string;
  year: number;
  title: string;
  description: string;
  photoUrl?: string | null;
  archiveUrl?: string | null;
  order?: number;
  createdAt: ISODateString;
}

export interface SiteConfigDoc {
  organizationName: string;
  tagline: string;
  description: string;
  logoUrl?: string | null;
  vision?: string;
  mission?: string[];
  objectives?: string[];
  instagramUrl?: string;
  contactEmail?: string;
  updatedAt: ISODateString;
}

/* ============================================================================
   9. NOTIFICATIONS
   ============================================================================ */

export interface NotificationDoc {
  notificationId: string;
  recipientId: string;
  title: string;
  message: string;
  type: NotificationType;
  readStatus: boolean;
  relatedPath?: string | null;
  createdAt: ISODateString;
}

/* ============================================================================
   10. AUDIT LOGS
   ============================================================================ */

export interface AuditLogDoc {
  logId: string;
  actorId: string;
  actorRole?: UserRole;
  action: string;
  target: string;
  metadata?: Record<string, unknown>;
  timestamp: ISODateString;
}

/* ============================================================================
   11. PHASE 2 — CERTIFICATES, ANNOUNCEMENTS, RENEWALS, CONTRIBUTIONS, ARCHIVES
   ============================================================================ */

export interface CertificateTemplateDoc {
  templateId: string;
  name: string;
  signerName: string;
  signerTitle: string;
  organizationLabel?: string;
  title?: string;
  certificateType?: string;
  descriptionText?: string;
  placeLabel?: string;
  signer2Name?: string;
  signer2Title?: string;
  logoDataUrl?: string | null;
  signature1DataUrl?: string | null;
  signature2DataUrl?: string | null;
  customBackgroundDataUrl?: string | null;
  backgroundUrl?: string | null;
  isDefault: boolean;
  createdAt: ISODateString;
  updatedAt: ISODateString;
}

export interface CertificateDoc {
  certificateId: string;
  /** Contoh: SRT-TMG-2027-0008 */
  certificateCode: string;
  eventId: string;
  eventTitle: string;
  eventDate?: ISODateString;
  registrationId: string;
  recipientUserId?: string | null;
  recipientName: string;
  roleLabel: string;
  signerName: string;
  signerTitle: string;
  organizationLabel?: string;
  title?: string;
  certificateType?: string;
  descriptionText?: string;
  placeLabel?: string;
  signer2Name?: string;
  signer2Title?: string;
  logoDataUrl?: string | null;
  signature1DataUrl?: string | null;
  signature2DataUrl?: string | null;
  customBackgroundDataUrl?: string | null;
  templateId: string;
  status: "VALID" | "REVOKED";
  revokedReason?: string | null;
  issuedBy: string;
  issuedAt: ISODateString;
}

export const ANNOUNCEMENT_CATEGORIES = [
  "GENERAL",
  "MEMBER",
  "EVENT",
  "BOARD",
  "PUBLICATION",
  "ADMIN",
] as const;
export type AnnouncementCategory = (typeof ANNOUNCEMENT_CATEGORIES)[number];

export const ANNOUNCEMENT_CATEGORY_LABELS: Record<AnnouncementCategory, string> = {
  GENERAL: "Umum",
  MEMBER: "Info Anggota",
  EVENT: "Kegiatan",
  BOARD: "Kepengurusan",
  PUBLICATION: "Publikasi",
  ADMIN: "Administrasi",
};

export const ANNOUNCEMENT_TARGETS = [
  "ALL_MEMBERS",
  "ACTIVE_MEMBERS",
  "BOARD",
  "DIVISION",
  "EVENT_PARTICIPANTS",
] as const;
export type AnnouncementTarget = (typeof ANNOUNCEMENT_TARGETS)[number];

export const ANNOUNCEMENT_TARGET_LABELS: Record<AnnouncementTarget, string> = {
  ALL_MEMBERS: "Semua Anggota",
  ACTIVE_MEMBERS: "Anggota Aktif",
  BOARD: "Pengurus / Admin",
  DIVISION: "Bidang Tertentu",
  EVENT_PARTICIPANTS: "Peserta Kegiatan",
};

export interface AnnouncementDoc {
  announcementId: string;
  title: string;
  body: string;
  category: AnnouncementCategory;
  targetType: AnnouncementTarget;
  targetRef?: string | null;
  isPinned: boolean;
  status: "DRAFT" | "SCHEDULED" | "PUBLISHED" | "ARCHIVED";
  scheduledAt?: ISODateString | null;
  publishedAt?: ISODateString | null;
  relatedPath?: string | null;
  notifiedAt?: ISODateString | null;
  notifiedCount?: number;
  createdBy: string;
  createdAt: ISODateString;
  updatedAt: ISODateString;
}

export interface AnnouncementReadDoc {
  readId: string;
  announcementId: string;
  uid: string;
  readAt: ISODateString;
}

export interface MembershipRenewalRequestDoc {
  renewalRequestId: string;
  memberId: string;
  uid: string;
  memberNumber: string;
  memberName: string;
  currentExpiresAt: ISODateString;
  requestedAt: ISODateString;
  reason?: string;
  status: "PENDING" | "APPROVED" | "REJECTED";
  reviewedBy?: string | null;
  reviewedAt?: ISODateString | null;
  reviewNotes?: string | null;
}

export const CONTRIBUTION_TYPES = [
  "WORK_PUBLISHED",
  "EVENT_ATTENDED",
  "SPEAKER",
  "COMMITTEE",
  "BOARD",
  "PUBLICATION_CONTRIBUTOR",
  "LITERACY_PROGRAM",
] as const;
export type ContributionType = (typeof CONTRIBUTION_TYPES)[number];

export const CONTRIBUTION_TYPE_LABELS: Record<ContributionType, string> = {
  WORK_PUBLISHED: "Karya Terbit",
  EVENT_ATTENDED: "Peserta Kegiatan",
  SPEAKER: "Narasumber",
  COMMITTEE: "Panitia Kegiatan",
  BOARD: "Pengurus Organisasi",
  PUBLICATION_CONTRIBUTOR: "Kontributor Publikasi",
  LITERACY_PROGRAM: "Program Literasi",
};

export interface MemberContributionDoc {
  contributionId: string;
  uid?: string | null;
  memberId?: string | null;
  memberName: string;
  type: ContributionType;
  title: string;
  date: ISODateString;
  eventId?: string | null;
  workId?: string | null;
  verified: boolean;
  verifiedBy?: string | null;
  notes?: string;
  createdAt: ISODateString;
}

export const ARCHIVE_CATEGORIES = [
  "BOOK",
  "ANTHOLOGY",
  "EVENT_DOC",
  "WORKSHOP_MATERIAL",
  "SEMINAR_MATERIAL",
  "ORG_PUBLICATION",
  "INTERNAL_DOC",
  "ACTIVITY_REPORT",
] as const;
export type ArchiveCategory = (typeof ARCHIVE_CATEGORIES)[number];

export const ARCHIVE_CATEGORY_LABELS: Record<ArchiveCategory, string> = {
  BOOK: "Buku",
  ANTHOLOGY: "Antologi",
  EVENT_DOC: "Dokumentasi Kegiatan",
  WORKSHOP_MATERIAL: "Materi Workshop",
  SEMINAR_MATERIAL: "Materi Seminar",
  ORG_PUBLICATION: "Publikasi Organisasi",
  INTERNAL_DOC: "Dokumen Internal",
  ACTIVITY_REPORT: "Laporan Kegiatan",
};

export interface OrganizationArchiveDoc {
  archiveId: string;
  title: string;
  category: ArchiveCategory;
  visibility: "PUBLIC" | "INTERNAL";
  allowedRoles?: UserRole[];
  distributionAllowed: boolean;
  year: number;
  description?: string;
  fileUrl?: string | null;
  fileName?: string | null;
  fileSize?: number | null;
  archived: boolean;
  uploadedBy: string;
  createdAt: ISODateString;
  updatedAt: ISODateString;
}

/** Fondasi opsional pembayaran/iuran masa depan — belum diaktifkan wajib (keanggotaan gratis). */
export interface OptionalTransactionDoc {
  transactionId: string;
  transactionNumber: string;
  payerUid?: string | null;
  payerName: string;
  type: "VOLUNTARY_DUES" | "DONATION" | "EVENT_FEE" | "PUBLICATION_PURCHASE";
  amount: number;
  currency: "IDR";
  status: "PENDING" | "PAID" | "VERIFIED" | "CANCELLED";
  proofUrl?: string | null;
  verifiedBy?: string | null;
  notes?: string;
  createdAt: ISODateString;
}

/* ============================================================================
   ZOD VALIDATION SCHEMAS
   ============================================================================ */

export const signInSchema = z.object({
  email: z.string().trim().email("Masukkan alamat email yang valid."),
  password: z.string().min(6, "Kata sandi minimal 6 karakter."),
});

export const signUpSchema = z
  .object({
    fullName: z
      .string()
      .trim()
      .min(3, "Nama lengkap minimal 3 karakter.")
      .max(100, "Nama lengkap maksimal 100 karakter."),
    email: z.string().trim().email("Masukkan alamat email yang valid."),
    password: z
      .string()
      .min(8, "Kata sandi minimal 8 karakter.")
      .max(128, "Kata sandi maksimal 128 karakter."),
    confirmPassword: z.string(),
    acceptTerms: z.boolean().refine((v) => v === true, {
      message: "Anda harus menyetujui ketentuan keanggotaan.",
    }),
    acceptPrivacy: z.boolean().refine((v) => v === true, {
      message: "Anda harus menyetujui kebijakan pengelolaan data pribadi.",
    }),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Konfirmasi kata sandi tidak cocok.",
    path: ["confirmPassword"],
  });

export const resetPasswordSchema = z.object({
  email: z.string().trim().email("Masukkan alamat email yang valid."),
});

export const membershipApplicationSchema = z.object({
  fullName: z.string().trim().min(3, "Nama lengkap wajib diisi.").max(100),
  penName: z.string().trim().max(80).optional(),
  birthPlace: z.string().trim().min(2, "Tempat lahir wajib diisi."),
  birthDate: z.string().min(4, "Tanggal lahir wajib diisi."),
  address: z.string().trim().min(5, "Alamat domisili wajib diisi."),
  whatsappNumber: z
    .string()
    .trim()
    .regex(/^(\+62|62|0)8[1-9][0-9]{6,11}$/, "Nomor WhatsApp tidak valid."),
  email: z.string().trim().email("Email tidak valid."),
  writingFields: z
    .array(z.string().trim().min(1))
    .min(1, "Pilih minimal satu bidang kepenulisan."),
  writingExperience: z.string().trim().min(5, "Ceritakan pengalaman menulis."),
  reasonToJoin: z.string().trim().min(5, "Tuliskan alasan bergabung."),
  membershipTermsAccepted: z.boolean().refine((v) => v === true, {
    message: "Persetujuan ketentuan keanggotaan wajib dicentang.",
  }),
  privacyPolicyAccepted: z.boolean().refine((v) => v === true, {
    message: "Persetujuan data pribadi wajib dicentang.",
  }),
});

export const workDraftSchema = z.object({
  title: z.string().trim().min(3, "Judul karya minimal 3 karakter.").max(160),
  category: z.enum(WORK_CATEGORIES),
  excerpt: z.string().trim().max(320).optional(),
  content: z.string().trim().min(10, "Isi karya minimal 10 karakter."),
  copyrightNote: z.string().trim().max(240).optional(),
});

export type SignInInput = z.infer<typeof signInSchema>;
export type SignUpInput = z.infer<typeof signUpSchema>;
export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>;
export type MembershipApplicationInput = z.infer<
  typeof membershipApplicationSchema
>;
export type WorkDraftInput = z.infer<typeof workDraftSchema>;

/* ============================================================================
   12. PENDAFTARAN & VERIFIKASI PENGURUS / ADMIN (v1.2.0)
   ============================================================================ */

export type StaffTrack = "PENGURUS" | "ADMIN";
export type StaffTargetRole = "EDITOR" | "CONTENT_MANAGER" | "ADMIN";

export interface StaffApplicationDoc {
  applicationId: string;
  uid: string;
  email: string;
  fullName: string;
  positionTitle: string;
  requestedTrack: StaffTrack;
  targetRole: StaffTargetRole;
  emailVerified: boolean;
  faceVerified: boolean;
  facePhotoUrl?: string | null;
  faceVerifiedAt?: ISODateString | null;
  biometricVerified: boolean;
  biometricMethod?: string | null;
  biometricVerifiedAt?: ISODateString | null;
  status: "PENDING" | "APPROVED" | "REJECTED";
  inviteCode?: string | null;
  reviewedBy?: string | null;
  reviewedAt?: ISODateString | null;
  reviewNotes?: string | null;
  createdAt: ISODateString;
  updatedAt: ISODateString;
}

export interface StaffInviteDoc {
  code: string;
  track: StaffTrack;
  targetRole: StaffTargetRole;
  note?: string | null;
  active: boolean;
  createdBy: string;
  createdByEmail?: string | null;
  createdAt: ISODateString;
  expiresAt: ISODateString;
  usedByUid?: string | null;
  usedByEmail?: string | null;
  usedAt?: ISODateString | null;
}

