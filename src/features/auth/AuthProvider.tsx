"use client";

import {
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithCredential,
  signInWithPopup,
  signOut as fbSignOut,
  type User,
} from "firebase/auth";
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { env } from "@/lib/env";
import { firebaseAuth } from "@/lib/firebase/client";

interface AuthState {
  user: User | null;
  loading: boolean;
  /** true si falló el último intento de login. */
  error: boolean;
  signInWithGoogle: () => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  // Solo con emuladores: permite entrar con un usuario de prueba desde la consola del navegador
  // (window.__emuSignIn("ana@example.com", "Ana")). El emulador acepta tokens de Google sin firmar.
  useEffect(() => {
    if (!env.useEmulators) return;
    const w = window as unknown as { __emuSignIn?: (email: string, name: string) => Promise<string> };
    w.__emuSignIn = async (email, name) => {
      const token = JSON.stringify({ sub: email, email, email_verified: true, name });
      const cred = await signInWithCredential(firebaseAuth(), GoogleAuthProvider.credential(token));
      return cred.user.uid;
    };
    return () => {
      delete w.__emuSignIn;
    };
  }, []);

  useEffect(() => {
    return onAuthStateChanged(firebaseAuth(), (u) => {
      // La sesión se muestra de inmediato; el perfil y los datos se cargan en
      // FinanceDataProvider para que la red no bloquee la interfaz.
      setUser(u);
      setLoading(false);
    });
  }, []);

  const signInWithGoogle = useCallback(async () => {
    setError(false);
    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: "select_account" });
    try {
      await signInWithPopup(firebaseAuth(), provider);
    } catch (e) {
      const code = (e as { code?: string }).code;
      if (code !== "auth/popup-closed-by-user" && code !== "auth/cancelled-popup-request") {
        setError(true);
        console.error(e);
      }
    }
  }, []);

  const signOut = useCallback(() => fbSignOut(firebaseAuth()), []);

  const value = useMemo(
    () => ({ user, loading, error, signInWithGoogle, signOut }),
    [user, loading, error, signInWithGoogle, signOut],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth debe usarse dentro de <AuthProvider>");
  return ctx;
}
