"use client";

import SearchRounded from "@mui/icons-material/SearchRounded";
import Box from "@mui/material/Box";
import ButtonBase from "@mui/material/ButtonBase";
import InputAdornment from "@mui/material/InputAdornment";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import { useDeferredValue, useEffect, useMemo, useState } from "react";
import { CATEGORY_ICONS, iconSymbol } from "@core/defaults";
import { useT } from "@/features/preferences/PreferencesProvider";
import { MaterialSymbol } from "./MaterialSymbol";

/** Máximo de resultados dibujados a la vez (la lista completa tiene ~4.000 iconos). */
const MAX_RESULTS = 120;

const label = (name: string) => name.replace(/_/g, " ");

/**
 * Selector con todos los iconos de Material Symbols.
 * Sin búsqueda muestra los sugeridos; al escribir filtra el paquete completo por nombre (en inglés).
 */
export function IconPicker({
  value,
  color,
  onChange,
}: {
  value: string;
  color: string;
  onChange: (icon: string) => void;
}) {
  const t = useT();
  const [query, setQuery] = useState("");
  const deferredQuery = useDeferredValue(query);
  const [allNames, setAllNames] = useState<readonly string[] | null>(null);
  const selected = iconSymbol(value);

  // La lista completa (~50 KB) solo se descarga cuando se abre el selector.
  useEffect(() => {
    let alive = true;
    import("./materialSymbolNames").then((m) => alive && setAllNames(m.MATERIAL_SYMBOL_NAMES));
    return () => {
      alive = false;
    };
  }, []);

  const { icons, total } = useMemo(() => {
    const q = deferredQuery.trim().toLowerCase().replace(/[\s-]+/g, "_");
    if (!q) {
      const list = CATEGORY_ICONS.includes(selected) ? CATEGORY_ICONS : [selected, ...CATEGORY_ICONS];
      return { icons: list, total: list.length };
    }
    const all = allNames ?? CATEGORY_ICONS;
    // Primero los que empiezan por el texto buscado, luego los que lo contienen.
    const starts = all.filter((n) => n.startsWith(q));
    const contains = all.filter((n) => !n.startsWith(q) && n.includes(q));
    const matches = [...starts, ...contains];
    return { icons: matches.slice(0, MAX_RESULTS), total: matches.length };
  }, [deferredQuery, allNames, selected]);

  return (
    <fieldset style={{ border: 0, padding: 0, margin: 0, minWidth: 0 }}>
      <Typography component="legend" variant="subtitle2" color="text.secondary" sx={{ mb: 1 }}>
        {t("categories.icon")}
      </Typography>
      <TextField
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder={allNames ? t("icons.search", { count: allNames.length.toLocaleString() }) : t("icons.searchLabel")}
        size="small"
        fullWidth
        sx={{ mb: 1.5 }}
        slotProps={{
          htmlInput: { "aria-label": t("icons.searchLabel"), autoCapitalize: "none", autoCorrect: "off", spellCheck: false },
          input: {
            startAdornment: (
              <InputAdornment position="start">
                <SearchRounded fontSize="small" />
              </InputAdornment>
            ),
          },
        }}
      />
      <Typography variant="caption" color="text.secondary" sx={{ display: "block", mb: 1 }} aria-live="polite">
        {query.trim()
          ? total === 0
            ? t("icons.none")
            : total > MAX_RESULTS
              ? t("icons.showingOf", { shown: MAX_RESULTS, total })
              : t("icons.results", { count: total })
          : t("icons.suggested")}
      </Typography>
      <Box
        role="radiogroup"
        aria-label={t("categories.icon")}
        sx={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fill, minmax(44px, 1fr))",
          gap: 0.75,
          maxHeight: 240,
          overflowY: "auto",
          p: 0.25,
        }}
      >
        {icons.map((name) => {
          const isSelected = selected === name;
          return (
            <ButtonBase
              key={name}
              role="radio"
              aria-checked={isSelected}
              aria-label={label(name)}
              title={label(name)}
              onClick={() => onChange(name)}
              sx={{
                height: 44,
                borderRadius: 2,
                border: 1,
                borderColor: isSelected ? color : "divider",
                color: isSelected ? color : "text.secondary",
                bgcolor: isSelected ? `color-mix(in srgb, ${color} 12%, transparent)` : "transparent",
                "&:focus-visible": { outline: 2, outlineColor: "primary.main", outlineOffset: 2 },
              }}
            >
              <MaterialSymbol name={name} size={22} filled={isSelected} />
            </ButtonBase>
          );
        })}
      </Box>
    </fieldset>
  );
}
