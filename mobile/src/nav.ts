import type { ComponentProps } from "react";
import type { Stack } from "expo-router";
import { colors } from "./theme";

/** Pila de cada pestaña: título grande al estilo iOS. Función: el color principal puede cambiar en Ajustes. */
export const tabStack = (): ComponentProps<typeof Stack>["screenOptions"] => ({
  headerLargeTitle: true,
  headerLargeTitleShadowVisible: false,
  headerShadowVisible: false,
  headerTintColor: colors.primary,
  headerBackButtonDisplayMode: "minimal",
  contentStyle: { backgroundColor: colors.bg },
});
