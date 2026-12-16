import AsyncStorage from "@react-native-async-storage/async-storage";
import { useEffect, useSyncExternalStore } from "react";

/**
 * Preferencias de este dispositivo (no se sincronizan con la web).
 * lock: Face ID · notify: notificaciones · hidden: modo discreto · reminder: hora del recordatorio diario ("" = apagado).
 */
export type PrefKey = "lock" | "notify" | "hidden" | "reminder";

const values = new Map<PrefKey, string>();
const listeners = new Set<() => void>();
const loading = new Set<PrefKey>();
const emit = () => listeners.forEach((l) => l());
const storageKey = (k: PrefKey) => `monify.pref.${k}`;

export async function setPref(key: PrefKey, value: boolean | number | null): Promise<void> {
  const raw = value === null || value === false ? (key === "reminder" ? "" : "0") : value === true ? "1" : String(value);
  values.set(key, raw);
  emit();
  await AsyncStorage.setItem(storageKey(key), raw);
}

function useRawPref(key: PrefKey): string | undefined {
  useEffect(() => {
    if (values.has(key) || loading.has(key)) return;
    loading.add(key);
    AsyncStorage.getItem(storageKey(key))
      .then((v) => values.set(key, v ?? ""))
      .catch(() => values.set(key, ""))
      .finally(emit);
  }, [key]);
  return useSyncExternalStore(
    (l) => (listeners.add(l), () => listeners.delete(l)),
    () => values.get(key),
  );
}

/** `undefined` mientras se lee de disco. */
export function usePref(key: Exclude<PrefKey, "reminder">): boolean | undefined {
  const v = useRawPref(key);
  return v === undefined ? undefined : v === "1";
}

/** Hora (0-23) del recordatorio diario; `null` si está apagado, `undefined` mientras carga. */
export function useReminderHour(): number | null | undefined {
  const v = useRawPref("reminder");
  return v === undefined ? undefined : v === "" ? null : Number(v);
}
