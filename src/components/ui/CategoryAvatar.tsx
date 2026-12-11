import Box from "@mui/material/Box";
import { iconSymbol } from "@core/defaults";
import type { Category } from "@core/types/finance";
import { MaterialSymbol } from "./MaterialSymbol";

/** Círculo con el icono de la categoría sobre un fondo tenue de su color. */
export function CategoryAvatar({
  category,
  transfer,
  size = 40,
}: {
  category?: Pick<Category, "icon" | "color">;
  transfer?: boolean;
  size?: number;
}) {
  const name = transfer ? "swap_horiz" : iconSymbol(category?.icon);
  const color = transfer ? "var(--mui-palette-text-secondary)" : (category?.color ?? "#64748B");
  return (
    <Box
      aria-hidden
      sx={{
        width: size,
        height: size,
        borderRadius: "50%",
        display: "grid",
        placeItems: "center",
        flexShrink: 0,
        color,
        bgcolor: `color-mix(in srgb, ${color} 14%, transparent)`,
      }}
    >
      <MaterialSymbol name={name} size={Math.round(size * 0.55)} />
    </Box>
  );
}
