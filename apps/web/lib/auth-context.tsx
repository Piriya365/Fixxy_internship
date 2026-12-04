"use client";

import {
  GoogleAuthProvider,
  createUserWithEmailAndPassword,
  onIdTokenChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut as firebaseSignOut,
  updateProfile,
  type User,
} from "firebase/auth";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { Profile } from "@fixxy/shared";
import { api, configureApiAuth } from "./api";
import { useErrorMessage } from "./error-message";
import { AuthFlowError, toAuthFlowError } from "./auth-errors";
import { getFirebaseAuth } from "./firebase";

export type AuthStatus = "loading" | "signed-out" | "signed-in";

export interface AuthUser {
  id: string;
  email: string;
}

export interface AuthApi {
  /** False when the NEXT_PUBLIC_FIREBASE_* variables are missing: public pages still work. */
  configured: boolean;
  status: AuthStatus;
  user: AuthUser | null;
  /** From GET /me. Null while loading or when the API is unreachable. */
  profile: Profile | null;
  profileError: string | null;
  isAdmin: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  /** Creates the account, sets the display name, and stores the full name through PATCH /me. */
  signUp: (email: string, password: string, fullName: string) => Promise<void>;
  /** Google popup. Throws an AuthFlowError whose `dismissed` is true when the person closed the window. */
  signInWithGoogle: () => Promise<void>;
  /** Sends the reset email. The caller shows the confirmation. */
  resetPassword: (email: string) => Promise<void>;
  signOut: () => Promise<void>;
  setProfile: (profile: Profile) => void;
  refreshProfile: () => Promise<void>;
}

const signedOut: AuthApi = {
  configured: false,
  status: "signed-out",
  user: null,
  profile: null,
  profileError: null,
  isAdmin: false,
  signIn: async () => {
    throw new AuthFlowError("notConfigured");
  },
  signUp: async () => {
    throw new AuthFlowError("notConfigured");
  },
  signInWithGoogle: async () => {
    throw new AuthFlowError("notConfigured");
  },
  resetPassword: async () => {
    throw new AuthFlowError("notConfigured");
  },
  signOut: async () => {},
  setProfile: () => {},
  refreshProfile: async () => {},
};

export const AuthContext = createContext<AuthApi>(signedOut);

export function useAuth(): AuthApi {
  return useContext(AuthContext);
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const errorText = useErrorMessage();
  const firebaseAuth = useMemo(() => getFirebaseAuth(), []);
  const [status, setStatus] = useState<AuthStatus>(firebaseAuth ? "loading" : "signed-out");
  const [user, setUser] = useState<AuthUser | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [profileError, setProfileError] = useState<string | null>(null);
  // While an account is being created, signUp stores the name and sets the profile itself.
  const registering = useRef(false);
  // Bumped when signUp sets the profile itself, so a slower GET /me can't overwrite it with the name-less copy.
  const profileSeq = useRef(0);

  useEffect(() => {
    if (!firebaseAuth) return;
    // The SDK caches the ID token and refreshes it when it is about to expire.
    configureApiAuth(async () => (firebaseAuth.currentUser ? firebaseAuth.currentUser.getIdToken() : null));
  }, [firebaseAuth]);

  const refreshProfile = useCallback(async () => {
    const seq = profileSeq.current;
    try {
      const fresh = await api.me.get();
      if (seq !== profileSeq.current) return;
      setProfile(fresh);
      setProfileError(null);
    } catch (error) {
      if (seq !== profileSeq.current) return;
      setProfile(null);
      setProfileError(errorText(error));
    }
  }, []);

  useEffect(() => {
    if (!firebaseAuth) return;
    let active = true;
    const unsubscribe = onIdTokenChanged(firebaseAuth, (fbUser: User | null) => {
      if (!active) return;
      if (fbUser) {
        // Token refreshes fire this too: keep the same object identity when nothing changed.
        setUser((prev) => (prev && prev.id === fbUser.uid && prev.email === (fbUser.email ?? "") ? prev : { id: fbUser.uid, email: fbUser.email ?? "" }));
        setStatus("signed-in");
      } else {
        setUser(null);
        setProfile(null);
        setProfileError(null);
        setStatus("signed-out");
      }
    });
    return () => {
      active = false;
      unsubscribe();
    };
  }, [firebaseAuth]);

  // Role comes from the API, never from the token or the client.
  const userId = user?.id;
  useEffect(() => {
    if (userId && !registering.current) void refreshProfile();
  }, [userId, refreshProfile]);

  const signIn = useCallback(
    async (email: string, password: string) => {
      if (!firebaseAuth) throw new AuthFlowError("notConfigured");
      try {
        await signInWithEmailAndPassword(firebaseAuth, email, password);
      } catch (error) {
        throw toAuthFlowError(error);
      }
    },
    [firebaseAuth],
  );

  const signUp = useCallback(
    async (email: string, password: string, fullName: string) => {
      if (!firebaseAuth) throw new AuthFlowError("notConfigured");
      registering.current = true;
      try {
        const credential = await createUserWithEmailAndPassword(firebaseAuth, email, password);
        try {
          await updateProfile(credential.user, { displayName: fullName });
          // The API stores the name; the client never writes Firestore.
          const saved = await api.me.update({ fullName });
          profileSeq.current += 1;
          setProfile(saved);
          setProfileError(null);
        } catch {
          // The account exists. The name can be fixed in Account, and GET /me creates the profile.
          await refreshProfile();
        }
      } catch (error) {
        throw toAuthFlowError(error);
      } finally {
        registering.current = false;
      }
    },
    [firebaseAuth, refreshProfile],
  );

  const signInWithGoogle = useCallback(async () => {
    if (!firebaseAuth) throw new AuthFlowError("notConfigured");
    try {
      await signInWithPopup(firebaseAuth, new GoogleAuthProvider());
    } catch (error) {
      throw toAuthFlowError(error);
    }
  }, [firebaseAuth]);

  const resetPassword = useCallback(
    async (email: string) => {
      if (!firebaseAuth) throw new AuthFlowError("notConfigured");
      try {
        await sendPasswordResetEmail(firebaseAuth, email);
      } catch (error) {
        throw toAuthFlowError(error);
      }
    },
    [firebaseAuth],
  );

  const signOut = useCallback(async () => {
    if (firebaseAuth) await firebaseSignOut(firebaseAuth);
  }, [firebaseAuth]);

  const value = useMemo<AuthApi>(
    () => ({
      configured: firebaseAuth !== null,
      status,
      user,
      profile,
      profileError,
      isAdmin: profile?.role === "admin",
      signIn,
      signUp,
      signInWithGoogle,
      resetPassword,
      signOut,
      setProfile,
      refreshProfile,
    }),
    [firebaseAuth, status, user, profile, profileError, signIn, signUp, signInWithGoogle, resetPassword, signOut, refreshProfile],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
