import { DynamicColorIOS, Platform, type ColorValue } from "react-native";

/**
 * Colores de la web (src/theme/theme.ts), claro y oscuro. En iOS son colores dinámicos: cambian
 * solos con la apariencia del sistema (o la elegida en Ajustes) sin volver a pintar cada pantalla.
 */
const base = {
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
export const lines: { primary: string; expense: string; strong: string } = { primary: "#10B981", expense: "#EF4444", strong: "#94A3B8" };

type Name = keyof typeof base;
type Pair = readonly [light: string, dark: string];
const palette: Record<Name, Pair> = { ...base };

/**
 * Colores principales a elegir en Ajustes. `primary` es texto: ≥4.5:1 sobre las tarjetas en los dos temas;
 * `line` es el borde de color (fijo, como `lines`).
 */
export const ACCENTS = {
  green: { primary: base.primary, primarySoft: base.primarySoft, onPrimary: base.onPrimary, line: "#10B981" },
  blue: { primary: ["#1D5FC2", "#60A5FA"], primarySoft: ["#E5EEFB", "#13294A"], onPrimary: ["#FFFFFF", "#0B1E3A"], line: "#3B82F6" },
  teal: { primary: ["#0F766E", "#2DD4BF"], primarySoft: ["#E2F4F2", "#10383A"], onPrimary: ["#FFFFFF", "#042F2E"], line: "#14B8A6" },
  purple: { primary: ["#6D28D9", "#A78BFA"], primarySoft: ["#EFE9FC", "#2A1F4A"], onPrimary: ["#FFFFFF", "#1E1240"], line: "#8B5CF6" },
  pink: { primary: ["#BE185D", "#F472B6"], primarySoft: ["#FCE7F1", "#4A1A33"], onPrimary: ["#FFFFFF", "#3D0A22"], line: "#EC4899" },
  orange: { primary: ["#B54708", "#FB923C"], primarySoft: ["#FDEEE3", "#4A2712"], onPrimary: ["#FFFFFF", "#3A1A05"], line: "#F97316" },
} satisfies Record<string, { primary: Pair; primarySoft: Pair; onPrimary: Pair; line: string }>;
export type Accent = keyof typeof ACCENTS;
export const isAccent = (v: string | undefined): v is Accent => !!v && v in ACCENTS;

const build = () =>
  Object.fromEntries(Object.entries(palette).map(([k, [light, dark]]) => [k, Platform.OS === "ios" ? DynamicColorIOS({ light, dark }) : light])) as Record<Name, ColorValue>;

/** Se modifica en su lugar al cambiar el color principal: quien lo importó ve los valores nuevos en su siguiente render. */
export const colors = build();

/** Color de un saldo: verde si es positivo, rojo si es negativo, normal en cero. */
export const signColor = (v: number) => (v < 0 ? colors.expense : v > 0 ? colors.income : colors.text);

/** Cambia el color principal. Las pantallas lo toman al volver a pintarse (la raíz las vuelve a montar). */
export function applyAccent(accent: Accent) {
  const a = ACCENTS[accent];
  Object.assign(palette, { primary: a.primary, primarySoft: a.primarySoft, onPrimary: a.onPrimary });
  Object.assign(colors, build());
  lines.primary = a.line;
}

/** Versión en texto (para mezclar con transparencia, p. ej. `${hex}22`): la del tema claro u oscuro. */
export const hex = (name: Name, dark: boolean) => palette[name][dark ? 1 : 0];
