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
import type { MemberDoc, UserDoc } from "@/types/database";

interface SignUpParams {
  fullName: string;
  email: string;
  password: string;
}

interface AuthContextValue {
  firebaseUser: User | null;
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
      const inAdminContext =
        typeof window !== "undefined" &&
        (window.location.pathname.startsWith("/admin") ||
          navigator.userAgent.includes("SatupenaAdminApp"));
      if (inAdminContext) {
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
    const inAdminContext =
      typeof window !== "undefined" &&
      (window.location.pathname.startsWith("/admin") ||
        navigator.userAgent.includes("SatupenaAdminApp"));
    if (inAdminContext) {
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

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const configured = isFirebaseConfigured();
  const [firebaseUser, setFirebaseUser] = React.useState<User | null>(null);
  const [profile, setProfile] = React.useState<UserDoc | null>(null);
  const [member, setMember] = React.useState<MemberDoc | null>(null);
  const [loading, setLoading] = React.useState<boolean>(configured);

  React.useEffect(() => {
    const auth = getFirebaseAuth();
    if (!auth) {
      return;
    }

    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (user) {
        const result = await fetchUserAndMember(user);
        setProfile(result.profile);
        setMember(result.member);
        void syncServerSession(user);
      } else {
        setProfile(null);
        setMember(null);
      }
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  const refreshProfile = React.useCallback(async () => {
    const auth = getFirebaseAuth();
    if (!auth?.currentUser) return;
    const result = await fetchUserAndMember(auth.currentUser);
    setProfile(result.profile);
    setMember(result.member);
  }, []);

  const signIn = React.useCallback(async (email: string, password: string) => {
    const auth = getFirebaseAuth();
    if (!auth) {
      throw new Error(
        "Konfigurasi Firebase belum lengkap. Periksa file environment."
      );
    }
    const credential = await signInWithEmailAndPassword(auth, email, password);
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
      setProfile(newProfile);
      void syncServerSession(credential.user);
    },
    []
  );

  const signOut = React.useCallback(async () => {
    const auth = getFirebaseAuth();
    if (!auth) return;
    await firebaseSignOut(auth);
    setFirebaseUser(null);
    setProfile(null);
    setMember(null);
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

  const value = React.useMemo<AuthContextValue>(
    () => ({
      firebaseUser,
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
