import AsyncStorage from "@react-native-async-storage/async-storage";
import { useEffect, useSyncExternalStore } from "react";

/** Preferencias de este dispositivo (no se sincronizan con la web): bloqueo y notificaciones. */
export type PrefKey = "lock" | "notify";

const values = new Map<PrefKey, boolean>();
const listeners = new Set<() => void>();
const loading = new Set<PrefKey>();
const emit = () => listeners.forEach((l) => l());
const storageKey = (k: PrefKey) => `monify.pref.${k}`;

export async function setPref(key: PrefKey, value: boolean): Promise<void> {
  values.set(key, value);
  emit();
  await AsyncStorage.setItem(storageKey(key), value ? "1" : "0");
}

/** `undefined` mientras se lee de disco. */
export function usePref(key: PrefKey): boolean | undefined {
  useEffect(() => {
    if (values.has(key) || loading.has(key)) return;
    loading.add(key);
    AsyncStorage.getItem(storageKey(key))
      .then((v) => values.set(key, v === "1"))
      .catch(() => values.set(key, false))
      .finally(emit);
  }, [key]);
  return useSyncExternalStore(
    (l) => (listeners.add(l), () => listeners.delete(l)),
    () => values.get(key),
  );
}
