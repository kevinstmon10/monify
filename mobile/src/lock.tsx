import * as LocalAuthentication from "expo-local-authentication";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { AppState, Image, Pressable, StyleSheet, View } from "react-native";
import { Text } from "./hiddenText";
import type { Translator } from "@core/i18n";
import { usePref } from "./prefs";
import { colors } from "./theme";

/** Tiempo fuera de la app en que no se vuelve a pedir Face ID. */
const GRACE_MS = 60_000;

/** ¿Hay Face ID / Touch ID o código configurado? Si no, el bloqueo no se puede activar. */
export async function canLock(): Promise<boolean> {
  return (await LocalAuthentication.getEnrolledLevelAsync()) !== LocalAuthentication.SecurityLevel.NONE;
}

export async function authenticate(prompt: string): Promise<boolean> {
  const res = await LocalAuthentication.authenticateAsync({ promptMessage: prompt });
  return res.success;
}

/**
 * Tapa la app con una pantalla de bloqueo hasta pasar Face ID (o el código del iPhone)
 * cuando el bloqueo está activo: al abrir y cada vez que la app pasa a segundo plano.
 * Los hijos siguen montados, así no se pierde lo que estaba en pantalla.
 */
export function AppLock({ t, children }: { t: Translator; children: ReactNode }) {
  const enabled = usePref("lock");
  const [locked, setLocked] = useState(true);
  const asking = useRef(false);

  const unlock = useCallback(async () => {
    if (asking.current) return;
    asking.current = true;
    try {
      if (await authenticate(t("device.unlock"))) setLocked(false);
    } finally {
      asking.current = false;
    }
  }, [t]);

  // Cuándo pasó a segundo plano y si estaba desbloqueada. El diálogo de Face ID solo la pone "inactive":
  // al cerrarse vuelve a "active" sin haber salido, y no debe volver a pedirse (antes se repetía sin fin).
  const away = useRef<{ at: number; open: boolean } | null>(null);
  const lockedRef = useRef(locked);
  useEffect(() => {
    lockedRef.current = locked;
  }, [locked]);

  useEffect(() => {
    const sub = AppState.addEventListener("change", (state) => {
      if (state === "background") {
        if (!away.current) away.current = { at: Date.now(), open: !lockedRef.current };
        setLocked(true); // tapa el contenido en el selector de apps
      } else if (state === "active" && enabled && away.current) {
        const { at, open } = away.current;
        away.current = null;
        // Salir un momento (Wallet, Atajos, otra app) no vuelve a pedir Face ID.
        if (open && Date.now() - at < GRACE_MS) setLocked(false);
        else void unlock();
      }
    });
    return () => sub.remove();
  }, [enabled, unlock]);

  // Al abrir la app se pide; si se acaba de activar en Ajustes, ya se verificó allí.
  // Si iOS la despertó en segundo plano (un atajo, el reloj), se pide hasta que el usuario la abra.
  const prev = useRef<boolean | undefined>(undefined);
  useEffect(() => {
    if (enabled && prev.current === undefined) {
      if (AppState.currentState === "active") void unlock();
      else away.current = { at: 0, open: false };
    } else if (enabled && prev.current === false) setLocked(false);
    prev.current = enabled;
  }, [enabled, unlock]);

  if (enabled === undefined) return null;
  return (
    <View style={{ flex: 1 }}>
      {children}
      {enabled && locked && (
        <View style={[StyleSheet.absoluteFill, styles.cover]}>
          <Image source={require("../assets/logo.png")} style={styles.logo} accessibilityIgnoresInvertColors />
          <Text style={styles.title}>{t("device.locked")}</Text>
          <Pressable accessibilityRole="button" onPress={() => void unlock()} style={[styles.button, { backgroundColor: colors.primary }]}>
            <Text style={[styles.buttonText, { color: colors.onPrimary }]}>{t("device.unlock")}</Text>
          </Pressable>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  cover: { backgroundColor: colors.bg, alignItems: "center", justifyContent: "center", gap: 16, padding: 24 },
  logo: { width: 80, height: 80 },
  title: { fontSize: 20, fontWeight: "600", color: colors.text },
  button: { paddingVertical: 14, paddingHorizontal: 28, borderRadius: 14, minHeight: 48 },
  buttonText: { fontSize: 16, fontWeight: "600" },
});
