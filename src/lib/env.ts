/**
 * Variables de entorno públicas. Next.js solo inyecta NEXT_PUBLIC_* en el cliente
 * si se referencian de forma literal (process.env.NEXT_PUBLIC_X), por eso se listan una a una.
 */
const raw = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
  measurementId: process.env.NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID || undefined,
};

const required = ["apiKey", "authDomain", "projectId", "appId"] as const;

export function getFirebaseConfig() {
  const missing = required.filter((k) => !raw[k]);
  if (missing.length) {
    throw new Error(
      `Faltan variables de Firebase: ${missing.join(", ")}. Copia .env.example a .env.local y complétalo.`,
    );
  }
  return raw as { [K in keyof typeof raw]: string } & { measurementId?: string };
}

export const env = {
  defaultCurrency: process.env.NEXT_PUBLIC_DEFAULT_CURRENCY || "USD",
  useEmulators: process.env.NEXT_PUBLIC_USE_FIREBASE_EMULATORS === "true",
};
