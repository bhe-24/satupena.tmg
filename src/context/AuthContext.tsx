"use client";

import * as React from "react";
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut as firebaseSignOut,
  updateProfile,
  type User,
} from "firebase/auth";
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  setDoc,
  where,
} from "firebase/firestore";
import { getFirebaseAuth, getFirebaseDb } from "@/lib/firebase/client";
import { isFirebaseConfigured } from "@/lib/firebase/config";
import { COLLECTIONS } from "@/lib/firebase/collections";
import { isAdminRole } from "@/lib/auth/permissions";
import {
  isMemberSessionStale,
  saveLastSignedInEmail,
  touchMemberActivity,
} from "@/lib/native/satupenaNative";
import type { MemberDoc, UserDoc } from "@/types/database";

const AUTH_SNAPSHOT_KEY = "satupena_auth_snapshot_v1";
const AUTH_SNAPSHOT_TTL_MS = 60 * 24 * 60 * 60 * 1000;

interface CachedAuthSnapshot {
  uid: string;
  email: string;
  displayName: string;
  photoURL: string | null;
  profile: UserDoc | null;
  member: MemberDoc | null;
  savedAt: number;
}

function isAdminContext(): boolean {
  if (typeof window === "undefined") return false;
  return (
    window.location.pathname.startsWith("/admin") ||
    (typeof navigator !== "undefined" &&
      navigator.userAgent.includes("SatupenaAdminApp"))
  );
}

function readAuthSnapshot(): CachedAuthSnapshot | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(AUTH_SNAPSHOT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<CachedAuthSnapshot> | null;
    if (
      !parsed ||
      typeof parsed.uid !== "string" ||
      !parsed.uid ||
      typeof parsed.savedAt !== "number"
    ) {
      window.localStorage.removeItem(AUTH_SNAPSHOT_KEY);
      return null;
    }
    if (Date.now() - parsed.savedAt > AUTH_SNAPSHOT_TTL_MS) {
      window.localStorage.removeItem(AUTH_SNAPSHOT_KEY);
      return null;
    }
    return {
      uid: parsed.uid,
      email: typeof parsed.email === "string" ? parsed.email : "",
      displayName:
        typeof parsed.displayName === "string" ? parsed.displayName : "",
      photoURL: typeof parsed.photoURL === "string" ? parsed.photoURL : null,
      profile: (parsed.profile as UserDoc | null | undefined) ?? null,
      member: (parsed.member as MemberDoc | null | undefined) ?? null,
      savedAt: parsed.savedAt,
    };
  } catch {
    return null;
  }
}

function writeAuthSnapshot(snapshot: CachedAuthSnapshot): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(AUTH_SNAPSHOT_KEY, JSON.stringify(snapshot));
  } catch {
    // Abaikan jika penyimpanan browser dibatasi (mode privat / kuota penuh)
  }
}

let memorySnapshot: CachedAuthSnapshot | null | undefined = undefined;
const snapshotListeners = new Set<() => void>();

function notifySnapshotListeners(): void {
  snapshotListeners.forEach((listener) => listener());
}

function subscribeAuthSnapshot(listener: () => void): () => void {
  snapshotListeners.add(listener);
  return () => {
    snapshotListeners.delete(listener);
  };
}

function getAuthSnapshot(): CachedAuthSnapshot | null {
  if (memorySnapshot === undefined) {
    memorySnapshot = readAuthSnapshot();
  }
  return memorySnapshot;
}

function getServerAuthSnapshot(): CachedAuthSnapshot | null {
  return null;
}

function setMemoryAndStorageSnapshot(next: CachedAuthSnapshot | null): void {
  memorySnapshot = next;
  if (next) {
    writeAuthSnapshot(next);
  } else {
    clearAuthSnapshot();
  }
  notifySnapshotListeners();
}

function clearAuthSnapshot(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(AUTH_SNAPSHOT_KEY);
  } catch {
    // Abaikan error penyimpanan
  }
}

interface SignUpParams {
  fullName: string;
  email: string;
  password: string;
}

interface AuthContextValue {
  firebaseUser: User | null;
  sessionUid: string | null;
  isAuthenticated: boolean;
  isRevalidating: boolean;
  profile: UserDoc | null;
  member: MemberDoc | null;
  loading: boolean;
  configured: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (params: SignUpParams) => Promise<void>;
  signOut: () => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
  refreshProfile: () => Promise<void>;
}

const AuthContext = React.createContext<AuthContextValue | null>(null);

async function syncServerSession(user: User | null) {
  try {
    if (user) {
      const idToken = await user.getIdToken();
      await fetch("/api/auth/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ idToken }),
      });
    } else {
      await fetch("/api/auth/session", { method: "DELETE" });
    }
  } catch {
    // Abaikan jika endpoint sesi server belum memiliki kredensial Firebase Admin
  }
}

async function fetchUserAndMember(user: User): Promise<{
  profile: UserDoc | null;
  member: MemberDoc | null;
}> {
  const db = getFirebaseDb();
  if (!db) {
    return { profile: null, member: null };
  }

  let profile: UserDoc | null = null;
  let member: MemberDoc | null = null;

  try {
    const userRef = doc(db, COLLECTIONS.users, user.uid);
    const userSnap = await getDoc(userRef);

    if (userSnap.exists()) {
      profile = userSnap.data() as UserDoc;
    } else {
      if (isAdminContext()) {
        return { profile: null, member: null };
      }
      const now = new Date().toISOString();
      profile = {
        uid: user.uid,
        email: user.email ?? "",
        displayName: user.displayName ?? user.email?.split("@")[0] ?? "Pengguna",
        role: "APPLICANT",
        accountStatus: "ACTIVE",
        photoURL: user.photoURL ?? null,
        memberId: null,
        memberNumber: null,
        createdAt: now,
        updatedAt: now,
      };
      await setDoc(userRef, profile);
    }
  } catch {
    if (isAdminContext()) {
      return { profile: null, member: null };
    }
    const now = new Date().toISOString();
    profile = {
      uid: user.uid,
      email: user.email ?? "",
      displayName: user.displayName ?? user.email?.split("@")[0] ?? "Pengguna",
      role: "APPLICANT",
      accountStatus: "ACTIVE",
      photoURL: user.photoURL ?? null,
      createdAt: now,
      updatedAt: now,
    };
  }

  try {
    const memberQuery = query(
      collection(db, COLLECTIONS.members),
      where("uid", "==", user.uid),
      limit(1)
    );
    const memberSnap = await getDocs(memberQuery);
    if (!memberSnap.empty) {
      const docSnap = memberSnap.docs[0];
      member = {
        ...(docSnap.data() as MemberDoc),
        memberId: docSnap.id,
      };
    }
  } catch {
    member = null;
  }

  return { profile, member };
}

function buildSnapshotFromUser(
  user: User,
  profile: UserDoc | null,
  member: MemberDoc | null
): CachedAuthSnapshot {
  const profilePhotoUrl = profile?.photoURL ?? null;
  const cachedMember =
    member &&
    profilePhotoUrl &&
    member.profilePhoto === profilePhotoUrl &&
    profilePhotoUrl.startsWith("data:")
      ? { ...member, profilePhoto: null }
      : member;

  return {
    uid: user.uid,
    email: user.email ?? profile?.email ?? "",
    displayName:
      profile?.displayName ??
      member?.fullName ??
      user.displayName ??
      user.email?.split("@")[0] ??
      "",
    photoURL: profilePhotoUrl ? null : (user.photoURL ?? null),
    profile,
    member: cachedMember,
    savedAt: Date.now(),
  };
}

function persistVerifiedSnapshot(
  user: User,
  profile: UserDoc | null,
  member: MemberDoc | null
): CachedAuthSnapshot | null {
  if (isAdminContext()) {
    const validStaff = Boolean(
      profile && isAdminRole(profile.role) && profile.accountStatus === "ACTIVE"
    );
    if (!validStaff) {
      setMemoryAndStorageSnapshot(null);
      return null;
    }
  }
  const snap = buildSnapshotFromUser(user, profile, member);
  setMemoryAndStorageSnapshot(snap);
  return snap;
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const configured = isFirebaseConfigured();
  const [firebaseUser, setFirebaseUser] = React.useState<User | null>(null);
  const cachedSnapshot = React.useSyncExternalStore(
    subscribeAuthSnapshot,
    getAuthSnapshot,
    getServerAuthSnapshot
  );
  const [liveProfile, setLiveProfile] = React.useState<UserDoc | null>(null);
  const [liveMember, setLiveMember] = React.useState<MemberDoc | null>(null);
  const [loading, setLoading] = React.useState<boolean>(configured);

  React.useEffect(() => {
    const auth = getFirebaseAuth();
    if (!auth) {
      return;
    }

    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (user) {
        if (!isMemberSessionStale(user.uid)) {
          touchMemberActivity(user.uid);
        }
        const result = await fetchUserAndMember(user);
        setLiveProfile(result.profile);
        setLiveMember(result.member);
        persistVerifiedSnapshot(user, result.profile, result.member);
        void syncServerSession(user);
      } else {
        setMemoryAndStorageSnapshot(null);
        setLiveProfile(null);
        setLiveMember(null);
      }
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  const refreshProfile = React.useCallback(async () => {
    const auth = getFirebaseAuth();
    if (!auth?.currentUser) return;
    const result = await fetchUserAndMember(auth.currentUser);
    setLiveProfile(result.profile);
    setLiveMember(result.member);
    persistVerifiedSnapshot(auth.currentUser, result.profile, result.member);
  }, []);

  const signIn = React.useCallback(async (email: string, password: string) => {
    const auth = getFirebaseAuth();
    if (!auth) {
      throw new Error(
        "Konfigurasi Firebase belum lengkap. Periksa file environment."
      );
    }
    const credential = await signInWithEmailAndPassword(auth, email, password);
    touchMemberActivity(credential.user.uid);
    saveLastSignedInEmail(email.trim());
    void syncServerSession(credential.user);
  }, []);

  const signUp = React.useCallback(
    async ({ fullName, email, password }: SignUpParams) => {
      const auth = getFirebaseAuth();
      const db = getFirebaseDb();
      if (!auth || !db) {
        throw new Error(
          "Konfigurasi Firebase belum lengkap. Periksa file environment."
        );
      }

      const credential = await createUserWithEmailAndPassword(
        auth,
        email,
        password
      );
      await updateProfile(credential.user, { displayName: fullName });
      touchMemberActivity(credential.user.uid);
      saveLastSignedInEmail(email.trim());

      const now = new Date().toISOString();
      const newProfile: UserDoc = {
        uid: credential.user.uid,
        email: email.toLowerCase(),
        displayName: fullName,
        role: "APPLICANT",
        accountStatus: "ACTIVE",
        photoURL: null,
        memberId: null,
        memberNumber: null,
        createdAt: now,
        updatedAt: now,
      };

      await setDoc(doc(db, COLLECTIONS.users, credential.user.uid), newProfile);
      setLiveProfile(newProfile);
      persistVerifiedSnapshot(credential.user, newProfile, null);
      void syncServerSession(credential.user);
    },
    []
  );

  const signOut = React.useCallback(async () => {
    setMemoryAndStorageSnapshot(null);
    const auth = getFirebaseAuth();
    if (!auth) {
      setFirebaseUser(null);
      setLiveProfile(null);
      setLiveMember(null);
      return;
    }
    await firebaseSignOut(auth);
    setFirebaseUser(null);
    setLiveProfile(null);
    setLiveMember(null);
    void syncServerSession(null);
  }, []);

  const resetPassword = React.useCallback(async (email: string) => {
    const auth = getFirebaseAuth();
    if (!auth) {
      throw new Error(
        "Konfigurasi Firebase belum lengkap. Periksa file environment."
      );
    }
    await sendPasswordResetEmail(auth, email);
  }, []);

  const sessionUid = firebaseUser?.uid ?? cachedSnapshot?.uid ?? null;
  const isAuthenticated = Boolean(firebaseUser || cachedSnapshot);
  const isRevalidating = loading && Boolean(cachedSnapshot);
  const profile = liveProfile ?? cachedSnapshot?.profile ?? null;
  const member = liveMember ?? cachedSnapshot?.member ?? null;

  const value = React.useMemo<AuthContextValue>(
    () => ({
      firebaseUser,
      sessionUid,
      isAuthenticated,
      isRevalidating,
      profile,
      member,
      loading,
      configured,
      signIn,
      signUp,
      signOut,
      resetPassword,
      refreshProfile,
    }),
    [
      firebaseUser,
      sessionUid,
      isAuthenticated,
      isRevalidating,
      profile,
      member,
      loading,
      configured,
      signIn,
      signUp,
      signOut,
      resetPassword,
      refreshProfile,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = React.useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth harus digunakan di dalam <AuthProvider>.");
  }
  return ctx;
}
