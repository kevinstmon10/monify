import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useState } from "react";
import { ActivityIndicator, Image, Pressable, StyleSheet, Text, View } from "react-native";
import { FinanceProvider, signInWithGoogle, useAuthUser, useFinance } from "../finance";
import { AppLock } from "../lock";
import { colors } from "../theme";

/** Formularios: hojas modales sobre las pestañas. */
const MODALS = ["tx", "account-form", "savings-form", "budget-form", "recurring-form", "category-form", "shared-form", "shared-manage"];

export default function RootLayout() {
  const { user, loading } = useAuthUser();
  if (loading) return <ActivityIndicator style={styles.fill} />;
  if (!user) return <Login />;
  return (
    <FinanceProvider user={user}>
      <StatusBar style="dark" />
      <Locked>
      <Stack screenOptions={{ headerTintColor: colors.primary, contentStyle: { backgroundColor: colors.bg } }}>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        {MODALS.map((name) => (
          <Stack.Screen key={name} name={name} options={{ presentation: "modal" }} />
        ))}
      </Stack>
      </Locked>
    </FinanceProvider>
  );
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
      <Pressable accessibilityRole="button" onPress={go} disabled={busy} style={[styles.button, busy && { opacity: 0.6 }]}>
        <Text style={styles.buttonText}>{busy ? "Conectando…" : "Continuar con Google"}</Text>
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
  button: { backgroundColor: colors.primary, paddingVertical: 14, paddingHorizontal: 28, borderRadius: 14, minHeight: 48 },
  buttonText: { color: "#fff", fontSize: 16, fontWeight: "600" },
  error: { color: colors.expense, textAlign: "center" },
});
