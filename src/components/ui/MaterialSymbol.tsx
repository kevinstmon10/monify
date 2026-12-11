import Box from "@mui/material/Box";

/**
 * Icono de Material Symbols (Google) por nombre, p. ej. "sports_esports".
 * Se dibuja con la fuente "Material Symbols Rounded" cargada en el layout raíz.
 */
export function MaterialSymbol({ name, size = 24, filled = true }: { name: string; size?: number; filled?: boolean }) {
  return (
    <Box
      component="span"
      aria-hidden
      translate="no"
      sx={{
        fontFamily: "'Material Symbols Rounded'",
        fontWeight: "normal",
        fontStyle: "normal",
        fontSize: size,
        width: size,
        height: size,
        lineHeight: 1,
        display: "inline-block",
        overflow: "hidden",
        letterSpacing: "normal",
        textTransform: "none",
        whiteSpace: "nowrap",
        wordWrap: "normal",
        direction: "ltr",
        userSelect: "none",
        WebkitFontSmoothing: "antialiased",
        fontFeatureSettings: "'liga'",
        fontVariationSettings: `'FILL' ${filled ? 1 : 0}`,
      }}
    >
      {name}
    </Box>
  );
}
