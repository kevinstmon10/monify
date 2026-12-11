"use client";

import { useColorScheme } from "@mui/material/styles";

/** Modo efectivo (resuelve "system"). */
export function useIsDark(): boolean {
  const { mode, systemMode } = useColorScheme();
  return (mode === "system" ? systemMode : mode) === "dark";
}

/**
 * Colores de serie para gráficas, validados con la skill de dataviz
 * (separación para daltonismo y contraste) contra cada superficie.
 */
export const VIZ = {
  // Verde del logo vs naranja: separación para daltonismo ΔE 10.2 (claro) y 10.2 (oscuro).
  light: { income: "#007A55", expense: "#F47230", bar: "#007A55" },
  dark: { income: "#2BB884", expense: "#E76624", bar: "#2BB884" },
} as const;
