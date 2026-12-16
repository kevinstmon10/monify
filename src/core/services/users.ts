import {
  doc,
  getDoc,
  onSnapshot,
  serverTimestamp,
  setDoc,
  updateDoc,
  type Firestore,
  type Unsubscribe,
} from "firebase/firestore";
import type { DashboardWidget } from "../types/dashboard";
import type { CurrencyCode, Locale, UserProfile, UserSettings } from "../types/finance";
import { paths } from "./paths";

export interface AuthUserLike {
  uid: string;
  displayName: string | null;
  email: string | null;
  photoURL: string | null;
}

/**
 * Crea el perfil users/{uid} la primera vez que el usuario inicia sesión
 * y actualiza nombre/foto en los siguientes logins.
 */
export async function ensureUserProfile(
  db: Firestore,
  user: AuthUserLike,
  defaults: { currency: CurrencyCode; locale: Locale },
): Promise<void> {
  const ref = doc(db, paths.user(user.uid));
  const snap = await getDoc(ref);
  const base = {
    uid: user.uid,
    displayName: user.displayName,
    email: user.email,
    photoURL: user.photoURL,
    updatedAt: serverTimestamp(),
  };
  if (snap.exists()) {
    await setDoc(ref, base, { merge: true });
  } else {
    await setDoc(ref, {
      ...base,
      defaultCurrency: defaults.currency,
      locale: defaults.locale,
      themeMode: "system",
      createdAt: serverTimestamp(),
    });
  }
}

export function subscribeProfile(
  db: Firestore,
  uid: string,
  onData: (p: UserProfile | null) => void,
  onError: (e: Error) => void,
): Unsubscribe {
  return onSnapshot(
    doc(db, paths.user(uid)),
    (snap) => onData(snap.exists() ? (snap.data() as UserProfile) : null),
    onError,
  );
}

export async function updateSettings(db: Firestore, uid: string, patch: Partial<UserSettings>): Promise<void> {
  await updateDoc(doc(db, paths.user(uid)), { ...patch, updatedAt: serverTimestamp() });
}

/** Listas guardadas en el perfil (se ven en todos tus dispositivos). */
type ProfileLists = Pick<UserProfile, "trips" | "rules" | "templates">;

export async function updateProfileList<K extends keyof ProfileLists>(db: Firestore, uid: string, field: K, list: NonNullable<ProfileLists[K]>): Promise<void> {
  // Firestore no acepta `undefined`: el viaje JSON quita los campos vacíos.
  await updateDoc(doc(db, paths.user(uid)), { [field]: JSON.parse(JSON.stringify(list)), updatedAt: serverTimestamp() });
}

/** Guarda la configuración del panel. Firestore no acepta `undefined`, así que se limpia antes. */
export async function updateDashboard(db: Firestore, uid: string, widgets: DashboardWidget[]): Promise<void> {
  const clean = JSON.parse(JSON.stringify(widgets)) as DashboardWidget[];
  await updateDoc(doc(db, paths.user(uid)), { dashboard: clean, updatedAt: serverTimestamp() });
}
