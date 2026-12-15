import AsyncStorage from "@react-native-async-storage/async-storage";
import { getApps, initializeApp } from "firebase/app";
import { getAuth, getReactNativePersistence, initializeAuth, type Auth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";

const config = {
  apiKey: process.env.EXPO_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID,
  appId: process.env.EXPO_PUBLIC_FIREBASE_APP_ID,
};
const missing = Object.entries(config).filter(([, v]) => !v).map(([k]) => k);
if (missing.length) throw new Error(`Faltan variables de Firebase: ${missing.join(", ")}. Copia mobile/.env.example a mobile/.env y complétalo.`);

// Equivalente RN de src/lib/firebase/client.ts: la sesión persiste en AsyncStorage.
const app = getApps()[0] ?? initializeApp(config);
function createAuth(): Auth {
  try {
    return initializeAuth(app, { persistence: getReactNativePersistence(AsyncStorage) });
  } catch {
    return getAuth(app); // ya inicializado (Fast Refresh)
  }
}
export const auth = createAuth();
export const db = getFirestore(app);
export const defaultCurrency = process.env.EXPO_PUBLIC_DEFAULT_CURRENCY || "USD";
