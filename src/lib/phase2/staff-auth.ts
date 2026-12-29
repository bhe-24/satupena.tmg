import {
  addDoc,
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  setDoc,
  updateDoc,
} from "firebase/firestore";
import { getDownloadURL, ref, uploadBytes } from "firebase/storage";
import {
  createUserWithEmailAndPassword,
  sendEmailVerification,
  updateProfile,
} from "firebase/auth";
import {
  getFirebaseAuth,
  getFirebaseDb,
  getFirebaseStorage,
} from "@/lib/firebase/client";
import { COLLECTIONS } from "@/lib/firebase/collections";
import { isAdminRole } from "@/lib/auth/permissions";
import type {
  AccountStatus,
  StaffApplicationDoc,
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

/**
 * Memeriksa keanggotaan Pengurus/Admin secara ketat di database Firestore.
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

  // Cek apakah memiliki pengajuan Pengurus/Admin yang masih menunggu persetujuan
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
  uid: string,
  blob: Blob
): Promise<string> {
  const storage = getFirebaseStorage();
  if (!storage) throw new Error("Firebase Storage belum tersedia.");
  const path = `staff_verifications/${uid}/face-${Date.now()}.jpg`;
  const storageRef = ref(storage, path);
  await uploadBytes(storageRef, blob, { contentType: "image/jpeg" });
  return getDownloadURL(storageRef);
}

export async function submitStaffApplication(params: {
  fullName: string;
  positionTitle: string;
  email: string;
  password: string;
  requestedTrack: StaffTrack;
  targetRole: StaffTargetRole;
  facePhotoBlob?: Blob | null;
  biometricVerified?: boolean;
  biometricMethod?: string | null;
}): Promise<{ uid: string; application: StaffApplicationDoc; emailSent: boolean }> {
  const auth = getFirebaseAuth();
  const db = getFirebaseDb();
  if (!auth || !db) {
    throw new Error("Firebase belum dikonfigurasi.");
  }

  const normalizedEmail = params.email.trim().toLowerCase();
  const cred = await createUserWithEmailAndPassword(
    auth,
    normalizedEmail,
    params.password
  );
  const uid = cred.user.uid;
  await updateProfile(cred.user, { displayName: params.fullName.trim() });

  const now = new Date().toISOString();

  // Pastikan dokumen dasar ada sebagai APPLICANT agar tidak mendapat hak admin sebelum disetujui
  await setDoc(
    doc(db, COLLECTIONS.users, uid),
    {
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
    },
    { merge: true }
  );

  let emailSent = false;
  if (params.requestedTrack === "PENGURUS") {
    try {
      await sendEmailVerification(cred.user);
      emailSent = true;
    } catch {
      emailSent = false;
    }
  }

  let facePhotoUrl: string | null = null;
  let faceVerified = false;
  if (params.requestedTrack === "ADMIN" && params.facePhotoBlob) {
    facePhotoUrl = await uploadFaceVerificationPhoto(uid, params.facePhotoBlob);
    faceVerified = true;
  }

  const appDoc: StaffApplicationDoc = {
    applicationId: uid,
    uid,
    email: normalizedEmail,
    fullName: params.fullName.trim(),
    positionTitle: params.positionTitle.trim(),
    requestedTrack: params.requestedTrack,
    targetRole: params.targetRole,
    emailVerified: cred.user.emailVerified,
    faceVerified,
    facePhotoUrl,
    faceVerifiedAt: faceVerified ? now : null,
    biometricVerified: Boolean(params.biometricVerified),
    biometricMethod: params.biometricVerified
      ? params.biometricMethod || "ANDROID_BIOMETRIC"
      : null,
    biometricVerifiedAt: params.biometricVerified ? now : null,
    status: "PENDING",
    createdAt: now,
    updatedAt: now,
  };

  await setDoc(
    doc(db, COLLECTIONS.staffApplications, uid),
    stripUndefined(appDoc as unknown as Record<string, unknown>)
  );

  return { uid, application: appDoc, emailSent };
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
        faceVerified: params.application.faceVerified,
        biometricVerified: params.application.biometricVerified,
      },
      timestamp: now,
    });
  } catch {
    // Best effort audit
  }
}
