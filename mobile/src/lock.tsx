import * as LocalAuthentication from "expo-local-authentication";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { AppState, Image, Pressable, StyleSheet, Text, View } from "react-native";
import type { Translator } from "@core/i18n";
import { usePref } from "./prefs";
import { colors } from "./theme";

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

  useEffect(() => {
    const sub = AppState.addEventListener("change", (state) => {
      if (state === "background") setLocked(true);
      // El propio diálogo de Face ID pone la app en "inactive", no en "background": no se repite.
      else if (state === "active" && enabled) void unlock();
    });
    return () => sub.remove();
  }, [enabled, unlock]);

  // Al abrir la app se pide; si se acaba de activar en Ajustes, ya se verificó allí.
  const prev = useRef<boolean | undefined>(undefined);
  useEffect(() => {
    if (enabled && prev.current === undefined) void unlock();
    else if (enabled && prev.current === false) setLocked(false);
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
