import { DynamicColorIOS, Platform, type ColorValue } from "react-native";

/**
 * Colores de la web (src/theme/theme.ts), claro y oscuro. En iOS son colores dinámicos: cambian
 * solos con la apariencia del sistema (o la elegida en Ajustes) sin volver a pintar cada pantalla.
 */
const palette = {
  bg: ["#F2F4F7", "#0C1714"],
  card: ["#FFFFFF", "#13211D"],
  soft: ["#F1F5F9", "#1A2B26"],
  text: ["#0F172A", "#E2E8F0"],
  muted: ["#475569", "#9FB3AB"],
  // Texto terciario (marcadores, ejes, placeholders): ≥4.5:1 sobre fondo y tarjeta en los dos temas.
  faint: ["#5F6E82", "#86998F"],
  // Igual en claro y oscuro: React Native fija el color del borde al dibujarlo y no lo cambia
  // si la vista se actualiza bajo una hoja (los bordes salían blancos en oscuro).
  border: ["rgba(127,140,150,0.26)", "rgba(127,140,150,0.26)"],
  primary: ["#007A55", "#34D399"],
  primarySoft: ["#E6F4EE", "#123B2E"],
  /** Texto sobre `primary`. */
  onPrimary: ["#FFFFFF", "#052E1F"],
  income: ["#007A55", "#34D399"],
  expense: ["#B91C1C", "#F87171"],
  /** Fondo de acciones destructivas (botón "Borrar"). */
  expenseSoft: ["#FEE2E2", "#3A1A1A"],
  warning: ["#B45309", "#FBBF24"],
  transfer: ["#1A67C4", "#60A5FA"],
} as const;

/** Bordes de color: fijos por la misma razón que `border`; se ven bien sobre los dos fondos. */
export const lines = { primary: "#10B981", expense: "#EF4444", strong: "#94A3B8" } as const;

type Name = keyof typeof palette;

export const colors = Object.fromEntries(
  Object.entries(palette).map(([k, [light, dark]]) => [k, Platform.OS === "ios" ? DynamicColorIOS({ light, dark }) : light]),
) as Record<Name, ColorValue>;

/** Versión en texto (para mezclar con transparencia, p. ej. `${hex}22`): la del tema claro u oscuro. */
export const hex = (name: Name, dark: boolean) => palette[name][dark ? 1 : 0];
