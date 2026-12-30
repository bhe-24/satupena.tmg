import {
  addDoc,
  collection,
  doc,
  getCountFromServer,
  getDoc,
  getDocs,
  increment,
  limit,
  orderBy,
  query,
  updateDoc,
  where,
  type DocumentData,
  type Query,
} from "firebase/firestore";
import { getFirebaseDb } from "@/lib/firebase/client";
import { COLLECTIONS } from "@/lib/firebase/collections";
import type {
  BookDoc,
  EventDoc,
  EventRegistrationDoc,
  NewsDoc,
  NotificationDoc,
  OrganizationStructureDoc,
  OrganizationTimelineDoc,
  PublicMemberProfile,
  SiteConfigDoc,
  WorkDoc,
} from "@/types/database";

export interface HomeStats {
  members: number;
  publishedWorks: number;
  events: number;
  books: number;
}

export interface DocumentationItem {
  id: string;
  title: string;
  photoUrl: string;
  dateLabel: string;
  href: string;
}

export interface HomeOverviewData {
  stats: HomeStats;
  recentWorks: WorkDoc[];
  featuredMembers: PublicMemberProfile[];
  upcomingEvents: EventDoc[];
  recentNews: NewsDoc[];
  documentationItems: DocumentationItem[];
  error: string | null;
}

async function safeCount(q: Query<DocumentData>): Promise<number> {
  try {
    const snap = await getCountFromServer(q);
    return snap.data().count;
  } catch {
    return 0;
  }
}

function normalizeBook(id: string, data: Record<string, unknown>): BookDoc {
  const rawAuthors = data.authors ?? data.author ?? data.penulis;
  const authors = Array.isArray(rawAuthors)
    ? rawAuthors.map((a) => String(a)).filter(Boolean)
    : typeof rawAuthors === "string" && rawAuthors.trim()
      ? [rawAuthors.trim()]
      : [];
  const validCategories: readonly BookDoc["category"][] = [
    "ANTOLOGI_PUISI",
    "ANTOLOGI_CERPEN",
    "CERITA_RAKYAT",
    "NONFIKSI",
    "DOKUMENTASI",
    "LAINNYA",
  ];
  const rawCat = String(data.category ?? "LAINNYA");
  const category: BookDoc["category"] = validCategories.includes(
    rawCat as BookDoc["category"]
  )
    ? (rawCat as BookDoc["category"])
    : "LAINNYA";
  const rawYear = Number(data.publicationYear ?? data.year ?? 0);

  return {
    bookId: id,
    title: String(data.title ?? data.judul ?? "Tanpa Judul"),
    category,
    authors,
    publisher: typeof data.publisher === "string" ? data.publisher : undefined,
    publicationYear: Number.isFinite(rawYear) && rawYear > 0 ? rawYear : 0,
    isbn: typeof data.isbn === "string" ? data.isbn : null,
    description:
      typeof data.description === "string"
        ? data.description
        : typeof data.deskripsi === "string"
          ? data.deskripsi
          : undefined,
    cover: typeof data.cover === "string" ? data.cover : null,
    fileUrl: typeof data.fileUrl === "string" ? data.fileUrl : null,
    accessType: (data.accessType as BookDoc["accessType"]) ?? "CATALOG_ONLY",
    distributionAllowed: Boolean(data.distributionAllowed),
    createdAt: typeof data.createdAt === "string" ? data.createdAt : "",
    updatedAt: typeof data.updatedAt === "string" ? data.updatedAt : "",
  };
}

function normalizePublicMember(
  id: string,
  data: Record<string, unknown>
): PublicMemberProfile {
  return {
    memberId: id,
    memberNumber: String(data.memberNumber ?? ""),
    fullName: String(data.fullName ?? ""),
    penName: (data.penName as string | null) ?? null,
    profilePhoto: (data.profilePhoto as string | null) ?? null,
    publicBiography: (data.publicBiography as string | null) ?? null,
    writingFields: Array.isArray(data.writingFields)
      ? (data.writingFields as string[])
      : [],
    publishedBooks: Array.isArray(data.publishedBooks)
      ? (data.publishedBooks as string[])
      : [],
    joinedAt: String(data.joinedAt ?? ""),
    expiresAt: String(data.expiresAt ?? ""),
    membershipStatus:
      (data.membershipStatus as PublicMemberProfile["membershipStatus"]) ??
      "ACTIVE",
    administrativeStatus:
      (data.administrativeStatus as PublicMemberProfile["administrativeStatus"]) ??
      "ACTIVE",
    socialLinks: data.showSocialLinksPublicly
      ? (data.socialLinks as PublicMemberProfile["socialLinks"])
      : undefined,
  };
}

export async function getSiteConfig(): Promise<SiteConfigDoc | null> {
  const db = getFirebaseDb();
  if (!db) return null;
  try {
    const snap = await getDoc(doc(db, COLLECTIONS.siteConfig, "general"));
    if (!snap.exists()) return null;
    return snap.data() as SiteConfigDoc;
  } catch {
    return null;
  }
}

export async function getHomeOverview(): Promise<HomeOverviewData> {
  const emptyStats: HomeStats = {
    members: 0,
    publishedWorks: 0,
    events: 0,
    books: 0,
  };

  const db = getFirebaseDb();
  if (!db) {
    return {
      stats: emptyStats,
      recentWorks: [],
      featuredMembers: [],
      upcomingEvents: [],
      recentNews: [],
      documentationItems: [],
      error: "Konfigurasi Firebase belum tersedia.",
    };
  }

  try {
    const [
      members,
      publishedWorks,
      events,
      books,
      worksSnap,
      membersSnap,
      eventsSnap,
      newsSnap,
      timelineSnap,
    ] = await Promise.all([
      safeCount(
        query(
          collection(db, COLLECTIONS.members),
          where("privacyConsent.directoryVisible", "==", true)
        )
      ),
      safeCount(
        query(
          collection(db, COLLECTIONS.works),
          where("status", "==", "PUBLISHED")
        )
      ),
      safeCount(collection(db, COLLECTIONS.events)),
      safeCount(collection(db, COLLECTIONS.books)),
      getDocs(
        query(
          collection(db, COLLECTIONS.works),
          where("status", "==", "PUBLISHED"),
          limit(24)
        )
      ).catch(() => null),
      getDocs(
        query(
          collection(db, COLLECTIONS.members),
          where("privacyConsent.directoryVisible", "==", true),
          limit(4)
        )
      ).catch(() => null),
      getDocs(
        query(collection(db, COLLECTIONS.events), orderBy("date", "asc"), limit(4))
      ).catch(() => null),
      getDocs(
        query(
          collection(db, COLLECTIONS.news),
          where("status", "==", "PUBLISHED"),
          limit(24)
        )
      ).catch(() => null),
      getDocs(
        query(
          collection(db, COLLECTIONS.organizationTimeline),
          orderBy("year", "desc"),
          limit(6)
        )
      ).catch(() => null),
    ]);

    const upcomingEvents = eventsSnap
      ? eventsSnap.docs.map((d) => ({
          ...(d.data() as EventDoc),
          eventId: d.id,
        }))
      : [];

    const documentationItems: DocumentationItem[] = [];
    for (const ev of upcomingEvents) {
      if (ev.poster && documentationItems.length < 4) {
        documentationItems.push({
          id: `event-${ev.eventId}`,
          title: ev.title,
          photoUrl: ev.poster,
          dateLabel: ev.date,
          href: `/kegiatan/${ev.eventId}`,
        });
      }
    }
    if (timelineSnap) {
      for (const docSnap of timelineSnap.docs) {
        const data = docSnap.data() as OrganizationTimelineDoc;
        if (data.photoUrl && documentationItems.length < 6) {
          documentationItems.push({
            id: `timeline-${docSnap.id}`,
            title: data.title,
            photoUrl: data.photoUrl,
            dateLabel: String(data.year),
            href: "/tentang#linimasa",
          });
        }
      }
    }

    return {
      stats: { members, publishedWorks, events, books },
      recentWorks: worksSnap
        ? worksSnap.docs
            .map((d) => ({
              ...(d.data() as WorkDoc),
              workId: d.id,
            }))
            .sort((a, b) =>
              (b.publishedAt ?? b.createdAt ?? "").localeCompare(
                a.publishedAt ?? a.createdAt ?? ""
              )
            )
            .slice(0, 3)
        : [],
      featuredMembers: membersSnap
        ? membersSnap.docs.map((d) =>
            normalizePublicMember(d.id, d.data() as Record<string, unknown>)
          )
        : [],
      upcomingEvents: upcomingEvents.slice(0, 3),
      recentNews: newsSnap
        ? newsSnap.docs
            .map((d) => ({
              ...(d.data() as NewsDoc),
              newsId: d.id,
            }))
            .sort((a, b) =>
              (b.publishedAt ?? b.createdAt ?? "").localeCompare(
                a.publishedAt ?? a.createdAt ?? ""
              )
            )
            .slice(0, 3)
        : [],
      documentationItems,
      error: null,
    };
  } catch {
    return {
      stats: emptyStats,
      recentWorks: [],
      featuredMembers: [],
      upcomingEvents: [],
      recentNews: [],
      documentationItems: [],
      error: "Sebagian data belum dapat dimuat dari Firestore.",
    };
  }
}

export async function getPublishedWorks(maxItems = 48): Promise<WorkDoc[]> {
  const db = getFirebaseDb();
  if (!db) return [];
  try {
    const q = query(
      collection(db, COLLECTIONS.works),
      where("status", "==", "PUBLISHED"),
      limit(Math.max(maxItems, 100))
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ ...(d.data() as WorkDoc), workId: d.id }))
      .sort((a, b) =>
        (b.publishedAt ?? b.createdAt ?? "").localeCompare(
          a.publishedAt ?? a.createdAt ?? ""
        )
      )
      .slice(0, maxItems);
  } catch {
    return [];
  }
}

export async function getPublishedWorkById(
  workId: string
): Promise<WorkDoc | null> {
  const db = getFirebaseDb();
  if (!db) return null;
  try {
    const snap = await getDoc(doc(db, COLLECTIONS.works, workId));
    if (!snap.exists()) return null;
    const work = { ...(snap.data() as WorkDoc), workId: snap.id };
    if (work.status !== "PUBLISHED") return null;
    return work;
  } catch {
    return null;
  }
}

export async function getPublishedWorksByAuthor(
  authorId: string,
  maxItems = 20
): Promise<WorkDoc[]> {
  const db = getFirebaseDb();
  if (!db) return [];
  try {
    const q = query(
      collection(db, COLLECTIONS.works),
      where("authorId", "==", authorId),
      where("status", "==", "PUBLISHED"),
      limit(maxItems)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ ...(d.data() as WorkDoc), workId: d.id }))
      .sort((a, b) => (b.publishedAt ?? "").localeCompare(a.publishedAt ?? ""));
  } catch {
    return [];
  }
}

export async function incrementWorkReadCount(workId: string): Promise<void> {
  const db = getFirebaseDb();
  if (!db) return;
  try {
    await updateDoc(doc(db, COLLECTIONS.works, workId), {
      readCount: increment(1),
    });
  } catch {
    // Best-effort counter
  }
}

export async function getPublicMembers(
  maxItems = 100
): Promise<PublicMemberProfile[]> {
  const db = getFirebaseDb();
  if (!db) return [];
  try {
    const q = query(
      collection(db, COLLECTIONS.members),
      where("privacyConsent.directoryVisible", "==", true),
      limit(maxItems)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) =>
      normalizePublicMember(d.id, d.data() as Record<string, unknown>)
    );
  } catch {
    return [];
  }
}

export async function getPublicMemberById(
  memberIdOrNumber: string
): Promise<(PublicMemberProfile & { uid?: string }) | null> {
  const db = getFirebaseDb();
  if (!db) return null;
  try {
    const directSnap = await getDoc(
      doc(db, COLLECTIONS.members, memberIdOrNumber)
    );
    if (directSnap.exists()) {
      const data = directSnap.data() as Record<string, unknown>;
      return {
        ...normalizePublicMember(directSnap.id, data),
        uid: typeof data.uid === "string" ? data.uid : undefined,
      };
    }

    const q = query(
      collection(db, COLLECTIONS.members),
      where("memberNumber", "==", memberIdOrNumber),
      limit(1)
    );
    const snap = await getDocs(q);
    if (snap.empty) return null;
    const found = snap.docs[0];
    const data = found.data() as Record<string, unknown>;
    return {
      ...normalizePublicMember(found.id, data),
      uid: typeof data.uid === "string" ? data.uid : undefined,
    };
  } catch {
    return null;
  }
}

export async function getEvents(maxItems = 48): Promise<EventDoc[]> {
  const db = getFirebaseDb();
  if (!db) return [];
  try {
    const q = query(
      collection(db, COLLECTIONS.events),
      orderBy("date", "asc"),
      limit(maxItems)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ ...(d.data() as EventDoc), eventId: d.id }));
  } catch {
    return [];
  }
}

export async function getEventById(eventId: string): Promise<EventDoc | null> {
  const db = getFirebaseDb();
  if (!db) return null;
  try {
    const snap = await getDoc(doc(db, COLLECTIONS.events, eventId));
    if (!snap.exists()) return null;
    return { ...(snap.data() as EventDoc), eventId: snap.id };
  } catch {
    return null;
  }
}

export async function registerForEvent(params: {
  event: EventDoc;
  userId: string;
  attendeeName: string;
  attendeeEmail: string;
  attendeePhone?: string;
}): Promise<EventRegistrationDoc> {
  const db = getFirebaseDb();
  if (!db) throw new Error("Konfigurasi Firebase belum tersedia.");

  // Cegah duplikasi
  const existing = await getDocs(
    query(
      collection(db, COLLECTIONS.eventRegistrations),
      where("eventId", "==", params.event.eventId),
      where("userId", "==", params.userId),
      limit(1)
    )
  );
  if (!existing.empty) {
    throw new Error("Anda sudah terdaftar pada kegiatan ini.");
  }

  const now = new Date().toISOString();
  const payload: Omit<EventRegistrationDoc, "registrationId"> = {
    eventId: params.event.eventId,
    userId: params.userId,
    attendeeName: params.attendeeName,
    attendeeEmail: params.attendeeEmail,
    attendeePhone: params.attendeePhone || undefined,
    status: "REGISTERED",
    attendance: "UNKNOWN",
    createdAt: now,
  };

  const docRef = await addDoc(
    collection(db, COLLECTIONS.eventRegistrations),
    payload
  );

  try {
    await updateDoc(doc(db, COLLECTIONS.events, params.event.eventId), {
      registeredCount: increment(1),
      updatedAt: now,
    });
  } catch {
    // Best-effort counter update
  }

  try {
    await addDoc(collection(db, COLLECTIONS.notifications), {
      recipientId: params.userId,
      title: "Pendaftaran Kegiatan Berhasil",
      message: `Anda telah terdaftar pada agenda "${params.event.title}".`,
      type: "EVENT_REGISTRATION_CONFIRMED",
      readStatus: false,
      relatedPath: `/kegiatan/${params.event.eventId}`,
      createdAt: now,
    });
  } catch {
    // Notifikasi opsional bila aturan server-only
  }

  return { ...payload, registrationId: docRef.id };
}

export async function getUserEventRegistrations(
  userId: string
): Promise<EventRegistrationDoc[]> {
  const db = getFirebaseDb();
  if (!db) return [];
  try {
    const snap = await getDocs(
      query(
        collection(db, COLLECTIONS.eventRegistrations),
        where("userId", "==", userId),
        limit(50)
      )
    );
    return snap.docs
      .map((d) => ({
        ...(d.data() as EventRegistrationDoc),
        registrationId: d.id,
      }))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  } catch {
    return [];
  }
}

export async function getBooks(maxItems = 48): Promise<BookDoc[]> {
  const db = getFirebaseDb();
  if (!db) return [];
  try {
    const q = query(collection(db, COLLECTIONS.books), limit(maxItems));
    const snap = await getDocs(q);
    return snap.docs.map((d) =>
      normalizeBook(d.id, d.data() as Record<string, unknown>)
    );
  } catch {
    return [];
  }
}

export async function getBookById(bookId: string): Promise<BookDoc | null> {
  const db = getFirebaseDb();
  if (!db) return null;
  try {
    const snap = await getDoc(doc(db, COLLECTIONS.books, bookId));
    if (!snap.exists()) return null;
    return normalizeBook(snap.id, snap.data() as Record<string, unknown>);
  } catch {
    return null;
  }
}

export async function getPublishedNews(maxItems = 48): Promise<NewsDoc[]> {
  const db = getFirebaseDb();
  if (!db) return [];
  try {
    const q = query(
      collection(db, COLLECTIONS.news),
      where("status", "==", "PUBLISHED"),
      limit(Math.max(maxItems, 100))
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ ...(d.data() as NewsDoc), newsId: d.id }))
      .sort((a, b) =>
        (b.publishedAt ?? b.createdAt ?? "").localeCompare(
          a.publishedAt ?? a.createdAt ?? ""
        )
      )
      .slice(0, maxItems);
  } catch {
    return [];
  }
}

export async function getPublishedNewsById(
  newsId: string
): Promise<NewsDoc | null> {
  const db = getFirebaseDb();
  if (!db) return null;
  try {
    const snap = await getDoc(doc(db, COLLECTIONS.news, newsId));
    if (!snap.exists()) return null;
    const item = { ...(snap.data() as NewsDoc), newsId: snap.id };
    if (item.status !== "PUBLISHED") return null;
    return item;
  } catch {
    return null;
  }
}

export async function getOrganizationOverview(): Promise<{
  config: SiteConfigDoc | null;
  structure: OrganizationStructureDoc[];
  timeline: OrganizationTimelineDoc[];
}> {
  const db = getFirebaseDb();
  if (!db) return { config: null, structure: [], timeline: [] };
  try {
    const [config, structureSnap, timelineSnap] = await Promise.all([
      getSiteConfig(),
      getDocs(
        query(collection(db, COLLECTIONS.organizationStructure), limit(50))
      ).catch(() => null),
      getDocs(
        query(
          collection(db, COLLECTIONS.organizationTimeline),
          orderBy("year", "asc"),
          limit(50)
        )
      ).catch(() => null),
    ]);
    return {
      config,
      structure: structureSnap
        ? structureSnap.docs.map((d) => ({
            ...(d.data() as OrganizationStructureDoc),
            structureId: d.id,
          }))
        : [],
      timeline: timelineSnap
        ? timelineSnap.docs.map((d) => ({
            ...(d.data() as OrganizationTimelineDoc),
            timelineId: d.id,
          }))
        : [],
    };
  } catch {
    return { config: null, structure: [], timeline: [] };
  }
}

export async function getUserNotifications(
  recipientId: string
): Promise<NotificationDoc[]> {
  const db = getFirebaseDb();
  if (!db) return [];
  try {
    const snap = await getDocs(
      query(
        collection(db, COLLECTIONS.notifications),
        where("recipientId", "==", recipientId),
        limit(100)
      )
    );
    return snap.docs
      .map((d) => ({
        ...(d.data() as NotificationDoc),
        notificationId: d.id,
      }))
      .sort((a, b) => (b.createdAt ?? "").localeCompare(a.createdAt ?? ""));
  } catch {
    return [];
  }
}

export async function markNotificationRead(
  notificationId: string
): Promise<void> {
  const db = getFirebaseDb();
  if (!db) return;
  await updateDoc(doc(db, COLLECTIONS.notifications, notificationId), {
    readStatus: true,
  });
}

export async function getAdminOverviewStats() {
  const db = getFirebaseDb();
  if (!db) {
    return {
      totalMembers: 0,
      activeMembers: 0,
      expiredMembers: 0,
      pendingApplications: 0,
      publishedWorks: 0,
      pendingWorks: 0,
      newsCount: 0,
      upcomingEvents: 0,
    };
  }

  const [
    totalMembers,
    activeMembers,
    expiredMembers,
    pendingApplications,
    publishedWorks,
    pendingWorks,
    newsCount,
    upcomingEvents,
  ] = await Promise.all([
    safeCount(collection(db, COLLECTIONS.members)),
    safeCount(
      query(
        collection(db, COLLECTIONS.members),
        where("membershipStatus", "==", "ACTIVE")
      )
    ),
    safeCount(
      query(
        collection(db, COLLECTIONS.members),
        where("membershipStatus", "==", "EXPIRED")
      )
    ),
    safeCount(
      query(
        collection(db, COLLECTIONS.membershipApplications),
        where("status", "==", "PENDING")
      )
    ),
    safeCount(
      query(
        collection(db, COLLECTIONS.works),
        where("status", "==", "PUBLISHED")
      )
    ),
    safeCount(
      query(
        collection(db, COLLECTIONS.works),
        where("status", "==", "PENDING")
      )
    ),
    safeCount(collection(db, COLLECTIONS.news)),
    safeCount(
      query(
        collection(db, COLLECTIONS.events),
        where("registrationStatus", "in", ["UPCOMING", "OPEN", "ONGOING"])
      )
    ),
  ]);

  return {
    totalMembers,
    activeMembers,
    expiredMembers,
    pendingApplications,
    publishedWorks,
    pendingWorks,
    newsCount,
    upcomingEvents,
  };
}
