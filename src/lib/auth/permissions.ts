import type { MembershipStatus, UserRole } from "@/types/database";

export const ADMIN_ROLES: readonly UserRole[] = [
  "SUPER_ADMIN",
  "ADMIN",
  "EDITOR",
  "CONTENT_MANAGER",
] as const;

export const ROLE_LABELS: Record<UserRole, string> = {
  SUPER_ADMIN: "Super Admin",
  ADMIN: "Administrator",
  EDITOR: "Editor",
  CONTENT_MANAGER: "Pengelola Konten",
  MEMBER: "Anggota",
  APPLICANT: "Calon Anggota",
};

export const MEMBERSHIP_STATUS_LABELS: Record<MembershipStatus, string> = {
  ACTIVE: "Aktif",
  INACTIVE: "Tidak Aktif",
  EXPIRED: "Kedaluwarsa",
  PENDING_RENEWAL: "Menunggu Perpanjangan",
};

export function isAdminRole(role?: UserRole | null): boolean {
  if (!role) return false;
  return ADMIN_ROLES.includes(role);
}

export function canModerateWorks(role?: UserRole | null): boolean {
  return role === "SUPER_ADMIN" || role === "ADMIN" || role === "EDITOR";
}

export function canManageMembers(role?: UserRole | null): boolean {
  return role === "SUPER_ADMIN" || role === "ADMIN";
}

export function canManageContent(role?: UserRole | null): boolean {
  return (
    role === "SUPER_ADMIN" || role === "ADMIN" || role === "CONTENT_MANAGER"
  );
}

export function canManageSettings(role?: UserRole | null): boolean {
  return role === "SUPER_ADMIN";
}
