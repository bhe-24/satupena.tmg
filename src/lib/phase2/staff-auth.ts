import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  setDoc,
  updateDoc,
} from "firebase/firestore";
import {
  createUserWithEmailAndPassword,
  sendEmailVerification,
  signInWithEmailAndPassword,
  updateProfile,
} from "firebase/auth";
import { FirebaseError } from "firebase/app";
import { getFirebaseAuth, getFirebaseDb } from "@/lib/firebase/client";
import { COLLECTIONS } from "@/lib/firebase/collections";
import { isAdminRole } from "@/lib/auth/permissions";
import { encodeImageInline } from "@/lib/media/inlineMedia";
import type {
  AccountStatus,
  StaffApplicationDoc,
  StaffInviteDoc,
  StaffTargetRole,
  StaffTrack,
  UserDoc,
  UserRole,
} from "@/types/database";

function stripUndefined<T extends Record<string, unknown>>(obj: T): Partial<T> {
  const result: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v !== undefined) result[k] = v;
  }
  return result as Partial<T>;
}

export interface StaffAccessCheck {
  allowed: boolean;
  role?: UserRole;
  accountStatus?: AccountStatus;
  pendingApplication?: StaffApplicationDoc | null;
  reason?: string;
}

/* ============================================================================
   1. KODE UNDANGAN PENDAFTARAN PENGURUS / ADMIN (KHUSUS SUPER ADMIN)
   ============================================================================ */

export function normalizeInviteCode(raw: string): string {
  return raw.trim().toUpperCase().replace(/[^A-Z0-9-]/g, "");
}

function generateRandomSegment(length = 6): string {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let out = "";
  if (typeof crypto !== "undefined" && typeof crypto.getRandomValues === "function") {
    const buf = new Uint8Array(length);
    crypto.getRandomValues(buf);
    for (let i = 0; i < length; i += 1) {
      out += alphabet[buf[i] % alphabet.length];
    }
    return out;
  }
  for (let i = 0; i < length; i += 1) {
    out += alphabet[Math.floor(Math.random() * alphabet.length)];
  }
  return out;
}

export async function validateStaffInvite(
  rawCode: string,
  expectedTrack: StaffTrack
): Promise<{ valid: boolean; invite?: StaffInviteDoc; reason?: string }> {
  const code = normalizeInviteCode(rawCode);
  if (!code || code.length < 6) {
    return {
      valid: false,
      reason: "Kode undangan wajib diisi dengan format yang benar.",
    };
  }

  const db = getFirebaseDb();
  if (!db) {
    return {
      valid: false,
      reason: "Koneksi database Firebase belum tersedia.",
    };
  }

  let snap;
  try {
    snap = await getDoc(doc(db, COLLECTIONS.staffInvites, code));
  } catch {
    return {
      valid: false,
      reason:
        "Gagal memvalidasi kode undangan. Pastikan koneksi internet dan aturan Firestore satupena_* aktif.",
    };
  }

  if (!snap.exists()) {
    return {
      valid: false,
      reason: "Kode undangan tidak ditemukan. Minta kode aktif kepada Super Admin.",
    };
  }

  const invite = { ...(snap.data() as StaffInviteDoc), code: snap.id };
  if (!invite.active || invite.usedByUid) {
    return {
      valid: false,
      reason: "Kode undangan ini sudah pernah digunakan atau dinonaktifkan.",
    };
  }
  if (invite.track !== expectedTrack) {
    return {
      valid: false,
      reason:
        expectedTrack === "ADMIN"
          ? "Kode undangan ini bukan untuk jalur Admin."
          : "Kode undangan ini bukan untuk jalur Pengurus.",
    };
  }
  if (invite.expiresAt && new Date(invite.expiresAt).getTime() < Date.now()) {
    return {
      valid: false,
      reason: "Kode undangan sudah kedaluwarsa. Minta kode baru kepada Super Admin.",
    };
  }

  return { valid: true, invite };
}

export async function createStaffInvite(params: {
  track: StaffTrack;
  targetRole: StaffTargetRole;
  expiresInHours: number;
  note?: string;
  actor: { uid: string; email?: string | null; role?: UserRole };
}): Promise<StaffInviteDoc> {
  const db = getFirebaseDb();
  if (!db) throw new Error("Koneksi database Firebase belum tersedia.");

  const prefix = params.track === "ADMIN" ? "STP-ADM" : "STP-PGR";
  const code = `${prefix}-${generateRandomSegment(6)}`;
  const nowMs = Date.now();
  const now = new Date(nowMs).toISOString();
  const expiresAt = new Date(
    nowMs + Math.max(1, params.expiresInHours) * 3_600_000
  ).toISOString();

  const inviteDoc: StaffInviteDoc = {
    code,
    track: params.track,
    targetRole: params.track === "ADMIN" ? "ADMIN" : params.targetRole,
    note: params.note?.trim() || null,
    active: true,
    createdBy: params.actor.uid,
    createdByEmail: params.actor.email ?? null,
    createdAt: now,
    expiresAt,
    usedByUid: null,
    usedByEmail: null,
    usedAt: null,
  };

  await setDoc(doc(db, COLLECTIONS.staffInvites, code), inviteDoc);

  try {
    await addDoc(collection(db, COLLECTIONS.auditLogs), {
      actorId: params.actor.uid,
      actorRole: params.actor.role,
      action: "STAFF_INVITE_CREATED",
      target: code,
      metadata: {
        track: inviteDoc.track,
        targetRole: inviteDoc.targetRole,
        expiresAt,
      },
      timestamp: now,
    });
  } catch {
    // Best-effort audit
  }

  return inviteDoc;
}

export async function listStaffInvites(): Promise<StaffInviteDoc[]> {
  const db = getFirebaseDb();
  if (!db) return [];
  const snap = await getDocs(
    query(collection(db, COLLECTIONS.staffInvites), limit(100))
  );
  return snap.docs
    .map((d) => ({ ...(d.data() as StaffInviteDoc), code: d.id }))
    .sort((a, b) => (b.createdAt ?? "").localeCompare(a.createdAt ?? ""));
}

export async function revokeStaffInvite(code: string): Promise<void> {
  const db = getFirebaseDb();
  if (!db) throw new Error("Koneksi database Firebase belum tersedia.");
  await updateDoc(doc(db, COLLECTIONS.staffInvites, code), { active: false });
}

export async function deleteStaffInvite(code: string): Promise<void> {
  const db = getFirebaseDb();
  if (!db) throw new Error("Koneksi database Firebase belum tersedia.");
  await deleteDoc(doc(db, COLLECTIONS.staffInvites, code));
}

/* ============================================================================
   2. VERIFIKASI AKSES & PENDAFTARAN PENGURUS / ADMIN
   ============================================================================ */

/**
 * Memeriksa keanggotaan Pengurus/Admin secara ketat di koleksi satupena_users.
 * TIDAK pernah membuat profil APPLICANT secara otomatis.
 */
export async function verifyStaffAccountAccess(
  uid: string
): Promise<StaffAccessCheck> {
  const db = getFirebaseDb();
  if (!db) {
    return {
      allowed: false,
      reason: "Koneksi database Firebase belum tersedia.",
    };
  }

  let userData: UserDoc | null = null;
  try {
    const snap = await getDoc(doc(db, COLLECTIONS.users, uid));
    if (snap.exists()) {
      userData = snap.data() as UserDoc;
    }
  } catch {
    return {
      allowed: false,
      reason:
        "Gagal memverifikasi hak akses di database. Pastikan koneksi internet aktif.",
    };
  }

  if (userData && isAdminRole(userData.role) && userData.accountStatus === "ACTIVE") {
    return {
      allowed: true,
      role: userData.role,
      accountStatus: userData.accountStatus,
    };
  }

  let pendingApplication: StaffApplicationDoc | null = null;
  try {
    const appSnap = await getDoc(doc(db, COLLECTIONS.staffApplications, uid));
    if (appSnap.exists()) {
      pendingApplication = appSnap.data() as StaffApplicationDoc;
    }
  } catch {
    pendingApplication = null;
  }

  if (pendingApplication?.status === "PENDING") {
    return {
      allowed: false,
      pendingApplication,
      reason:
        "Pengajuan akun Anda sudah tercatat dan sedang menunggu persetujuan Super Admin.",
    };
  }

  if (pendingApplication?.status === "REJECTED") {
    return {
      allowed: false,
      pendingApplication,
      reason:
        pendingApplication.reviewNotes ||
        "Pengajuan akun Pengurus/Admin Anda ditolak oleh administrator.",
    };
  }

  if (userData && userData.accountStatus !== "ACTIVE") {
    return {
      allowed: false,
      role: userData.role,
      accountStatus: userData.accountStatus,
      reason: "Akun Anda sedang dinonaktifkan atau ditangguhkan oleh administrator.",
    };
  }

  return {
    allowed: false,
    role: userData?.role,
    reason:
      "Akun ini tidak terdaftar sebagai Pengurus atau Administrator di database Satupena Temanggung.",
  };
}

export async function uploadFaceVerificationPhoto(
  _uid: string,
  blob: Blob
): Promise<string> {
  void _uid;
  return encodeImageInline(blob, "face");
}

export async function submitStaffApplication(params: {
  fullName: string;
  positionTitle: string;
  email: string;
  password: string;
  requestedTrack: StaffTrack;
  targetRole: StaffTargetRole;
  inviteCode?: string | null;
  facePhotoBlob?: Blob | null;
  biometricVerified?: boolean;
  biometricMethod?: string | null;
}): Promise<{
  uid: string;
  application: StaffApplicationDoc;
  emailSent: boolean;
  reusedExistingAccount: boolean;
}> {
  const auth = getFirebaseAuth();
  const db = getFirebaseDb();
  if (!auth || !db) {
    throw new Error("Firebase belum dikonfigurasi.");
  }

  const normalizedEmail = params.email.trim().toLowerCase();
  let normalizedInvite: string | null = null;

  // 1. Validasi Kode Undangan di depan untuk jalur ADMIN (sebelum membuat akun)
  if (params.requestedTrack === "ADMIN") {
    const inviteCheck = await validateStaffInvite(
      params.inviteCode ?? "",
      "ADMIN"
    );
    if (!inviteCheck.valid || !inviteCheck.invite) {
      throw new Error(
        inviteCheck.reason || "Kode undangan Admin wajib diisi dan masih berlaku."
      );
    }
    normalizedInvite = inviteCheck.invite.code;

    // Verifikasi identitas Admin cukup pilih minimal salah satu: Wajah ATAU Sidik Jari
    if (!params.facePhotoBlob && !params.biometricVerified) {
      throw new Error(
        "Pendaftaran Admin wajib menyelesaikan minimal satu verifikasi: Foto Wajah atau Sidik Jari perangkat."
      );
    }
  } else if (params.inviteCode?.trim()) {
    const inviteCheck = await validateStaffInvite(params.inviteCode, "PENGURUS");
    if (!inviteCheck.valid || !inviteCheck.invite) {
      throw new Error(inviteCheck.reason || "Kode undangan Pengurus tidak valid.");
    }
    normalizedInvite = inviteCheck.invite.code;
  }

  // 2. Buat akun baru atau gunakan akun Satupena yang sudah ada (bila email sudah terdaftar)
  let user;
  let reusedExistingAccount = false;
  try {
    const cred = await createUserWithEmailAndPassword(
      auth,
      normalizedEmail,
      params.password
    );
    user = cred.user;
    await updateProfile(user, { displayName: params.fullName.trim() });
  } catch (err) {
    if (
      err instanceof FirebaseError &&
      err.code === "auth/email-already-in-use"
    ) {
      try {
        const cred = await signInWithEmailAndPassword(
          auth,
          normalizedEmail,
          params.password
        );
        user = cred.user;
        reusedExistingAccount = true;
      } catch {
        throw new Error(
          "Email ini sudah terdaftar. Masukkan kata sandi akun Anda yang sudah ada untuk mengajukan peran Pengurus/Admin."
        );
      }
    } else {
      throw err;
    }
  }

  const uid = user.uid;
  const now = new Date().toISOString();

  // 3. Pastikan profil dasar ada di satupena_users tanpa menimpa akun anggota yang sudah ada
  const userRef = doc(db, COLLECTIONS.users, uid);
  const existingUserSnap = await getDoc(userRef);
  if (existingUserSnap.exists()) {
    const existingData = existingUserSnap.data() as UserDoc;
    if (
      isAdminRole(existingData.role) &&
      existingData.accountStatus === "ACTIVE"
    ) {
      throw new Error(
        "Akun ini sudah aktif sebagai Pengurus/Admin. Silakan langsung masuk melalui halaman login."
      );
    }
  } else {
    await setDoc(userRef, {
      uid,
      email: normalizedEmail,
      displayName: params.fullName.trim(),
      role: "APPLICANT",
      accountStatus: "ACTIVE",
      photoURL: null,
      memberId: null,
      memberNumber: null,
      createdAt: now,
      updatedAt: now,
    });
  }

  let emailSent = false;
  if (params.requestedTrack === "PENGURUS" && !user.emailVerified) {
    try {
      await sendEmailVerification(user);
      emailSent = true;
    } catch {
      emailSent = false;
    }
  }

  let facePhotoUrl: string | null = null;
  let faceVerified = false;
  if (params.requestedTrack === "ADMIN" && params.facePhotoBlob) {
    facePhotoUrl = await encodeImageInline(params.facePhotoBlob, "face");
    faceVerified = true;
  }

  const appDoc: StaffApplicationDoc = {
    applicationId: uid,
    uid,
    email: normalizedEmail,
    fullName: params.fullName.trim(),
    positionTitle: params.positionTitle.trim(),
    requestedTrack: params.requestedTrack,
    targetRole: params.requestedTrack === "ADMIN" ? "ADMIN" : params.targetRole,
    emailVerified: user.emailVerified,
    faceVerified,
    facePhotoUrl,
    faceVerifiedAt: faceVerified ? now : null,
    biometricVerified: Boolean(params.biometricVerified),
    biometricMethod: params.biometricVerified
      ? params.biometricMethod || "ANDROID_BIOMETRIC"
      : null,
    biometricVerifiedAt: params.biometricVerified ? now : null,
    status: "PENDING",
    inviteCode: normalizedInvite,
    createdAt: now,
    updatedAt: now,
  };

  await setDoc(
    doc(db, COLLECTIONS.staffApplications, uid),
    stripUndefined(appDoc as unknown as Record<string, unknown>)
  );

  // 4. Tandai kode undangan telah terpakai (sekali pakai)
  if (normalizedInvite) {
    try {
      await updateDoc(doc(db, COLLECTIONS.staffInvites, normalizedInvite), {
        active: false,
        usedByUid: uid,
        usedByEmail: normalizedEmail,
        usedAt: now,
      });
    } catch {
      // Tetap lanjut meski penandaan kode gagal; pengajuan tetap PENDING
    }
  }

  return { uid, application: appDoc, emailSent, reusedExistingAccount };
}

export async function listStaffApplications(): Promise<StaffApplicationDoc[]> {
  const db = getFirebaseDb();
  if (!db) return [];
  const snap = await getDocs(
    query(collection(db, COLLECTIONS.staffApplications), limit(150))
  );
  return snap.docs
    .map((d) => ({ ...(d.data() as StaffApplicationDoc), applicationId: d.id }))
    .sort((a, b) => (b.createdAt ?? "").localeCompare(a.createdAt ?? ""));
}

export async function resolveStaffApplication(params: {
  application: StaffApplicationDoc;
  decision: "APPROVED" | "REJECTED";
  roleOverride?: StaffTargetRole;
  notes?: string;
  actor: { uid: string; role?: UserRole };
}): Promise<void> {
  const db = getFirebaseDb();
  if (!db) throw new Error("Firebase belum tersedia.");
  const now = new Date().toISOString();
  const finalRole = params.roleOverride ?? params.application.targetRole;

  await updateDoc(
    doc(db, COLLECTIONS.staffApplications, params.application.applicationId),
    {
      status: params.decision,
      targetRole: finalRole,
      reviewedBy: params.actor.uid,
      reviewedAt: now,
      reviewNotes: params.notes?.trim() || null,
      updatedAt: now,
    }
  );

  if (params.decision === "APPROVED") {
    await setDoc(
      doc(db, COLLECTIONS.users, params.application.uid),
      {
        uid: params.application.uid,
        email: params.application.email,
        displayName: params.application.fullName,
        role: finalRole,
        accountStatus: "ACTIVE",
        updatedAt: now,
      },
      { merge: true }
    );
  }

  try {
    await addDoc(collection(db, COLLECTIONS.auditLogs), {
      actorId: params.actor.uid,
      actorRole: params.actor.role,
      action:
        params.decision === "APPROVED"
          ? "STAFF_APPLICATION_APPROVED"
          : "STAFF_APPLICATION_REJECTED",
      target: params.application.email,
      metadata: {
        uid: params.application.uid,
        track: params.application.requestedTrack,
        role: finalRole,
        inviteCode: params.application.inviteCode ?? null,
        faceVerified: params.application.faceVerified,
        biometricVerified: params.application.biometricVerified,
      },
      timestamp: now,
    });
  } catch {
    // Best effort audit
  }
}
