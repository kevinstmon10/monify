import { router, Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useState } from "react";
import { ActivityIndicator, Image, Pressable, StyleSheet, View } from "react-native";
import { Text } from "../hiddenText";
import { FinanceProvider, signInWithGoogle, useAuthUser, useFinance } from "../finance";
import { AppLock } from "../lock";
import { useAccent } from "../prefs";
import { applyAccent, colors, hex } from "../theme";
import { useIsDark } from "../theme-mode";

/** Formularios: hojas modales sobre las pestañas. */
const MODALS = ["tx", "import", "trip-form", "account-form", "savings-form", "budget-form", "recurring-form", "category-form", "shared-form", "shared-manage", "dashboard-edit", "widget-form"];

// Las pestañas siempre quedan debajo: si un enlace o Atajo abre una hoja directo (monify://tx), "Cancelar" y "Guardar" tienen a dónde regresar.
export const unstable_settings = { anchor: "(tabs)" };

export default function RootLayout() {
  const { user, loading } = useAuthUser();
  const accent = useAccent();
  if (loading || !accent) return <ActivityIndicator style={styles.fill} />;
  // Antes de pintar: las pantallas leen `colors` al montarse.
  applyAccent(accent);
  if (!user) return <Login />;
  return (
    <FinanceProvider user={user}>
      <ThemedStatusBar />
      <Locked>
      {/* Al cambiar el color se vuelven a montar las pantallas para que lo tomen todas. */}
      <AppStack key={accent} />
      </Locked>
    </FinanceProvider>
  );
}

/** Las hojas llevan "Cancelar" a la izquierda: salir sin guardar no depende solo de deslizar. */
function AppStack() {
  const { t } = useFinance();
  // La barra nativa de las hojas no resuelve bien los colores dinámicos: se pasa el del tema activo.
  const tint = hex("primary", useIsDark());
  const cancel = () => (
    <Pressable accessibilityRole="button" onPress={() => router.back()} hitSlop={10} style={({ pressed }) => ({ minHeight: 44, justifyContent: "center", paddingHorizontal: 8, opacity: pressed ? 0.5 : 1 })}>
      <Text style={{ color: tint, fontSize: 17 }}>{t("common.cancel")}</Text>
    </Pressable>
  );
  return (
    <Stack screenOptions={{ headerTintColor: tint, contentStyle: { backgroundColor: colors.bg } }}>
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      {MODALS.map((name) => (
        <Stack.Screen key={name} name={name} options={{ presentation: "modal", headerLeft: cancel }} />
      ))}
    </Stack>
  );
}

/** "auto" sigue a iOS, no al tema del perfil: con temas distintos el reloj quedaba invisible. */
function ThemedStatusBar() {
  return <StatusBar style={useIsDark() ? "light" : "dark"} />;
}

function Locked({ children }: { children: React.ReactNode }) {
  const { t } = useFinance();
  return <AppLock t={t}>{children}</AppLock>;
}

function Login() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  async function go() {
    setBusy(true);
    setError(false);
    try {
      await signInWithGoogle();
    } catch (e) {
      console.warn(e);
      setError(true);
    } finally {
      setBusy(false);
    }
  }
  return (
    <View style={[styles.fill, styles.center]}>
      <Image source={require("../../assets/logo.png")} style={styles.logo} accessibilityIgnoresInvertColors />
      <Text style={styles.title}>Monify</Text>
      <Text style={styles.tagline}>Tus finanzas, claras y en un solo lugar.</Text>
      <Pressable accessibilityRole="button" onPress={go} disabled={busy} style={[styles.button, { backgroundColor: colors.primary }, busy && { opacity: 0.6 }]}>
        <Text style={[styles.buttonText, { color: colors.onPrimary }]}>{busy ? "Conectando…" : "Continuar con Google"}</Text>
      </Pressable>
      {error && <Text style={styles.error}>No se pudo iniciar sesión con Google. Inténtalo de nuevo.</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, backgroundColor: colors.bg },
  center: { alignItems: "center", justifyContent: "center", gap: 16, padding: 24 },
  logo: { width: 96, height: 96 },
  title: { fontSize: 28, fontWeight: "700", color: colors.text },
  tagline: { fontSize: 16, color: colors.muted, textAlign: "center" },
  button: { paddingVertical: 14, paddingHorizontal: 28, borderRadius: 14, minHeight: 48 },
  buttonText: { fontSize: 16, fontWeight: "600" },
  error: { color: colors.expense, textAlign: "center" },
});
