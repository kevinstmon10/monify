"use client";

import { getApp, getApps, initializeApp, type FirebaseApp } from "firebase/app";
import { connectAuthEmulator, getAuth, type Auth } from "firebase/auth";
import {
  clearIndexedDbPersistence,
  connectFirestoreEmulator,
  initializeFirestore,
  getFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  terminate,
  type Firestore,
} from "firebase/firestore";
import { env, getFirebaseConfig } from "../env";

/**
 * Inicialización perezosa del SDK web (solo en el navegador).
 * En React Native se reemplazará este archivo por uno equivalente
 * (p. ej. con initializeAuth + getReactNativePersistence); la capa core no cambia.
 */
let app: FirebaseApp | undefined;
let auth: Auth | undefined;
let db: Firestore | undefined;

export function firebaseApp(): FirebaseApp {
  if (!app) app = getApps().length ? getApp() : initializeApp(getFirebaseConfig());
  return app;
}

export function firebaseAuth(): Auth {
  if (!auth) {
    auth = getAuth(firebaseApp());
    auth.languageCode = "es";
    if (env.useEmulators) connectAuthEmulator(auth, "http://127.0.0.1:9099", { disableWarnings: true });
  }
  return auth;
}

export function firestore(): Firestore {
  if (!db) {
    try {
      // Caché offline en IndexedDB, útil para una app de finanzas de uso diario.
      db = initializeFirestore(firebaseApp(), {
        localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
        // Con el emulador, algunos navegadores no reciben el stream en vivo; long polling sí funciona.
        ...(env.useEmulators ? { experimentalForceLongPolling: true } : {}),
      });
    } catch {
      db = getFirestore(firebaseApp()); // ya inicializado (HMR)
    }
    if (env.useEmulators) connectFirestoreEmulator(db, "127.0.0.1", 8080);
    installCacheRecovery(db);
  }
  return db;
}

const RECOVERY_FLAG = "monify:firestore-cache-reset";

/**
 * El SDK a veces corrompe su caché de IndexedDB ("INTERNAL ASSERTION FAILED") y deja de
 * funcionar hasta borrar los datos del sitio. Si pasa, borra solo el caché de Firestore
 * y recarga una vez por sesión (los datos viven en el servidor, no se pierde nada).
 */
function installCacheRecovery(firestoreDb: Firestore) {
  if (typeof window === "undefined") return;
  const recover = (reason: unknown) => {
    const msg = String((reason as Error)?.message ?? reason ?? "");
    if (!msg.includes("INTERNAL ASSERTION FAILED") || sessionStorage.getItem(RECOVERY_FLAG)) return;
    sessionStorage.setItem(RECOVERY_FLAG, "1");
    console.warn("Caché de Firestore dañado: se limpia y se recarga.");
    terminate(firestoreDb)
      .then(() => clearIndexedDbPersistence(firestoreDb))
      .catch((e) => console.error(e))
      .finally(() => window.location.reload());
  };
  window.addEventListener("error", (e) => recover(e.error ?? e.message));
  window.addEventListener("unhandledrejection", (e) => recover(e.reason));
}
