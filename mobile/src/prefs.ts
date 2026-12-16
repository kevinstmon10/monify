import AsyncStorage from "@react-native-async-storage/async-storage";
import { useEffect, useSyncExternalStore } from "react";
import { isAccent, type Accent } from "./theme";

/**
 * Preferencias de este dispositivo (no se sincronizan con la web).
 * lock: Face ID · notify: notificaciones · hidden: modo discreto · reminder: hora del recordatorio diario ("" = apagado)
 * · emergency: meses de gastos que quieres en tu fondo de emergencia · recap: mes (ms) cuyo resumen ya se cerró
 * · accent: color principal de la app.
 */
export type PrefKey = "lock" | "notify" | "hidden" | "reminder" | "emergency" | "recap" | "accent";

const values = new Map<PrefKey, string>();
const listeners = new Set<() => void>();
const loading = new Set<PrefKey>();
const emit = () => listeners.forEach((l) => l());
const storageKey = (k: PrefKey) => `monify.pref.${k}`;

export async function setPref(key: PrefKey, value: boolean | number | string | null): Promise<void> {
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
export function usePref(key: Exclude<PrefKey, "reminder" | "emergency" | "recap" | "accent">): boolean | undefined {
  const v = useRawPref(key);
  return v === undefined ? undefined : v === "1";
}

/** Hora (0-23) del recordatorio diario; `null` si está apagado, `undefined` mientras carga. */
export function useReminderHour(): number | null | undefined {
  const v = useRawPref("reminder");
  return v === undefined ? undefined : v === "" ? null : Number(v);
}

/** Meta del fondo de emergencia en meses de gastos (3 si no se ha elegido). */
export function useEmergencyMonths(): number {
  const v = Number(useRawPref("emergency"));
  return v === 6 ? 6 : 3;
}

/** Mes (inicio, en ms) cuyo resumen ya se cerró; `undefined` mientras carga. */
export function useRecapClosed(): number | undefined {
  const v = useRawPref("recap");
  return v === undefined ? undefined : Number(v) || 0;
}

/** Color principal elegido ("green" si no se ha elegido); `undefined` mientras carga. */
export function useAccent(): Accent | undefined {
  const v = useRawPref("accent");
  return v === undefined ? undefined : isAccent(v) ? v : "green";
}
