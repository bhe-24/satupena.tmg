import {
  addDoc,
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  runTransaction,
  setDoc,
  updateDoc,
  where,
} from "firebase/firestore";
import { updateProfile } from "firebase/auth";
import { getFirebaseAuth, getFirebaseDb } from "@/lib/firebase/client";
import { encodeImageInline } from "@/lib/media/inlineMedia";
import {
  COLLECTIONS,
  formatMemberNumber,
  formatRegistrationNumber,
} from "@/lib/firebase/collections";
import { addFiveYears } from "./validity";
import type {
  ApplicationStatus,
  MemberDoc,
  MembershipApplicationDoc,
  MembershipApplicationInput,
  NotificationType,
  UserRole,
} from "@/types/database";

const MAX_AVATAR_BYTES = 2 * 1024 * 1024;
const ALLOWED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];

async function createNotification(params: {
  recipientId: string;
  title: string;
  message: string;
  type: NotificationType;
  relatedPath?: string | null;
}) {
  const db = getFirebaseDb();
  if (!db) return;
  try {
    await addDoc(collection(db, COLLECTIONS.notifications), {
      recipientId: params.recipientId,
      title: params.title,
      message: params.message,
      type: params.type,
      readStatus: false,
      relatedPath: params.relatedPath ?? null,
      createdAt: new Date().toISOString(),
    });
  } catch {
    // Abaikan jika aturan notifikasi memerlukan Admin SDK
  }
}

async function writeAuditLog(params: {
  actorId: string;
  actorRole?: UserRole;
  action: string;
  target: string;
  metadata?: Record<string, unknown>;
}) {
  const db = getFirebaseDb();
  if (!db) return;
  try {
    await addDoc(collection(db, COLLECTIONS.auditLogs), {
      actorId: params.actorId,
      actorRole: params.actorRole,
      action: params.action,
      target: params.target,
      metadata: params.metadata ?? {},
      timestamp: new Date().toISOString(),
    });
  } catch {
    // Audit log best-effort dari client; server SDK akan menjamin di produksi
  }
}

export async function uploadProfilePhoto(
  _uid: string,
  file: File
): Promise<string> {
  if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
    throw new Error("Format foto harus JPEG, PNG, atau WebP.");
  }
  if (file.size > MAX_AVATAR_BYTES) {
    throw new Error("Ukuran foto profil maksimal 2 MB.");
  }
  return encodeImageInline(file, "avatar");
}

export async function getUserApplication(
  uid: string
): Promise<MembershipApplicationDoc | null> {
  const db = getFirebaseDb();
  if (!db) return null;
  try {
    const q = query(
      collection(db, COLLECTIONS.membershipApplications),
      where("uid", "==", uid),
      limit(1)
    );
    const snap = await getDocs(q);
    if (snap.empty) return null;
    const d = snap.docs[0];
    return { ...(d.data() as MembershipApplicationDoc), applicationId: d.id };
  } catch {
    return null;
  }
}

export async function submitMembershipApplication(params: {
  uid: string;
  input: MembershipApplicationInput;
  profilePhotoFile?: File | null;
}): Promise<MembershipApplicationDoc> {
  const db = getFirebaseDb();
  if (!db) throw new Error("Konfigurasi Firebase belum tersedia.");

  // Cegah duplikasi berdasarkan uid
  const existingByUid = await getUserApplication(params.uid);
  if (existingByUid && existingByUid.status !== "REJECTED") {
    throw new Error(
      `Anda sudah memiliki pengajuan dengan nomor ${existingByUid.registrationNumber}.`
    );
  }

  // Cegah duplikasi berdasarkan email
  const emailLower = params.input.email.toLowerCase();
  try {
    const emailSnap = await getDocs(
      query(
        collection(db, COLLECTIONS.membershipApplications),
        where("personalData.email", "==", emailLower),
        limit(1)
      )
    );
    if (
      !emailSnap.empty &&
      (emailSnap.docs[0].data()?.uid as string) !== params.uid &&
      (emailSnap.docs[0].data()?.status as string) !== "REJECTED"
    ) {
      throw new Error("Email ini sudah terdaftar pada pengajuan anggota lain.");
    }
  } catch (err) {
    if (err instanceof Error && err.message.includes("Email ini sudah terdaftar")) {
      throw err;
    }
    // Abaikan jika Firestore rules membatasi query lintas pengguna di client
  }

  let profilePhotoUrl: string | undefined;
  if (params.profilePhotoFile) {
    profilePhotoUrl = await uploadProfilePhoto(
      params.uid,
      params.profilePhotoFile
    );
  }

  const now = new Date().toISOString();
  const year = new Date().getFullYear();
  const randomSeq = Math.floor(1000 + Math.random() * 8999);
  const registrationNumber = formatRegistrationNumber(year, randomSeq);

  const docRef = doc(collection(db, COLLECTIONS.membershipApplications));
  const payload: MembershipApplicationDoc = {
    applicationId: docRef.id,
    uid: params.uid,
    registrationNumber,
    personalData: {
      fullName: params.input.fullName,
      penName: params.input.penName || undefined,
      birthPlace: params.input.birthPlace,
      birthDate: params.input.birthDate,
      address: params.input.address,
      whatsappNumber: params.input.whatsappNumber,
      email: emailLower,
      profilePhotoUrl,
      writingFields: params.input.writingFields,
      writingExperience: params.input.writingExperience,
      reasonToJoin: params.input.reasonToJoin,
    },
    consents: {
      membershipTermsAccepted: params.input.membershipTermsAccepted,
      privacyPolicyAccepted: params.input.privacyPolicyAccepted,
      acceptedAt: now,
    },
    // Fase 1 gratis — struktur disiapkan untuk kemungkinan iuran masa depan
    dues: {
      required: false,
      amount: 0,
      currency: "IDR",
      paymentStatus: "FREE",
    },
    submissionDate: now,
    status: "PENDING",
    reviewedBy: null,
    reviewedAt: null,
    reviewNotes: null,
    updatedAt: now,
  };

  await setDoc(docRef, payload);

  await createNotification({
    recipientId: params.uid,
    title: "Pendaftaran Berhasil Dikirim",
    message: `Pengajuan Anda (${registrationNumber}) telah diterima dan sedang menunggu pemeriksaan administrator.`,
    type: "APPLICATION_SUBMITTED",
    relatedPath: "/pendaftaran",
  });

  return payload;
}

export async function resubmitMembershipApplication(params: {
  applicationId: string;
  uid: string;
  input: MembershipApplicationInput;
  existingPhotoUrl?: string;
  profilePhotoFile?: File | null;
}): Promise<void> {
  const db = getFirebaseDb();
  if (!db) throw new Error("Konfigurasi Firebase belum tersedia.");

  let profilePhotoUrl = params.existingPhotoUrl;
  if (params.profilePhotoFile) {
    profilePhotoUrl = await uploadProfilePhoto(
      params.uid,
      params.profilePhotoFile
    );
  }

  const now = new Date().toISOString();
  await updateDoc(
    doc(db, COLLECTIONS.membershipApplications, params.applicationId),
    {
      personalData: {
        fullName: params.input.fullName,
        penName: params.input.penName || undefined,
        birthPlace: params.input.birthPlace,
        birthDate: params.input.birthDate,
        address: params.input.address,
        whatsappNumber: params.input.whatsappNumber,
        email: params.input.email.toLowerCase(),
        profilePhotoUrl: profilePhotoUrl ?? null,
        writingFields: params.input.writingFields,
        writingExperience: params.input.writingExperience,
        reasonToJoin: params.input.reasonToJoin,
      },
      status: "PENDING",
      updatedAt: now,
    }
  );
}

export async function approveMembershipApplication(params: {
  application: MembershipApplicationDoc;
  adminUid: string;
  adminRole?: UserRole;
  reviewNotes?: string;
}): Promise<MemberDoc> {
  const db = getFirebaseDb();
  if (!db) throw new Error("Konfigurasi Firebase belum tersedia.");

  const now = new Date().toISOString();
  const year = new Date().getFullYear();
  const counterRef = doc(db, COLLECTIONS.counters, `member_number_${year}`);
  const appRef = doc(
    db,
    COLLECTIONS.membershipApplications,
    params.application.applicationId
  );
  const userRef = doc(db, COLLECTIONS.users, params.application.uid);

  const memberDoc = await runTransaction(db, async (tx) => {
    const counterSnap = await tx.get(counterRef);
    const currentSeq = counterSnap.exists()
      ? Number(counterSnap.data()?.lastSequence ?? 0)
      : 0;
    const nextSeq = currentSeq + 1;
    const memberNumber = formatMemberNumber(year, nextSeq);
    const expiresAt = addFiveYears(now);

    const newMember: MemberDoc = {
      memberId: memberNumber,
      uid: params.application.uid,
      memberNumber,
      fullName: params.application.personalData.fullName,
      penName: params.application.personalData.penName ?? null,
      profilePhoto: params.application.personalData.profilePhotoUrl ?? null,
      publicBiography: null,
      writingFields: params.application.personalData.writingFields,
      publishedBooks: [],
      socialLinks: {},
      showSocialLinksPublicly: false,
      joinedAt: now,
      expiresAt,
      administrativeStatus: "ACTIVE",
      membershipStatus: "ACTIVE",
      renewalHistory: [],
      privacyConsent: {
        directoryVisible: true,
        consentedAt: params.application.consents.acceptedAt,
      },
      dues: params.application.dues ?? {
        required: false,
        amount: 0,
        currency: "IDR",
        paymentStatus: "FREE",
      },
      cardIssuedAt: now,
      cardReissueCount: 0,
      createdAt: now,
      updatedAt: now,
    };

    tx.set(counterRef, { year, lastSequence: nextSeq, updatedAt: now }, { merge: true });
    tx.set(doc(db, COLLECTIONS.members, memberNumber), newMember);
    tx.update(appRef, {
      status: "APPROVED",
      reviewedBy: params.adminUid,
      reviewedAt: now,
      reviewNotes: params.reviewNotes ?? null,
      updatedAt: now,
    });
    tx.set(
      userRef,
      {
        role: "MEMBER",
        memberId: memberNumber,
        memberNumber,
        updatedAt: now,
      },
      { merge: true }
    );

    return newMember;
  });

  await Promise.all([
    createNotification({
      recipientId: params.application.uid,
      title: "Pendaftaran Anggota Disetujui",
      message: `Selamat bergabung! Nomor anggota resmi Anda adalah ${memberDoc.memberNumber}.`,
      type: "APPLICATION_APPROVED",
      relatedPath: "/portal",
    }),
    createNotification({
      recipientId: params.application.uid,
      title: "Kartu Anggota Digital Diterbitkan",
      message: `Kartu anggota digital ${memberDoc.memberNumber} telah aktif dan berlaku selama 5 tahun.`,
      type: "MEMBER_CARD_ISSUED",
      relatedPath: "/portal/kartu",
    }),
    writeAuditLog({
      actorId: params.adminUid,
      actorRole: params.adminRole,
      action: "APPROVE_MEMBERSHIP_APPLICATION",
      target: memberDoc.memberNumber,
      metadata: { applicationId: params.application.applicationId },
    }),
  ]);

  return memberDoc;
}

export async function updateApplicationStatus(params: {
  application: MembershipApplicationDoc;
  status: Extract<
    ApplicationStatus,
    "UNDER_REVIEW" | "NEEDS_CORRECTION" | "REJECTED"
  >;
  adminUid: string;
  adminRole?: UserRole;
  reviewNotes: string;
}): Promise<void> {
  const db = getFirebaseDb();
  if (!db) throw new Error("Konfigurasi Firebase belum tersedia.");

  const now = new Date().toISOString();
  await updateDoc(
    doc(db, COLLECTIONS.membershipApplications, params.application.applicationId),
    {
      status: params.status,
      reviewedBy: params.adminUid,
      reviewedAt: now,
      reviewNotes: params.reviewNotes,
      updatedAt: now,
    }
  );

  if (params.status === "NEEDS_CORRECTION") {
    await createNotification({
      recipientId: params.application.uid,
      title: "Permintaan Perbaikan Data Pendaftaran",
      message: params.reviewNotes || "Mohon periksa kembali data pendaftaran Anda.",
      type: "APPLICATION_NEEDS_CORRECTION",
      relatedPath: "/pendaftaran",
    });
  } else if (params.status === "REJECTED") {
    await createNotification({
      recipientId: params.application.uid,
      title: "Pendaftaran Anggota Belum Disetujui",
      message: params.reviewNotes || "Pengajuan keanggotaan belum dapat disetujui.",
      type: "APPLICATION_REJECTED",
      relatedPath: "/pendaftaran",
    });
  }

  await writeAuditLog({
    actorId: params.adminUid,
    actorRole: params.adminRole,
    action: `APPLICATION_${params.status}`,
    target: params.application.applicationId,
    metadata: { reviewNotes: params.reviewNotes },
  });
}

export async function requestMemberRenewal(memberId: string): Promise<void> {
  const db = getFirebaseDb();
  if (!db) throw new Error("Konfigurasi Firebase belum tersedia.");
  await updateDoc(doc(db, COLLECTIONS.members, memberId), {
    membershipStatus: "PENDING_RENEWAL",
    updatedAt: new Date().toISOString(),
  });
}

export async function renewMemberFiveYears(params: {
  member: MemberDoc;
  adminUid: string;
  adminRole?: UserRole;
  notes?: string;
}): Promise<string> {
  const db = getFirebaseDb();
  if (!db) throw new Error("Konfigurasi Firebase belum tersedia.");

  const now = new Date().toISOString();
  const baseDate =
    new Date(params.member.expiresAt).getTime() > Date.now()
      ? params.member.expiresAt
      : now;
  const newExpiresAt = addFiveYears(baseDate);

  const renewalRecord = {
    renewalId: `ren-${Date.now()}`,
    renewedAt: now,
    previousExpiresAt: params.member.expiresAt,
    newExpiresAt,
    approvedBy: params.adminUid,
    notes: params.notes,
  };

  await updateDoc(doc(db, COLLECTIONS.members, params.member.memberId), {
    expiresAt: newExpiresAt,
    membershipStatus: "ACTIVE",
    administrativeStatus: "ACTIVE",
    renewalHistory: [...(params.member.renewalHistory ?? []), renewalRecord],
    updatedAt: now,
  });

  await Promise.all([
    createNotification({
      recipientId: params.member.uid,
      title: "Perpanjangan Keanggotaan Disetujui",
      message: `Keanggotaan ${params.member.memberNumber} diperpanjang 5 tahun hingga ${new Date(newExpiresAt).toLocaleDateString("id-ID")}.`,
      type: "APPLICATION_APPROVED",
      relatedPath: "/portal/kartu",
    }),
    writeAuditLog({
      actorId: params.adminUid,
      actorRole: params.adminRole,
      action: "RENEW_MEMBER_FIVE_YEARS",
      target: params.member.memberNumber,
      metadata: { previousExpiresAt: params.member.expiresAt, newExpiresAt },
    }),
  ]);

  return newExpiresAt;
}

export async function toggleMemberAdministrativeStatus(params: {
  member: MemberDoc;
  adminUid: string;
  adminRole?: UserRole;
}): Promise<"ACTIVE" | "INACTIVE"> {
  const db = getFirebaseDb();
  if (!db) throw new Error("Konfigurasi Firebase belum tersedia.");

  const nextAdminStatus =
    params.member.administrativeStatus === "ACTIVE" ? "INACTIVE" : "ACTIVE";
  const nextMembershipStatus =
    nextAdminStatus === "INACTIVE" ? "INACTIVE" : "ACTIVE";
  const now = new Date().toISOString();

  await updateDoc(doc(db, COLLECTIONS.members, params.member.memberId), {
    administrativeStatus: nextAdminStatus,
    membershipStatus: nextMembershipStatus,
    updatedAt: now,
  });

  await writeAuditLog({
    actorId: params.adminUid,
    actorRole: params.adminRole,
    action: `MEMBER_ADMIN_STATUS_${nextAdminStatus}`,
    target: params.member.memberNumber,
  });

  return nextAdminStatus;
}

export async function reissueMemberCard(params: {
  member: MemberDoc;
  adminUid: string;
  adminRole?: UserRole;
}): Promise<void> {
  const db = getFirebaseDb();
  if (!db) throw new Error("Konfigurasi Firebase belum tersedia.");

  const now = new Date().toISOString();
  await updateDoc(doc(db, COLLECTIONS.members, params.member.memberId), {
    cardIssuedAt: now,
    cardReissueCount: (params.member.cardReissueCount ?? 0) + 1,
    updatedAt: now,
  });

  await Promise.all([
    createNotification({
      recipientId: params.member.uid,
      title: "Kartu Anggota Diperbarui",
      message: `Kartu anggota ${params.member.memberNumber} telah diterbitkan ulang oleh administrator.`,
      type: "MEMBER_CARD_ISSUED",
      relatedPath: "/portal/kartu",
    }),
    writeAuditLog({
      actorId: params.adminUid,
      actorRole: params.adminRole,
      action: "REISSUE_MEMBER_CARD",
      target: params.member.memberNumber,
    }),
  ]);
}

export async function updateMemberPublicProfile(params: {
  memberId: string;
  penName: string;
  publicBiography: string;
  writingFields: string[];
  publishedBooks: string[];
  socialLinks: {
    instagram?: string;
    facebook?: string;
    x?: string;
    website?: string;
  };
  directoryVisible: boolean;
  showSocialLinksPublicly: boolean;
}): Promise<void> {
  const db = getFirebaseDb();
  if (!db) throw new Error("Konfigurasi Firebase belum tersedia.");

  const memberRef = doc(db, COLLECTIONS.members, params.memberId);
  const existing = await getDoc(memberRef);
  const consentedAt = existing.exists()
    ? ((existing.data()?.privacyConsent?.consentedAt as string) ??
      new Date().toISOString())
    : new Date().toISOString();

  await updateDoc(memberRef, {
    penName: params.penName.trim() || null,
    publicBiography: params.publicBiography.trim() || null,
    writingFields: params.writingFields,
    publishedBooks: params.publishedBooks,
    socialLinks: params.socialLinks,
    showSocialLinksPublicly: params.showSocialLinksPublicly,
    privacyConsent: {
      directoryVisible: params.directoryVisible,
      consentedAt,
    },
    updatedAt: new Date().toISOString(),
  });
}

export async function updateAccountBasicProfile(params: {
  uid: string;
  displayName: string;
  photoFile?: File | null;
  currentPhotoUrl?: string | null;
  memberId?: string | null;
}): Promise<{ photoURL: string | null }> {
  const db = getFirebaseDb();
  if (!db) throw new Error("Konfigurasi Firebase belum tersedia.");

  let photoURL = params.currentPhotoUrl ?? null;
  if (params.photoFile) {
    photoURL = await uploadProfilePhoto(params.uid, params.photoFile);
  }

  const trimmedName = params.displayName.trim();
  const now = new Date().toISOString();

  await setDoc(
    doc(db, COLLECTIONS.users, params.uid),
    {
      displayName: trimmedName,
      photoURL,
      updatedAt: now,
    },
    { merge: true }
  );

  if (params.memberId) {
    await updateDoc(doc(db, COLLECTIONS.members, params.memberId), {
      fullName: trimmedName,
      profilePhoto: photoURL,
      updatedAt: now,
    }).catch(() => {});
  }

  const auth = getFirebaseAuth();
  if (auth?.currentUser && auth.currentUser.uid === params.uid) {
    await updateProfile(auth.currentUser, { displayName: trimmedName }).catch(
      () => {}
    );
  }

  return { photoURL };
}

export async function listAllApplications(): Promise<
  MembershipApplicationDoc[]
> {
  const db = getFirebaseDb();
  if (!db) return [];
  const snap = await getDocs(
    query(collection(db, COLLECTIONS.membershipApplications), limit(100))
  );
  return snap.docs
    .map((d) => ({
      ...(d.data() as MembershipApplicationDoc),
      applicationId: d.id,
    }))
    .sort((a, b) => b.submissionDate.localeCompare(a.submissionDate));
}

export async function listAllMembers(): Promise<MemberDoc[]> {
  const db = getFirebaseDb();
  if (!db) return [];
  const snap = await getDocs(query(collection(db, COLLECTIONS.members), limit(200)));
  return snap.docs
    .map((d) => ({ ...(d.data() as MemberDoc), memberId: d.id }))
    .sort((a, b) => a.memberNumber.localeCompare(b.memberNumber));
}
