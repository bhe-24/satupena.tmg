import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  query,
  runTransaction,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from "firebase/firestore";
import { getDownloadURL, ref, uploadBytes } from "firebase/storage";
import { getFirebaseDb, getFirebaseStorage } from "@/lib/firebase/client";
import {
  COLLECTIONS,
  formatCertificateNumber,
} from "@/lib/firebase/collections";
import { addFiveYears, getMembershipValidityInfo } from "@/lib/membership/validity";
import type {
  AnnouncementCategory,
  AnnouncementDoc,
  AnnouncementTarget,
  ArchiveCategory,
  AttendanceHistoryEntry,
  AttendanceStatus,
  AuditLogDoc,
  CertificateDoc,
  CertificateTemplateDoc,
  ContributionType,
  EventDoc,
  EventParticipantType,
  EventRegistrationDoc,
  EventRegistrationStatus,
  MemberContributionDoc,
  MemberDoc,
  MembershipRenewalRequestDoc,
  OrganizationArchiveDoc,
  UserDoc,
  UserRole,
  WorkDoc,
} from "@/types/database";

export interface Actor {
  uid: string;
  role?: UserRole;
  name?: string;
}

const MAX_ARCHIVE_BYTES = 25 * 1024 * 1024;
const ALLOWED_ARCHIVE_TYPES = [
  "application/pdf",
  "image/jpeg",
  "image/png",
  "image/webp",
];

function stripUndefined<T extends Record<string, unknown>>(obj: T): Partial<T> {
  const result: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(obj)) {
    if (value !== undefined) {
      result[key] = value;
    }
  }
  return result as Partial<T>;
}

async function writeAudit(
  actor: Actor,
  action: string,
  target: string,
  metadata?: Record<string, unknown>
) {
  const db = getFirebaseDb();
  if (!db) return;
  try {
    await addDoc(collection(db, COLLECTIONS.auditLogs), {
      actorId: actor.uid,
      actorRole: actor.role,
      action,
      target,
      metadata: metadata ?? {},
      timestamp: new Date().toISOString(),
    });
  } catch {
    // Best effort pada client SDK
  }
}

export function generateCheckInToken(): string {
  const bytes = new Uint8Array(16);
  if (typeof crypto !== "undefined" && crypto.getRandomValues) {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i++) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  const hex = Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("")
    .toUpperCase();
  return `TKT-${hex.slice(0, 12)}`;
}

export async function sha256Hex(input: string): Promise<string> {
  if (typeof crypto !== "undefined" && crypto.subtle) {
    const data = new TextEncoder().encode(input);
    const hashBuffer = await crypto.subtle.digest("SHA-256", data);
    return Array.from(new Uint8Array(hashBuffer))
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");
  }
  return input;
}

export function downloadCsv(
  filename: string,
  headers: string[],
  rows: (string | number | boolean | null | undefined)[][]
) {
  const escapeCell = (val: unknown) => {
    const str = String(val ?? "").replace(/"/g, '""');
    return `"${str}"`;
  };
  const csv = [
    headers.map(escapeCell).join(","),
    ...rows.map((r) => r.map(escapeCell).join(",")),
  ].join("\n");
  const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

/* ============================================================================
   1. KEGIATAN LANJUTAN, PENDAFTARAN UMUM/ANGGOTA & PRESENSI QR/MANUAL
   ============================================================================ */

export async function saveEventExtended(
  input: {
    eventId?: string;
    title: string;
    description: string;
    date: string;
    timeLabel?: string;
    location: string;
    organizer: string;
    quota?: number | null;
    registrationStatus: EventRegistrationStatus;
    registrationInfo?: string;
    poster?: string | null;
    registeredCount?: number;
    participantType: EventParticipantType;
    registrationDeadline?: string | null;
    allowSelfCancel: boolean;
    enableCertificate: boolean;
    attendanceMode: "QR_AND_MANUAL" | "MANUAL_ONLY";
    archived?: boolean;
    cancelledReason?: string | null;
  },
  actor: Actor
): Promise<EventDoc> {
  const db = getFirebaseDb();
  if (!db) throw new Error("Firebase belum tersedia.");
  const now = new Date().toISOString();
  const docRef = input.eventId
    ? doc(db, COLLECTIONS.events, input.eventId)
    : doc(collection(db, COLLECTIONS.events));

  const payload: EventDoc = {
    eventId: docRef.id,
    title: input.title.trim(),
    description: input.description.trim(),
    date: input.date,
    timeLabel: input.timeLabel?.trim() || undefined,
    location: input.location.trim(),
    organizer: input.organizer.trim() || "Satupena Temanggung",
    quota:
      typeof input.quota === "number" && input.quota > 0 ? input.quota : null,
    registeredCount: input.registeredCount ?? 0,
    registrationStatus: input.registrationStatus,
    registrationInfo: input.registrationInfo?.trim() || undefined,
    poster: input.poster ?? null,
    participantType: input.participantType,
    registrationDeadline: input.registrationDeadline || null,
    allowSelfCancel: input.allowSelfCancel,
    enableCertificate: input.enableCertificate,
    attendanceMode: input.attendanceMode,
    archived: Boolean(input.archived),
    cancelledReason: input.cancelledReason?.trim() || null,
    createdAt: now,
    updatedAt: now,
  };

  if (input.eventId) {
    const { createdAt: _ignoredCreatedAt, ...updateFields } = payload;
    void _ignoredCreatedAt;
    await updateDoc(docRef, stripUndefined(updateFields));
    await writeAudit(actor, "EVENT_UPDATED", docRef.id, {
      title: payload.title,
      participantType: payload.participantType,
      status: payload.registrationStatus,
    });
  } else {
    await setDoc(docRef, stripUndefined(payload as unknown as Record<string, unknown>));
    await writeAudit(actor, "EVENT_CREATED", docRef.id, {
      title: payload.title,
      participantType: payload.participantType,
    });
  }
  return payload;
}

export async function registerEventPhase2(params: {
  event: EventDoc;
  userId?: string | null;
  isGuest: boolean;
  attendeeName: string;
  attendeeEmail: string;
  attendeePhone?: string;
}): Promise<EventRegistrationDoc> {
  const db = getFirebaseDb();
  if (!db) throw new Error("Firebase belum tersedia.");

  const { event, userId, isGuest } = params;
  if (event.registrationStatus !== "OPEN") {
    throw new Error("Pendaftaran untuk kegiatan ini sedang tidak dibuka.");
  }
  if (
    event.registrationDeadline &&
    new Date(event.registrationDeadline).getTime() < Date.now()
  ) {
    throw new Error("Batas waktu pendaftaran kegiatan ini sudah berakhir.");
  }
  if (isGuest && (event.participantType ?? "PUBLIC_ALLOWED") === "MEMBERS_ONLY") {
    throw new Error("Kegiatan ini khusus untuk anggota yang sudah masuk akun.");
  }

  // Cegah duplikasi pendaftaran untuk akun login
  if (userId) {
    const dupSnap = await getDocs(
      query(
        collection(db, COLLECTIONS.eventRegistrations),
        where("eventId", "==", event.eventId),
        where("userId", "==", userId),
        limit(5)
      )
    );
    const activeExisting = dupSnap.docs.find(
      (d) => (d.data().status as string) !== "CANCELLED"
    );
    if (activeExisting) {
      throw new Error("Anda sudah terdaftar pada kegiatan ini.");
    }
  }

  const isFull =
    typeof event.quota === "number" &&
    event.quota > 0 &&
    (event.registeredCount ?? 0) >= event.quota;
  const status: EventRegistrationDoc["status"] = isFull
    ? "WAITLIST"
    : "REGISTERED";

  const token = generateCheckInToken();
  const tokenHash = await sha256Hex(token);
  const now = new Date().toISOString();
  const regRef = doc(collection(db, COLLECTIONS.eventRegistrations));

  const docData: EventRegistrationDoc = {
    registrationId: regRef.id,
    eventId: event.eventId,
    eventTitle: event.title,
    eventDate: event.date,
    userId: isGuest ? null : userId ?? null,
    isGuest,
    attendeeName: params.attendeeName.trim(),
    attendeeEmail: params.attendeeEmail.trim().toLowerCase(),
    attendeePhone: params.attendeePhone?.trim() || undefined,
    attendeeCategory: isGuest ? "PUBLIC" : "MEMBER",
    status,
    attendance: "UNKNOWN",
    checkInToken: token,
    checkInTokenHash: tokenHash,
    checkedInAt: null,
    checkedInBy: null,
    attendanceHistory: [],
    createdAt: now,
  };

  await setDoc(regRef, stripUndefined(docData as unknown as Record<string, unknown>));

  if (status === "REGISTERED") {
    try {
      await updateDoc(doc(db, COLLECTIONS.events, event.eventId), {
        registeredCount: increment(1),
        updatedAt: now,
      });
    } catch {
      // Tetap berhasil menyimpan pendaftaran meski kuota counter gagal
    }
  }

  return docData;
}

export async function cancelEventRegistration(
  reg: EventRegistrationDoc,
  actorUid?: string
): Promise<void> {
  const db = getFirebaseDb();
  if (!db) throw new Error("Firebase belum tersedia.");
  await updateDoc(
    doc(db, COLLECTIONS.eventRegistrations, reg.registrationId),
    { status: "CANCELLED" }
  );
  if (reg.status === "REGISTERED") {
    try {
      await updateDoc(doc(db, COLLECTIONS.events, reg.eventId), {
        registeredCount: increment(-1),
        updatedAt: new Date().toISOString(),
      });
    } catch {
      // Best effort decrement
    }
  }
  if (actorUid) {
    await writeAudit({ uid: actorUid }, "EVENT_REGISTRATION_CANCELLED", reg.registrationId, {
      eventId: reg.eventId,
    });
  }
}

export async function updateAttendanceWithHistory(params: {
  registration: EventRegistrationDoc;
  nextStatus: AttendanceStatus;
  actor: Actor;
  method: "QR" | "MANUAL";
  note?: string;
}): Promise<AttendanceHistoryEntry[]> {
  const db = getFirebaseDb();
  if (!db) throw new Error("Firebase belum tersedia.");

  const now = new Date().toISOString();
  const trimmedNote = params.note?.trim();
  const entry: AttendanceHistoryEntry = {
    from: params.registration.attendance,
    to: params.nextStatus,
    by: params.actor.name || params.actor.uid,
    at: now,
    method: params.method,
    ...(trimmedNote ? { note: trimmedNote } : {}),
  };
  const nextHistory = [...(params.registration.attendanceHistory ?? []), entry];

  await updateDoc(
    doc(db, COLLECTIONS.eventRegistrations, params.registration.registrationId),
    {
      attendance: params.nextStatus,
      checkedInAt: params.nextStatus === "PRESENT" ? now : null,
      checkedInBy: params.actor.uid,
      attendanceHistory: nextHistory,
    }
  );

  await writeAudit(
    params.actor,
    "ATTENDANCE_UPDATED",
    params.registration.registrationId,
    {
      eventId: params.registration.eventId,
      attendeeName: params.registration.attendeeName,
      from: params.registration.attendance,
      to: params.nextStatus,
      method: params.method,
    }
  );

  return nextHistory;
}

export async function checkInByToken(
  eventId: string,
  rawToken: string,
  actor: Actor
): Promise<EventRegistrationDoc> {
  const db = getFirebaseDb();
  if (!db) throw new Error("Firebase belum tersedia.");
  const normalized = rawToken.trim().toUpperCase();
  if (!normalized) throw new Error("Token QR tidak boleh kosong.");

  const hash = await sha256Hex(normalized);
  const snap = await getDocs(
    query(
      collection(db, COLLECTIONS.eventRegistrations),
      where("eventId", "==", eventId),
      where("checkInTokenHash", "==", hash),
      limit(1)
    )
  );
  if (snap.empty) {
    throw new Error("Token QR tidak ditemukan atau bukan untuk kegiatan ini.");
  }
  const d = snap.docs[0];
  const reg = {
    ...(d.data() as EventRegistrationDoc),
    registrationId: d.id,
  };
  if (reg.status === "CANCELLED") {
    throw new Error("Pendaftaran peserta ini telah dibatalkan.");
  }
  const history = await updateAttendanceWithHistory({
    registration: reg,
    nextStatus: "PRESENT",
    actor,
    method: "QR",
    note: "Verifikasi token QR panitia",
  });
  return {
    ...reg,
    attendance: "PRESENT",
    checkedInAt: new Date().toISOString(),
    checkedInBy: actor.uid,
    attendanceHistory: history,
  };
}

/* ============================================================================
   2. SERTIFIKAT DIGITAL & VERIFIKASI PUBLIK
   ============================================================================ */

export async function listCertificateTemplates(): Promise<CertificateTemplateDoc[]> {
  const db = getFirebaseDb();
  if (!db) return [];
  const snap = await getDocs(
    query(collection(db, COLLECTIONS.certificateTemplates), limit(50))
  );
  return snap.docs
    .map((d) => ({ ...(d.data() as CertificateTemplateDoc), templateId: d.id }))
    .sort((a, b) => (b.updatedAt ?? "").localeCompare(a.updatedAt ?? ""));
}

export async function saveCertificateTemplate(
  input: {
    templateId?: string;
    name: string;
    signerName: string;
    signerTitle: string;
    organizationLabel?: string;
    isDefault?: boolean;
  },
  actor: Actor
): Promise<CertificateTemplateDoc> {
  const db = getFirebaseDb();
  if (!db) throw new Error("Firebase belum tersedia.");
  const now = new Date().toISOString();
  const docRef = input.templateId
    ? doc(db, COLLECTIONS.certificateTemplates, input.templateId)
    : doc(collection(db, COLLECTIONS.certificateTemplates));

  const payload: CertificateTemplateDoc = {
    templateId: docRef.id,
    name: input.name.trim(),
    signerName: input.signerName.trim(),
    signerTitle: input.signerTitle.trim(),
    organizationLabel:
      input.organizationLabel?.trim() ||
      "Perkumpulan Penulis Indonesia (Satupena) Kab. Temanggung",
    isDefault: Boolean(input.isDefault),
    createdAt: now,
    updatedAt: now,
  };
  await setDoc(docRef, stripUndefined(payload as unknown as Record<string, unknown>), { merge: true });
  await writeAudit(actor, "CERTIFICATE_TEMPLATE_SAVED", docRef.id, {
    name: payload.name,
  });
  return payload;
}

export async function issueCertificatesBatch(params: {
  event: EventDoc;
  template: CertificateTemplateDoc;
  registrants: EventRegistrationDoc[];
  roleLabel: string;
  actor: Actor;
}): Promise<CertificateDoc[]> {
  const db = getFirebaseDb();
  if (!db) throw new Error("Firebase belum tersedia.");

  // Validasi ketat: hanya peserta berstatus PRESENT yang boleh menerima sertifikat
  const eligible = params.registrants.filter(
    (r) => r.status === "REGISTERED" && r.attendance === "PRESENT"
  );
  if (eligible.length === 0) {
    throw new Error(
      "Tidak ada peserta berstatus Hadir (PRESENT) yang dapat diterbitkan sertifikat."
    );
  }

  const year = new Date().getFullYear();
  const counterRef = doc(db, COLLECTIONS.counters, `cert_${year}`);
  const issued: CertificateDoc[] = [];
  const now = new Date().toISOString();

  // Cek sertifikat existing agar tidak menerbitkan ganda
  const existingSnap = await getDocs(
    query(
      collection(db, COLLECTIONS.certificates),
      where("eventId", "==", params.event.eventId),
      limit(500)
    )
  );
  const existingByReg = new Set(
    existingSnap.docs
      .filter((d) => d.data().status === "VALID")
      .map((d) => String(d.data().registrationId))
  );

  for (const reg of eligible) {
    if (existingByReg.has(reg.registrationId)) continue;

    const seq = await runTransaction(db, async (tx) => {
      const snap = await tx.get(counterRef);
      const current = snap.exists() ? Number(snap.data().seq ?? 0) : 0;
      const next = current + 1;
      tx.set(counterRef, { seq: next, updatedAt: now }, { merge: true });
      return next;
    });

    const code = formatCertificateNumber(year, seq);
    const certRef = doc(db, COLLECTIONS.certificates, code);
    const certDoc: CertificateDoc = {
      certificateId: code,
      certificateCode: code,
      eventId: params.event.eventId,
      eventTitle: params.event.title,
      eventDate: params.event.date,
      registrationId: reg.registrationId,
      recipientUserId: reg.userId ?? null,
      recipientName: reg.attendeeName,
      roleLabel: params.roleLabel.trim() || "Peserta",
      signerName: params.template.signerName,
      signerTitle: params.template.signerTitle,
      templateId: params.template.templateId,
      status: "VALID",
      issuedBy: params.actor.uid,
      issuedAt: now,
    };
    await setDoc(certRef, certDoc);
    issued.push(certDoc);

    if (reg.userId) {
      try {
        await addDoc(collection(db, COLLECTIONS.notifications), {
          recipientId: reg.userId,
          title: "Sertifikat Digital Terbit",
          message: `Sertifikat untuk kegiatan "${params.event.title}" (${code}) siap diunduh.`,
          type: "ORGANIZATION_ANNOUNCEMENT",
          readStatus: false,
          relatedPath: "/portal/kegiatan",
          createdAt: now,
        });
      } catch {
        // Optional notification
      }
    }
  }

  await writeAudit(actorActionSafe(params.actor), "CERTIFICATES_ISSUED_BATCH", params.event.eventId, {
    eventTitle: params.event.title,
    count: issued.length,
    roleLabel: params.roleLabel,
  });

  return issued;
}

function actorActionSafe(actor: Actor): Actor {
  return { uid: actor.uid, role: actor.role, name: actor.name };
}

export async function listAllCertificates(): Promise<CertificateDoc[]> {
  const db = getFirebaseDb();
  if (!db) return [];
  const snap = await getDocs(
    query(collection(db, COLLECTIONS.certificates), limit(300))
  );
  return snap.docs
    .map((d) => ({ ...(d.data() as CertificateDoc), certificateId: d.id }))
    .sort((a, b) => (b.issuedAt ?? "").localeCompare(a.issuedAt ?? ""));
}

export async function getUserCertificates(uid: string): Promise<CertificateDoc[]> {
  const db = getFirebaseDb();
  if (!db) return [];
  const snap = await getDocs(
    query(
      collection(db, COLLECTIONS.certificates),
      where("recipientUserId", "==", uid),
      limit(100)
    )
  );
  return snap.docs
    .map((d) => ({ ...(d.data() as CertificateDoc), certificateId: d.id }))
    .sort((a, b) => (b.issuedAt ?? "").localeCompare(a.issuedAt ?? ""));
}

export async function getCertificateByCode(
  code: string
): Promise<CertificateDoc | null> {
  const db = getFirebaseDb();
  if (!db) return null;
  const cleaned = decodeURIComponent(code).trim().toUpperCase();
  const snap = await getDoc(doc(db, COLLECTIONS.certificates, cleaned));
  if (!snap.exists()) return null;
  return { ...(snap.data() as CertificateDoc), certificateId: snap.id };
}

export async function revokeCertificate(
  code: string,
  reason: string,
  actor: Actor
): Promise<void> {
  const db = getFirebaseDb();
  if (!db) throw new Error("Firebase belum tersedia.");
  await updateDoc(doc(db, COLLECTIONS.certificates, code), {
    status: "REVOKED",
    revokedReason: reason.trim() || "Dibatalkan oleh administrator",
  });
  await writeAudit(actor, "CERTIFICATE_REVOKED", code, { reason });
}

export async function downloadCertificatePdf(cert: CertificateDoc): Promise<void> {
  const [{ jsPDF }, QRCode] = await Promise.all([
    import("jspdf"),
    import("qrcode"),
  ]);
  const verifyUrl =
    typeof window !== "undefined"
      ? `${window.location.origin}/verifikasi/sertifikat/${encodeURIComponent(cert.certificateCode)}`
      : `https://satupenatmg.vercel.app/verifikasi/sertifikat/${encodeURIComponent(cert.certificateCode)}`;

  const qrDataUrl = await QRCode.toDataURL(verifyUrl, {
    width: 240,
    margin: 1,
    color: { dark: "#082C62", light: "#FFFFFF" },
  });

  let logoDataUrl: string | null = null;
  try {
    const res = await fetch("/images/logo-satupena.jpg");
    if (res.ok) {
      const blob = await res.blob();
      logoDataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onloadend = () => resolve(String(reader.result));
        reader.onerror = () => reject(reader.error);
        reader.readAsDataURL(blob);
      });
    }
  } catch {
    logoDataUrl = null;
  }

  // Landscape A4
  const pdf = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });

  // Bingkai Blue Edition & aksen emas tipis
  pdf.setFillColor(245, 248, 252);
  pdf.rect(0, 0, 297, 210, "F");
  pdf.setDrawColor(7, 86, 168);
  pdf.setLineWidth(3);
  pdf.rect(10, 10, 277, 190);
  pdf.setDrawColor(185, 151, 85);
  pdf.setLineWidth(0.7);
  pdf.rect(14, 14, 269, 182);

  if (logoDataUrl) {
    pdf.setFillColor(255, 255, 255);
    pdf.roundedRect(136.5, 24, 24, 24, 3, 3, "F");
    pdf.addImage(logoDataUrl, "JPEG", 138, 25.5, 21, 21);
  }

  pdf.setTextColor(7, 86, 168);
  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(11);
  pdf.text("PERKUMPULAN PENULIS INDONESIA (SATUPENA) KAB. TEMANGGUNG", 148.5, 58, {
    align: "center",
  });

  pdf.setTextColor(8, 44, 98);
  pdf.setFontSize(30);
  pdf.text("SERTIFIKAT", 148.5, 76, { align: "center" });

  pdf.setTextColor(96, 117, 140);
  pdf.setFont("helvetica", "normal");
  pdf.setFontSize(11);
  pdf.text(`Nomor: ${cert.certificateCode}`, 148.5, 85, { align: "center" });

  pdf.setFontSize(12);
  pdf.text("Diberikan dengan penuh apresiasi kepada:", 148.5, 102, {
    align: "center",
  });

  pdf.setTextColor(20, 38, 59);
  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(26);
  pdf.text(cert.recipientName, 148.5, 116, { align: "center" });

  pdf.setDrawColor(185, 151, 85);
  pdf.setLineWidth(0.5);
  pdf.line(82, 121, 215, 121);

  pdf.setTextColor(62, 83, 105);
  pdf.setFont("helvetica", "normal");
  pdf.setFontSize(12.5);
  pdf.text(`Atas partisipasinya sebagai ${cert.roleLabel} dalam kegiatan:`, 148.5, 132, {
    align: "center",
  });

  pdf.setTextColor(7, 86, 168);
  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(16);
  pdf.text(cert.eventTitle, 148.5, 143, { align: "center", maxWidth: 220 });

  const issuedDateLabel = new Date(cert.issuedAt).toLocaleDateString("id-ID", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
  pdf.setTextColor(96, 117, 140);
  pdf.setFont("helvetica", "normal");
  pdf.setFontSize(10.5);
  pdf.text(`Temanggung, ${issuedDateLabel}`, 148.5, 156, { align: "center" });

  // Penandatangan kiri-tengah
  pdf.setTextColor(20, 38, 59);
  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(12);
  pdf.text(cert.signerName, 84, 180, { align: "center" });
  pdf.setDrawColor(7, 86, 168);
  pdf.line(54, 174, 114, 174);
  pdf.setFont("helvetica", "normal");
  pdf.setFontSize(10);
  pdf.setTextColor(96, 117, 140);
  pdf.text(cert.signerTitle, 84, 186, { align: "center" });

  // QR Verifikasi kanan
  pdf.setFillColor(255, 255, 255);
  pdf.roundedRect(220, 154, 30, 30, 2, 2, "F");
  pdf.addImage(qrDataUrl, "PNG", 221.5, 155.5, 27, 27);
  pdf.setFontSize(7.5);
  pdf.setTextColor(96, 117, 140);
  pdf.text("Pindai untuk verifikasi resmi", 235, 188.5, { align: "center" });

  pdf.save(`Sertifikat-${cert.certificateCode}.pdf`);
}

/* ============================================================================
   3. PUSAT PENGUMUMAN TERTARGET & BACA
   ============================================================================ */

export async function listAllAnnouncements(): Promise<AnnouncementDoc[]> {
  const db = getFirebaseDb();
  if (!db) return [];
  const snap = await getDocs(
    query(collection(db, COLLECTIONS.announcements), limit(150))
  );
  return snap.docs
    .map((d) => ({ ...(d.data() as AnnouncementDoc), announcementId: d.id }))
    .sort((a, b) => {
      if (Boolean(b.isPinned) !== Boolean(a.isPinned)) {
        return b.isPinned ? 1 : -1;
      }
      return (b.publishedAt ?? b.updatedAt ?? "").localeCompare(
        a.publishedAt ?? a.updatedAt ?? ""
      );
    });
}

export async function listPublishedAnnouncements(): Promise<AnnouncementDoc[]> {
  const db = getFirebaseDb();
  if (!db) return [];
  const snap = await getDocs(
    query(
      collection(db, COLLECTIONS.announcements),
      where("status", "==", "PUBLISHED"),
      limit(100)
    )
  );
  return snap.docs
    .map((d) => ({ ...(d.data() as AnnouncementDoc), announcementId: d.id }))
    .sort((a, b) => {
      if (Boolean(b.isPinned) !== Boolean(a.isPinned)) {
        return b.isPinned ? 1 : -1;
      }
      return (b.publishedAt ?? "").localeCompare(a.publishedAt ?? "");
    });
}

export async function getUserReadAnnouncementIds(uid: string): Promise<Set<string>> {
  const db = getFirebaseDb();
  if (!db) return new Set();
  try {
    const snap = await getDocs(
      query(
        collection(db, COLLECTIONS.announcementReads),
        where("uid", "==", uid),
        limit(200)
      )
    );
    return new Set(snap.docs.map((d) => String(d.data().announcementId)));
  } catch {
    return new Set();
  }
}

export async function markAnnouncementRead(
  announcementId: string,
  uid: string
): Promise<void> {
  const db = getFirebaseDb();
  if (!db) return;
  const readId = `${announcementId}_${uid}`;
  await setDoc(doc(db, COLLECTIONS.announcementReads, readId), {
    readId,
    announcementId,
    uid,
    readAt: new Date().toISOString(),
  });
}

export async function saveAndNotifyAnnouncement(
  input: {
    announcementId?: string;
    title: string;
    body: string;
    category: AnnouncementCategory;
    targetType: AnnouncementTarget;
    targetRef?: string;
    isPinned: boolean;
    status: AnnouncementDoc["status"];
    scheduledAt?: string | null;
    relatedPath?: string;
    sendPushNotifications: boolean;
  },
  actor: Actor
): Promise<{ announcement: AnnouncementDoc; notifiedCount: number }> {
  const db = getFirebaseDb();
  if (!db) throw new Error("Firebase belum tersedia.");
  const now = new Date().toISOString();
  const docRef = input.announcementId
    ? doc(db, COLLECTIONS.announcements, input.announcementId)
    : doc(collection(db, COLLECTIONS.announcements));

  let notifiedAt: string | null = null;
  let notifiedCount = 0;

  if (input.status === "PUBLISHED" && input.sendPushNotifications) {
    const uids = new Set<string>();
    if (input.targetType === "EVENT_PARTICIPANTS" && input.targetRef) {
      const regSnap = await getDocs(
        query(
          collection(db, COLLECTIONS.eventRegistrations),
          where("eventId", "==", input.targetRef),
          limit(500)
        )
      );
      regSnap.docs.forEach((d) => {
        const uid = d.data().userId as string | null | undefined;
        if (uid && d.data().status !== "CANCELLED") uids.add(uid);
      });
    } else if (input.targetType === "BOARD") {
      const userSnap = await getDocs(query(collection(db, COLLECTIONS.users), limit(500)));
      userSnap.docs.forEach((d) => {
        const role = d.data().role as UserRole;
        if (role !== "MEMBER" && role !== "APPLICANT") uids.add(d.id);
      });
    } else if (input.targetType === "ACTIVE_MEMBERS") {
      const memSnap = await getDocs(query(collection(db, COLLECTIONS.members), limit(500)));
      memSnap.docs.forEach((d) => {
        const data = d.data() as MemberDoc;
        const info = getMembershipValidityInfo(data);
        if (info.effectiveStatus === "ACTIVE" && data.uid) uids.add(data.uid);
      });
    } else {
      const memSnap = await getDocs(query(collection(db, COLLECTIONS.members), limit(500)));
      memSnap.docs.forEach((d) => {
        if (d.data().uid) uids.add(String(d.data().uid));
      });
    }

    const recipients = Array.from(uids);
    if (recipients.length > 0) {
      const batch = writeBatch(db);
      recipients.slice(0, 450).forEach((uid) => {
        batch.set(doc(collection(db, COLLECTIONS.notifications)), {
          recipientId: uid,
          title: input.title.trim(),
          message: input.body.trim().slice(0, 220),
          type: "ORGANIZATION_ANNOUNCEMENT",
          readStatus: false,
          relatedPath: input.relatedPath?.trim() || "/portal/notifikasi",
          createdAt: now,
        });
      });
      await batch.commit();
      notifiedAt = now;
      notifiedCount = recipients.length;
    }
  }

  const payload: AnnouncementDoc = {
    announcementId: docRef.id,
    title: input.title.trim(),
    body: input.body.trim(),
    category: input.category,
    targetType: input.targetType,
    targetRef: input.targetRef?.trim() || null,
    isPinned: input.isPinned,
    status: input.status,
    scheduledAt: input.scheduledAt || null,
    publishedAt: input.status === "PUBLISHED" ? now : null,
    relatedPath: input.relatedPath?.trim() || "/portal/notifikasi",
    notifiedAt,
    notifiedCount,
    createdBy: actor.uid,
    createdAt: now,
    updatedAt: now,
  };

  await setDoc(docRef, payload, { merge: true });
  await writeAudit(actor, "ANNOUNCEMENT_SAVED", docRef.id, {
    title: payload.title,
    status: payload.status,
    targetType: payload.targetType,
    notifiedCount,
  });

  return { announcement: payload, notifiedCount };
}

/* ============================================================================
   4. PERPANJANGAN KEANGGOTAAN 5 TAHUN (GRATIS)
   ============================================================================ */

export async function submitRenewalRequest(params: {
  member: MemberDoc;
  reason?: string;
}): Promise<MembershipRenewalRequestDoc> {
  const db = getFirebaseDb();
  if (!db) throw new Error("Firebase belum tersedia.");
  const now = new Date().toISOString();
  const refDoc = doc(collection(db, COLLECTIONS.membershipRenewals));
  const payload: MembershipRenewalRequestDoc = {
    renewalRequestId: refDoc.id,
    memberId: params.member.memberId,
    uid: params.member.uid,
    memberNumber: params.member.memberNumber,
    memberName: params.member.fullName,
    currentExpiresAt: params.member.expiresAt,
    requestedAt: now,
    reason: params.reason?.trim() || "Permintaan perpanjangan masa berlaku 5 tahun (gratis)",
    status: "PENDING",
  };
  await setDoc(refDoc, payload);
  await updateDoc(doc(db, COLLECTIONS.members, params.member.memberId), {
    membershipStatus: "PENDING_RENEWAL",
    updatedAt: now,
  });
  return payload;
}

export async function listRenewalRequests(): Promise<MembershipRenewalRequestDoc[]> {
  const db = getFirebaseDb();
  if (!db) return [];
  const snap = await getDocs(
    query(collection(db, COLLECTIONS.membershipRenewals), limit(200))
  );
  return snap.docs
    .map((d) => ({
      ...(d.data() as MembershipRenewalRequestDoc),
      renewalRequestId: d.id,
    }))
    .sort((a, b) => (b.requestedAt ?? "").localeCompare(a.requestedAt ?? ""));
}

export async function resolveRenewalRequest(params: {
  request: MembershipRenewalRequestDoc;
  decision: "APPROVED" | "REJECTED";
  notes?: string;
  actor: Actor;
}): Promise<void> {
  const db = getFirebaseDb();
  if (!db) throw new Error("Firebase belum tersedia.");
  const now = new Date().toISOString();

  await updateDoc(
    doc(db, COLLECTIONS.membershipRenewals, params.request.renewalRequestId),
    {
      status: params.decision,
      reviewedBy: params.actor.uid,
      reviewedAt: now,
      reviewNotes: params.notes?.trim() || null,
    }
  );

  const memberRef = doc(db, COLLECTIONS.members, params.request.memberId);
  const memberSnap = await getDoc(memberRef);
  if (memberSnap.exists()) {
    const m = memberSnap.data() as MemberDoc;
    if (params.decision === "APPROVED") {
      const baseDate =
        new Date(m.expiresAt).getTime() > Date.now() ? m.expiresAt : now;
      const newExpiresAt = addFiveYears(baseDate);
      const history = [
        ...(m.renewalHistory ?? []),
        {
          renewalId: params.request.renewalRequestId,
          renewedAt: now,
          previousExpiresAt: m.expiresAt,
          newExpiresAt,
          approvedBy: params.actor.uid,
          notes: params.notes?.trim() || "Perpanjangan 5 tahun disetujui",
        },
      ];
      await updateDoc(memberRef, {
        expiresAt: newExpiresAt,
        membershipStatus: "ACTIVE",
        renewalHistory: history,
        updatedAt: now,
      });
    } else {
      const validity = getMembershipValidityInfo({
        ...m,
        membershipStatus: "ACTIVE",
      });
      await updateDoc(memberRef, {
        membershipStatus: validity.effectiveStatus,
        updatedAt: now,
      });
    }
  }

  await writeAudit(
    params.actor,
    params.decision === "APPROVED" ? "RENEWAL_APPROVED" : "RENEWAL_REJECTED",
    params.request.memberNumber,
    { notes: params.notes ?? "" }
  );
}

/* ============================================================================
   5. KONTRIBUSI & AKTIVITAS ANGGOTA (TANPA PERINGKAT OTOMATIS)
   ============================================================================ */

export async function listAllContributions(): Promise<MemberContributionDoc[]> {
  const db = getFirebaseDb();
  if (!db) return [];
  const snap = await getDocs(
    query(collection(db, COLLECTIONS.memberContributions), limit(300))
  );
  return snap.docs
    .map((d) => ({
      ...(d.data() as MemberContributionDoc),
      contributionId: d.id,
    }))
    .sort((a, b) => (b.date ?? "").localeCompare(a.date ?? ""));
}

export async function getUserCombinedContributions(
  uid: string
): Promise<MemberContributionDoc[]> {
  const db = getFirebaseDb();
  if (!db) return [];
  const [manualSnap, worksSnap, regsSnap] = await Promise.all([
    getDocs(
      query(
        collection(db, COLLECTIONS.memberContributions),
        where("uid", "==", uid),
        limit(100)
      )
    ).catch(() => null),
    getDocs(
      query(
        collection(db, COLLECTIONS.works),
        where("authorId", "==", uid),
        where("status", "==", "PUBLISHED"),
        limit(50)
      )
    ).catch(() => null),
    getDocs(
      query(
        collection(db, COLLECTIONS.eventRegistrations),
        where("userId", "==", uid),
        where("attendance", "==", "PRESENT"),
        limit(50)
      )
    ).catch(() => null),
  ]);

  const items: MemberContributionDoc[] = [];
  manualSnap?.docs.forEach((d) =>
    items.push({ ...(d.data() as MemberContributionDoc), contributionId: d.id })
  );
  worksSnap?.docs.forEach((d) => {
    const w = d.data() as WorkDoc;
    items.push({
      contributionId: `work-${d.id}`,
      uid,
      memberName: w.authorName,
      type: "WORK_PUBLISHED",
      title: w.title,
      date: w.publishedAt ?? w.updatedAt,
      workId: d.id,
      verified: true,
      createdAt: w.publishedAt ?? w.updatedAt,
    });
  });
  regsSnap?.docs.forEach((d) => {
    const r = d.data() as EventRegistrationDoc;
    items.push({
      contributionId: `event-${d.id}`,
      uid,
      memberName: r.attendeeName,
      type: "EVENT_ATTENDED",
      title: r.eventTitle || `Kegiatan (${r.eventId})`,
      date: r.checkedInAt ?? r.createdAt,
      eventId: r.eventId,
      verified: true,
      createdAt: r.checkedInAt ?? r.createdAt,
    });
  });

  return items.sort((a, b) => (b.date ?? "").localeCompare(a.date ?? ""));
}

export async function saveContribution(
  input: {
    uid?: string | null;
    memberId?: string | null;
    memberName: string;
    type: ContributionType;
    title: string;
    date: string;
    verified: boolean;
    notes?: string;
  },
  actor: Actor
): Promise<MemberContributionDoc> {
  const db = getFirebaseDb();
  if (!db) throw new Error("Firebase belum tersedia.");
  const now = new Date().toISOString();
  const docRef = doc(collection(db, COLLECTIONS.memberContributions));
  const payload: MemberContributionDoc = {
    contributionId: docRef.id,
    uid: input.uid || null,
    memberId: input.memberId || null,
    memberName: input.memberName.trim(),
    type: input.type,
    title: input.title.trim(),
    date: input.date,
    verified: input.verified,
    verifiedBy: input.verified ? actor.uid : null,
    notes: input.notes?.trim() || undefined,
    createdAt: now,
  };
  await setDoc(docRef, stripUndefined(payload as unknown as Record<string, unknown>));
  await writeAudit(actor, "CONTRIBUTION_SAVED", docRef.id, {
    memberName: payload.memberName,
    type: payload.type,
    title: payload.title,
  });
  return payload;
}

export async function deleteContribution(id: string, actor: Actor): Promise<void> {
  const db = getFirebaseDb();
  if (!db) throw new Error("Firebase belum tersedia.");
  await deleteDoc(doc(db, COLLECTIONS.memberContributions, id));
  await writeAudit(actor, "CONTRIBUTION_DELETED", id);
}

/* ============================================================================
   6. ARSIP DIGITAL PUBLIK VS INTERNAL
   ============================================================================ */

export async function uploadArchiveFile(
  visibility: "PUBLIC" | "INTERNAL",
  file: File
): Promise<string> {
  if (!ALLOWED_ARCHIVE_TYPES.includes(file.type)) {
    throw new Error("Format arsip harus PDF, JPEG, PNG, atau WebP.");
  }
  if (file.size > MAX_ARCHIVE_BYTES) {
    throw new Error("Ukuran berkas maksimal 25 MB.");
  }
  const storage = getFirebaseStorage();
  if (!storage) throw new Error("Firebase Storage belum tersedia.");
  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 60);
  const folder = visibility === "INTERNAL" ? "archives/internal" : "archives/public";
  const storageRef = ref(storage, `${folder}/${Date.now()}-${safeName}`);
  await uploadBytes(storageRef, file, { contentType: file.type });
  return getDownloadURL(storageRef);
}

export async function listPublicArchives(): Promise<OrganizationArchiveDoc[]> {
  const db = getFirebaseDb();
  if (!db) return [];
  try {
    const snap = await getDocs(
      query(
        collection(db, COLLECTIONS.organizationArchives),
        where("visibility", "==", "PUBLIC"),
        limit(150)
      )
    );
    return snap.docs
      .map((d) => ({
        ...(d.data() as OrganizationArchiveDoc),
        archiveId: d.id,
      }))
      .filter((a) => !a.archived)
      .sort((a, b) => (b.year ?? 0) - (a.year ?? 0));
  } catch {
    return [];
  }
}

export async function listAllArchivesAdmin(): Promise<OrganizationArchiveDoc[]> {
  const db = getFirebaseDb();
  if (!db) return [];
  const snap = await getDocs(
    query(collection(db, COLLECTIONS.organizationArchives), limit(200))
  );
  return snap.docs
    .map((d) => ({
      ...(d.data() as OrganizationArchiveDoc),
      archiveId: d.id,
    }))
    .sort((a, b) => (b.updatedAt ?? "").localeCompare(a.updatedAt ?? ""));
}

export async function saveArchive(
  input: {
    archiveId?: string;
    title: string;
    category: ArchiveCategory;
    visibility: "PUBLIC" | "INTERNAL";
    distributionAllowed: boolean;
    year: number;
    description?: string;
    fileUrl?: string | null;
    fileName?: string | null;
    fileSize?: number | null;
    archived?: boolean;
  },
  actor: Actor
): Promise<OrganizationArchiveDoc> {
  const db = getFirebaseDb();
  if (!db) throw new Error("Firebase belum tersedia.");
  const now = new Date().toISOString();
  const docRef = input.archiveId
    ? doc(db, COLLECTIONS.organizationArchives, input.archiveId)
    : doc(collection(db, COLLECTIONS.organizationArchives));

  const payload: OrganizationArchiveDoc = {
    archiveId: docRef.id,
    title: input.title.trim(),
    category: input.category,
    visibility: input.visibility,
    distributionAllowed:
      input.visibility === "INTERNAL" ? false : input.distributionAllowed,
    year: Number(input.year) || new Date().getFullYear(),
    description: input.description?.trim() || undefined,
    fileUrl: input.fileUrl ?? null,
    fileName: input.fileName ?? null,
    fileSize: input.fileSize ?? null,
    archived: Boolean(input.archived),
    uploadedBy: actor.uid,
    createdAt: now,
    updatedAt: now,
  };
  await setDoc(docRef, stripUndefined(payload as unknown as Record<string, unknown>), { merge: true });
  await writeAudit(actor, "ARCHIVE_SAVED", docRef.id, {
    title: payload.title,
    visibility: payload.visibility,
    category: payload.category,
  });
  return payload;
}

export async function deleteArchive(id: string, actor: Actor): Promise<void> {
  const db = getFirebaseDb();
  if (!db) throw new Error("Firebase belum tersedia.");
  await deleteDoc(doc(db, COLLECTIONS.organizationArchives, id));
  await writeAudit(actor, "ARCHIVE_DELETED", id);
}

/* ============================================================================
   7. LAPORAN OPERASIONAL NYATA (100% DARI FIRESTORE)
   ============================================================================ */

export interface OperationalReportData {
  members: MemberDoc[];
  renewals: MembershipRenewalRequestDoc[];
  events: EventDoc[];
  registrations: EventRegistrationDoc[];
  certificates: CertificateDoc[];
  works: WorkDoc[];
  contributions: MemberContributionDoc[];
  auditLogs: AuditLogDoc[];
  usersCount: number;
  archivesPublic: number;
  archivesInternal: number;
  booksCount: number;
}

export async function fetchOperationalReportData(): Promise<OperationalReportData> {
  const db = getFirebaseDb();
  const empty: OperationalReportData = {
    members: [],
    renewals: [],
    events: [],
    registrations: [],
    certificates: [],
    works: [],
    contributions: [],
    auditLogs: [],
    usersCount: 0,
    archivesPublic: 0,
    archivesInternal: 0,
    booksCount: 0,
  };
  if (!db) return empty;

  const safeDocs = async (colName: string, max = 500) => {
    try {
      const s = await getDocs(query(collection(db, colName), limit(max)));
      return s.docs;
    } catch {
      return [];
    }
  };

  const [
    memDocs,
    renDocs,
    evDocs,
    regDocs,
    certDocs,
    workDocs,
    contribDocs,
    auditDocs,
    userDocs,
    arcDocs,
    bookDocs,
  ] = await Promise.all([
    safeDocs(COLLECTIONS.members),
    safeDocs(COLLECTIONS.membershipRenewals),
    safeDocs(COLLECTIONS.events),
    safeDocs(COLLECTIONS.eventRegistrations),
    safeDocs(COLLECTIONS.certificates),
    safeDocs(COLLECTIONS.works),
    safeDocs(COLLECTIONS.memberContributions),
    safeDocs(COLLECTIONS.auditLogs, 200),
    safeDocs(COLLECTIONS.users),
    safeDocs(COLLECTIONS.organizationArchives),
    safeDocs(COLLECTIONS.books),
  ]);

  const archives = arcDocs.map((d) => d.data() as OrganizationArchiveDoc);

  return {
    members: memDocs.map((d) => ({ ...(d.data() as MemberDoc), memberId: d.id })),
    renewals: renDocs.map((d) => ({
      ...(d.data() as MembershipRenewalRequestDoc),
      renewalRequestId: d.id,
    })),
    events: evDocs.map((d) => ({ ...(d.data() as EventDoc), eventId: d.id })),
    registrations: regDocs.map((d) => ({
      ...(d.data() as EventRegistrationDoc),
      registrationId: d.id,
    })),
    certificates: certDocs.map((d) => ({
      ...(d.data() as CertificateDoc),
      certificateId: d.id,
    })),
    works: workDocs.map((d) => ({ ...(d.data() as WorkDoc), workId: d.id })),
    contributions: contribDocs.map((d) => ({
      ...(d.data() as MemberContributionDoc),
      contributionId: d.id,
    })),
    auditLogs: auditDocs.map((d) => ({
      ...(d.data() as AuditLogDoc),
      logId: d.id,
    })),
    usersCount: userDocs.length,
    archivesPublic: archives.filter((a) => a.visibility === "PUBLIC").length,
    archivesInternal: archives.filter((a) => a.visibility === "INTERNAL").length,
    booksCount: bookDocs.length,
  };
}

export async function listUsersBasic(): Promise<UserDoc[]> {
  const db = getFirebaseDb();
  if (!db) return [];
  const snap = await getDocs(query(collection(db, COLLECTIONS.users), limit(300)));
  return snap.docs.map((d) => ({ ...(d.data() as UserDoc), uid: d.id }));
}
