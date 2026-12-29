import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  orderBy,
  query,
  setDoc,
  updateDoc,
  writeBatch,
} from "firebase/firestore";
import { getDownloadURL, ref, uploadBytes } from "firebase/storage";
import { getFirebaseDb, getFirebaseStorage } from "@/lib/firebase/client";
import { COLLECTIONS } from "@/lib/firebase/collections";
import type {
  AccountStatus,
  AuditLogDoc,
  BookAccessType,
  BookCategory,
  BookDoc,
  EventDoc,
  EventRegistrationDoc,
  EventRegistrationStatus,
  NewsCategory,
  NewsDoc,
  OrganizationStructureDoc,
  OrganizationTimelineDoc,
  SiteConfigDoc,
  UserDoc,
  UserRole,
} from "@/types/database";

export interface AdminActor {
  uid: string;
  role?: UserRole;
}

const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const MAX_PDF_BYTES = 25 * 1024 * 1024;
const ALLOWED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];

function slugify(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, "")
    .trim()
    .replace(/\s+/g, "-")
    .slice(0, 80);
}

async function logAdminAction(
  actor: AdminActor,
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
    // Best-effort audit log from client
  }
}

export async function uploadAdminImage(
  folder: "news" | "events" | "satupena_books" | "covers",
  file: File,
  scopeId?: string
): Promise<string> {
  if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
    throw new Error("Format gambar harus JPEG, PNG, atau WebP.");
  }
  if (file.size > MAX_IMAGE_BYTES) {
    throw new Error("Ukuran gambar maksimal 5 MB.");
  }
  const storage = getFirebaseStorage();
  if (!storage) throw new Error("Firebase Storage belum tersedia.");
  const ext =
    file.type === "image/png"
      ? "png"
      : file.type === "image/webp"
        ? "webp"
        : "jpg";
  const path = scopeId
    ? `${folder}/${scopeId}/${Date.now()}.${ext}`
    : `${folder}/${Date.now()}-${Math.random().toString(36).slice(2, 7)}.${ext}`;
  const storageRef = ref(storage, path);
  await uploadBytes(storageRef, file, { contentType: file.type });
  return getDownloadURL(storageRef);
}

export async function uploadBookPdf(bookId: string, file: File): Promise<string> {
  if (file.type !== "application/pdf") {
    throw new Error("Berkas buku harus berformat PDF.");
  }
  if (file.size > MAX_PDF_BYTES) {
    throw new Error("Ukuran berkas PDF maksimal 25 MB.");
  }
  const storage = getFirebaseStorage();
  if (!storage) throw new Error("Firebase Storage belum tersedia.");
  const storageRef = ref(storage, `satupena_books/${bookId}/${Date.now()}.pdf`);
  await uploadBytes(storageRef, file, { contentType: "application/pdf" });
  return getDownloadURL(storageRef);
}

/* ============================================================================
   1. NEWS CRUD
   ============================================================================ */

export async function listAllNews(): Promise<NewsDoc[]> {
  const db = getFirebaseDb();
  if (!db) return [];
  const snap = await getDocs(query(collection(db, COLLECTIONS.news), limit(100)));
  return snap.docs
    .map((d) => ({ ...(d.data() as NewsDoc), newsId: d.id }))
    .sort((a, b) => (b.updatedAt ?? "").localeCompare(a.updatedAt ?? ""));
}

export async function saveNews(
  input: {
    newsId?: string;
    title: string;
    category: NewsCategory;
    excerpt?: string;
    content: string;
    thumbnail?: string | null;
    authorName: string;
    status: "DRAFT" | "PUBLISHED" | "ARCHIVED";
  },
  actor: AdminActor
): Promise<NewsDoc> {
  const db = getFirebaseDb();
  if (!db) throw new Error("Firebase belum tersedia.");
  const now = new Date().toISOString();
  const docRef = input.newsId
    ? doc(db, COLLECTIONS.news, input.newsId)
    : doc(collection(db, COLLECTIONS.news));

  const payload: NewsDoc = {
    newsId: docRef.id,
    title: input.title.trim(),
    slug: slugify(input.title) || docRef.id,
    category: input.category,
    excerpt: input.excerpt?.trim() || input.content.trim().slice(0, 180),
    content: input.content.trim(),
    thumbnail: input.thumbnail ?? null,
    authorName: input.authorName.trim() || "Redaksi Satupena",
    status: input.status,
    publishedAt: input.status === "PUBLISHED" ? now : null,
    createdAt: now,
    updatedAt: now,
  };

  await setDoc(docRef, payload, { merge: true });
  await logAdminAction(
    actor,
    input.newsId ? "UPDATE_NEWS" : "CREATE_NEWS",
    docRef.id,
    { title: payload.title, status: payload.status }
  );
  return payload;
}

export async function deleteNews(newsId: string, actor: AdminActor) {
  const db = getFirebaseDb();
  if (!db) throw new Error("Firebase belum tersedia.");
  await deleteDoc(doc(db, COLLECTIONS.news, newsId));
  await logAdminAction(actor, "DELETE_NEWS", newsId);
}

/* ============================================================================
   2. EVENTS & REGISTRATIONS CRUD
   ============================================================================ */

export async function listAllEvents(): Promise<EventDoc[]> {
  const db = getFirebaseDb();
  if (!db) return [];
  const snap = await getDocs(
    query(collection(db, COLLECTIONS.events), limit(100))
  );
  return snap.docs
    .map((d) => ({ ...(d.data() as EventDoc), eventId: d.id }))
    .sort((a, b) => (b.date ?? "").localeCompare(a.date ?? ""));
}

export async function saveEvent(
  input: {
    eventId?: string;
    title: string;
    description: string;
    poster?: string | null;
    date: string;
    timeLabel?: string;
    location: string;
    organizer: string;
    quota?: number | null;
    registrationStatus: EventRegistrationStatus;
    registrationInfo?: string;
    registeredCount?: number;
  },
  actor: AdminActor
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
    poster: input.poster ?? null,
    date: input.date,
    timeLabel: input.timeLabel?.trim() || undefined,
    location: input.location.trim(),
    organizer: input.organizer.trim() || "Satupena Temanggung",
    quota: input.quota ?? null,
    registeredCount: input.registeredCount ?? 0,
    registrationStatus: input.registrationStatus,
    registrationInfo: input.registrationInfo?.trim() || undefined,
    createdAt: now,
    updatedAt: now,
  };

  await setDoc(docRef, payload, { merge: true });
  await logAdminAction(
    actor,
    input.eventId ? "UPDATE_EVENT" : "CREATE_EVENT",
    docRef.id,
    { title: payload.title, status: payload.registrationStatus }
  );
  return payload;
}

export async function deleteEvent(eventId: string, actor: AdminActor) {
  const db = getFirebaseDb();
  if (!db) throw new Error("Firebase belum tersedia.");
  await deleteDoc(doc(db, COLLECTIONS.events, eventId));
  await logAdminAction(actor, "DELETE_EVENT", eventId);
}

export async function listEventRegistrations(
  eventId: string
): Promise<EventRegistrationDoc[]> {
  const db = getFirebaseDb();
  if (!db) return [];
  const snap = await getDocs(
    query(collection(db, COLLECTIONS.eventRegistrations), limit(200))
  );
  return snap.docs
    .map((d) => ({
      ...(d.data() as EventRegistrationDoc),
      registrationId: d.id,
    }))
    .filter((r) => r.eventId === eventId)
    .sort((a, b) => (b.createdAt ?? "").localeCompare(a.createdAt ?? ""));
}

export async function updateRegistrationAttendance(
  registrationId: string,
  attendance: EventRegistrationDoc["attendance"],
  actor: AdminActor
) {
  const db = getFirebaseDb();
  if (!db) throw new Error("Firebase belum tersedia.");
  await updateDoc(doc(db, COLLECTIONS.eventRegistrations, registrationId), {
    attendance,
  });
  await logAdminAction(actor, "UPDATE_ATTENDANCE", registrationId, {
    attendance,
  });
}

/* ============================================================================
   3. BOOKS CRUD (satupena_books)
   ============================================================================ */

export async function listAllSatupenaBooks(): Promise<BookDoc[]> {
  const db = getFirebaseDb();
  if (!db) return [];
  const snap = await getDocs(query(collection(db, COLLECTIONS.books), limit(100)));
  return snap.docs
    .map((d) => ({ ...(d.data() as BookDoc), bookId: d.id }))
    .sort((a, b) => (b.updatedAt ?? "").localeCompare(a.updatedAt ?? ""));
}

export async function saveBook(
  input: {
    bookId?: string;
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
  },
  actor: AdminActor
): Promise<BookDoc> {
  const db = getFirebaseDb();
  if (!db) throw new Error("Firebase belum tersedia.");
  const now = new Date().toISOString();
  const docRef = input.bookId
    ? doc(db, COLLECTIONS.books, input.bookId)
    : doc(collection(db, COLLECTIONS.books));

  const payload: BookDoc = {
    bookId: docRef.id,
    title: input.title.trim(),
    category: input.category,
    authors: input.authors.map((a) => a.trim()).filter(Boolean),
    publisher: input.publisher?.trim() || undefined,
    publicationYear: input.publicationYear || new Date().getFullYear(),
    isbn: input.isbn?.trim() || null,
    description: input.description?.trim() || undefined,
    cover: input.cover ?? null,
    fileUrl: input.fileUrl ?? null,
    accessType: input.accessType,
    distributionAllowed: input.distributionAllowed,
    createdAt: now,
    updatedAt: now,
  };

  await setDoc(docRef, payload, { merge: true });
  await logAdminAction(
    actor,
    input.bookId ? "UPDATE_BOOK" : "CREATE_BOOK",
    docRef.id,
    { title: payload.title }
  );
  return payload;
}

export async function deleteBook(bookId: string, actor: AdminActor) {
  const db = getFirebaseDb();
  if (!db) throw new Error("Firebase belum tersedia.");
  await deleteDoc(doc(db, COLLECTIONS.books, bookId));
  await logAdminAction(actor, "DELETE_BOOK", bookId);
}

/* ============================================================================
   4. ORGANIZATION STRUCTURE & TIMELINE
   ============================================================================ */

export async function listAllStructure(): Promise<OrganizationStructureDoc[]> {
  const db = getFirebaseDb();
  if (!db) return [];
  const snap = await getDocs(
    query(collection(db, COLLECTIONS.organizationStructure), limit(100))
  );
  return snap.docs
    .map((d) => ({
      ...(d.data() as OrganizationStructureDoc),
      structureId: d.id,
    }))
    .sort((a, b) => (a.order ?? 99) - (b.order ?? 99));
}

export async function saveStructureMember(
  input: {
    structureId?: string;
    name: string;
    position: string;
    division: string;
    period: string;
    order?: number;
    profilePhoto?: string | null;
  },
  actor: AdminActor
): Promise<OrganizationStructureDoc> {
  const db = getFirebaseDb();
  if (!db) throw new Error("Firebase belum tersedia.");
  const now = new Date().toISOString();
  const docRef = input.structureId
    ? doc(db, COLLECTIONS.organizationStructure, input.structureId)
    : doc(collection(db, COLLECTIONS.organizationStructure));

  const payload: OrganizationStructureDoc = {
    structureId: docRef.id,
    name: input.name.trim(),
    position: input.position.trim(),
    division: input.division.trim(),
    period: input.period.trim(),
    order: input.order ?? 99,
    profilePhoto: input.profilePhoto ?? null,
    updatedAt: now,
  };

  await setDoc(docRef, payload, { merge: true });
  await logAdminAction(
    actor,
    input.structureId ? "UPDATE_STRUCTURE" : "CREATE_STRUCTURE",
    docRef.id,
    { name: payload.name, position: payload.position }
  );
  return payload;
}

export async function deleteStructureMember(
  structureId: string,
  actor: AdminActor
) {
  const db = getFirebaseDb();
  if (!db) throw new Error("Firebase belum tersedia.");
  await deleteDoc(doc(db, COLLECTIONS.organizationStructure, structureId));
  await logAdminAction(actor, "DELETE_STRUCTURE", structureId);
}

export async function listAllTimeline(): Promise<OrganizationTimelineDoc[]> {
  const db = getFirebaseDb();
  if (!db) return [];
  const snap = await getDocs(
    query(collection(db, COLLECTIONS.organizationTimeline), limit(100))
  );
  return snap.docs
    .map((d) => ({
      ...(d.data() as OrganizationTimelineDoc),
      timelineId: d.id,
    }))
    .sort((a, b) => a.year - b.year);
}

export async function saveTimelineItem(
  input: {
    timelineId?: string;
    year: number;
    title: string;
    description: string;
    photoUrl?: string | null;
    archiveUrl?: string | null;
  },
  actor: AdminActor
): Promise<OrganizationTimelineDoc> {
  const db = getFirebaseDb();
  if (!db) throw new Error("Firebase belum tersedia.");
  const now = new Date().toISOString();
  const docRef = input.timelineId
    ? doc(db, COLLECTIONS.organizationTimeline, input.timelineId)
    : doc(collection(db, COLLECTIONS.organizationTimeline));

  const payload: OrganizationTimelineDoc = {
    timelineId: docRef.id,
    year: input.year,
    title: input.title.trim(),
    description: input.description.trim(),
    photoUrl: input.photoUrl ?? null,
    archiveUrl: input.archiveUrl?.trim() || null,
    createdAt: now,
  };

  await setDoc(docRef, payload, { merge: true });
  await logAdminAction(
    actor,
    input.timelineId ? "UPDATE_TIMELINE" : "CREATE_TIMELINE",
    docRef.id,
    { year: payload.year, title: payload.title }
  );
  return payload;
}

export async function deleteTimelineItem(
  timelineId: string,
  actor: AdminActor
) {
  const db = getFirebaseDb();
  if (!db) throw new Error("Firebase belum tersedia.");
  await deleteDoc(doc(db, COLLECTIONS.organizationTimeline, timelineId));
  await logAdminAction(actor, "DELETE_TIMELINE", timelineId);
}

/* ============================================================================
   5. BROADCAST NOTIFICATIONS
   ============================================================================ */

export async function broadcastAnnouncement(
  params: {
    title: string;
    message: string;
    target: "ALL_MEMBERS" | "ALL_USERS" | "SINGLE_UID";
    recipientUid?: string;
    relatedPath?: string;
  },
  actor: AdminActor
): Promise<number> {
  const db = getFirebaseDb();
  if (!db) throw new Error("Firebase belum tersedia.");
  const now = new Date().toISOString();

  let recipients: string[] = [];
  if (params.target === "SINGLE_UID") {
    if (!params.recipientUid?.trim()) {
      throw new Error("Masukkan UID penerima.");
    }
    recipients = [params.recipientUid.trim()];
  } else if (params.target === "ALL_MEMBERS") {
    const snap = await getDocs(
      query(collection(db, COLLECTIONS.members), limit(400))
    );
    recipients = Array.from(
      new Set(
        snap.docs
          .map((d) => String(d.data()?.uid ?? ""))
          .filter(Boolean)
      )
    );
  } else {
    const snap = await getDocs(
      query(collection(db, COLLECTIONS.users), limit(400))
    );
    recipients = snap.docs.map((d) => d.id);
  }

  if (recipients.length === 0) {
    throw new Error("Tidak ada penerima yang ditemukan untuk target ini.");
  }

  const batch = writeBatch(db);
  for (const recipientId of recipients) {
    const nRef = doc(collection(db, COLLECTIONS.notifications));
    batch.set(nRef, {
      recipientId,
      title: params.title.trim(),
      message: params.message.trim(),
      type: "ORGANIZATION_ANNOUNCEMENT",
      readStatus: false,
      relatedPath: params.relatedPath?.trim() || null,
      createdAt: now,
    });
  }
  await batch.commit();

  await logAdminAction(actor, "BROADCAST_NOTIFICATION", params.target, {
    title: params.title,
    recipientCount: recipients.length,
  });

  return recipients.length;
}

/* ============================================================================
   6. SITE CONFIG, USERS (RBAC) & AUDIT LOGS
   ============================================================================ */

export async function saveSiteConfig(
  config: Omit<SiteConfigDoc, "updatedAt">,
  actor: AdminActor
) {
  const db = getFirebaseDb();
  if (!db) throw new Error("Firebase belum tersedia.");
  const now = new Date().toISOString();
  await setDoc(
    doc(db, COLLECTIONS.siteConfig, "general"),
    { ...config, updatedAt: now },
    { merge: true }
  );
  await logAdminAction(actor, "UPDATE_SITE_CONFIG", "general", {
    organizationName: config.organizationName,
  });
}

export async function listAllUsers(): Promise<UserDoc[]> {
  const db = getFirebaseDb();
  if (!db) return [];
  const snap = await getDocs(
    query(collection(db, COLLECTIONS.users), limit(200))
  );
  return snap.docs
    .map((d) => ({ ...(d.data() as UserDoc), uid: d.id }))
    .sort((a, b) => (a.email ?? "").localeCompare(b.email ?? ""));
}

export async function updateUserRole(
  uid: string,
  role: UserRole,
  accountStatus: AccountStatus,
  actor: AdminActor
) {
  const db = getFirebaseDb();
  if (!db) throw new Error("Firebase belum tersedia.");
  await updateDoc(doc(db, COLLECTIONS.users, uid), {
    role,
    accountStatus,
    updatedAt: new Date().toISOString(),
  });
  await logAdminAction(actor, "UPDATE_USER_ROLE", uid, { role, accountStatus });
}

export async function listAuditLogs(maxItems = 100): Promise<AuditLogDoc[]> {
  const db = getFirebaseDb();
  if (!db) return [];
  const snap = await getDocs(
    query(
      collection(db, COLLECTIONS.auditLogs),
      orderBy("timestamp", "desc"),
      limit(maxItems)
    )
  ).catch(() => getDocs(query(collection(db, COLLECTIONS.auditLogs), limit(maxItems))));
  return snap.docs
    .map((d) => ({ ...(d.data() as AuditLogDoc), logId: d.id }))
    .sort((a, b) => (b.timestamp ?? "").localeCompare(a.timestamp ?? ""));
}
