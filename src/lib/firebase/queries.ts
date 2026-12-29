import {
  collection,
  getCountFromServer,
  getDocs,
  limit,
  orderBy,
  query,
  where,
  type Query,
  type DocumentData,
} from "firebase/firestore";
import { getFirebaseDb } from "@/lib/firebase/client";
import { COLLECTIONS } from "@/lib/firebase/collections";
import type {
  BookDoc,
  EventDoc,
  NewsDoc,
  OrganizationStructureDoc,
  OrganizationTimelineDoc,
  PublicMemberProfile,
  WorkDoc,
} from "@/types/database";

export interface HomeStats {
  members: number;
  publishedWorks: number;
  events: number;
  books: number;
}

export interface HomeOverviewData {
  stats: HomeStats;
  recentWorks: WorkDoc[];
  upcomingEvents: EventDoc[];
  recentNews: NewsDoc[];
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
      upcomingEvents: [],
      recentNews: [],
      error: "Konfigurasi Firebase belum tersedia.",
    };
  }

  try {
    const membersQuery = query(
      collection(db, COLLECTIONS.members),
      where("privacyConsent.directoryVisible", "==", true)
    );
    const worksCountQuery = query(
      collection(db, COLLECTIONS.works),
      where("status", "==", "PUBLISHED")
    );
    const eventsCountQuery = collection(db, COLLECTIONS.events);
    const booksCountQuery = collection(db, COLLECTIONS.books);

    const recentWorksQuery = query(
      collection(db, COLLECTIONS.works),
      where("status", "==", "PUBLISHED"),
      orderBy("publishedAt", "desc"),
      limit(3)
    );
    const upcomingEventsQuery = query(
      collection(db, COLLECTIONS.events),
      orderBy("date", "asc"),
      limit(3)
    );
    const recentNewsQuery = query(
      collection(db, COLLECTIONS.news),
      where("status", "==", "PUBLISHED"),
      orderBy("publishedAt", "desc"),
      limit(3)
    );

    const [
      members,
      publishedWorks,
      events,
      books,
      worksSnap,
      eventsSnap,
      newsSnap,
    ] = await Promise.all([
      safeCount(membersQuery),
      safeCount(worksCountQuery),
      safeCount(eventsCountQuery),
      safeCount(booksCountQuery),
      getDocs(recentWorksQuery).catch(() => null),
      getDocs(upcomingEventsQuery).catch(() => null),
      getDocs(recentNewsQuery).catch(() => null),
    ]);

    return {
      stats: { members, publishedWorks, events, books },
      recentWorks: worksSnap
        ? worksSnap.docs.map((d) => ({
            ...(d.data() as WorkDoc),
            workId: d.id,
          }))
        : [],
      upcomingEvents: eventsSnap
        ? eventsSnap.docs.map((d) => ({
            ...(d.data() as EventDoc),
            eventId: d.id,
          }))
        : [],
      recentNews: newsSnap
        ? newsSnap.docs.map((d) => ({
            ...(d.data() as NewsDoc),
            newsId: d.id,
          }))
        : [],
      error: null,
    };
  } catch {
    return {
      stats: emptyStats,
      recentWorks: [],
      upcomingEvents: [],
      recentNews: [],
      error: "Sebagian data belum dapat dimuat dari Firestore.",
    };
  }
}

export async function getPublishedWorks(maxItems = 24): Promise<WorkDoc[]> {
  const db = getFirebaseDb();
  if (!db) return [];
  try {
    const q = query(
      collection(db, COLLECTIONS.works),
      where("status", "==", "PUBLISHED"),
      orderBy("publishedAt", "desc"),
      limit(maxItems)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ ...(d.data() as WorkDoc), workId: d.id }));
  } catch {
    return [];
  }
}

export async function getPublicMembers(
  maxItems = 48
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
    return snap.docs.map((d) => {
      const data = d.data() as Record<string, unknown>;
      const profile: PublicMemberProfile = {
        memberId: d.id,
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
        membershipStatus: (data.membershipStatus as PublicMemberProfile["membershipStatus"]) ?? "ACTIVE",
        administrativeStatus: (data.administrativeStatus as PublicMemberProfile["administrativeStatus"]) ?? "ACTIVE",
        socialLinks: data.showSocialLinksPublicly
          ? (data.socialLinks as PublicMemberProfile["socialLinks"])
          : undefined,
      };
      return profile;
    });
  } catch {
    return [];
  }
}

export async function getEvents(maxItems = 24): Promise<EventDoc[]> {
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

export async function getBooks(maxItems = 24): Promise<BookDoc[]> {
  const db = getFirebaseDb();
  if (!db) return [];
  try {
    const q = query(collection(db, COLLECTIONS.books), limit(maxItems));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data() as Record<string, unknown>;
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
        bookId: d.id,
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
        accessType:
          (data.accessType as BookDoc["accessType"]) ?? "CATALOG_ONLY",
        distributionAllowed: Boolean(data.distributionAllowed),
        createdAt: typeof data.createdAt === "string" ? data.createdAt : "",
        updatedAt: typeof data.updatedAt === "string" ? data.updatedAt : "",
      };
    });
  } catch {
    return [];
  }
}

export async function getPublishedNews(maxItems = 24): Promise<NewsDoc[]> {
  const db = getFirebaseDb();
  if (!db) return [];
  try {
    const q = query(
      collection(db, COLLECTIONS.news),
      where("status", "==", "PUBLISHED"),
      orderBy("publishedAt", "desc"),
      limit(maxItems)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ ...(d.data() as NewsDoc), newsId: d.id }));
  } catch {
    return [];
  }
}

export async function getOrganizationOverview(): Promise<{
  structure: OrganizationStructureDoc[];
  timeline: OrganizationTimelineDoc[];
}> {
  const db = getFirebaseDb();
  if (!db) return { structure: [], timeline: [] };
  try {
    const [structureSnap, timelineSnap] = await Promise.all([
      getDocs(query(collection(db, COLLECTIONS.organizationStructure), limit(50))).catch(
        () => null
      ),
      getDocs(
        query(
          collection(db, COLLECTIONS.organizationTimeline),
          orderBy("year", "asc"),
          limit(50)
        )
      ).catch(() => null),
    ]);
    return {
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
    return { structure: [], timeline: [] };
  }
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
