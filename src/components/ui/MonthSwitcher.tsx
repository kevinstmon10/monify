"use client";

import ChevronLeftRounded from "@mui/icons-material/ChevronLeftRounded";
import ChevronRightRounded from "@mui/icons-material/ChevronRightRounded";
import Box from "@mui/material/Box";
import IconButton from "@mui/material/IconButton";
import Typography from "@mui/material/Typography";
import type { Millis } from "@core/types/finance";
import { addMonths, startOfMonth } from "@core/utils/dates";
import { usePreferences } from "@/features/preferences/PreferencesProvider";
import { capitalize } from "@/lib/text";

export function MonthSwitcher({ value, onChange }: { value: Millis; onChange: (m: Millis) => void }) {
  const { t, locale } = usePreferences();
  const isCurrent = startOfMonth(value) >= startOfMonth(Date.now());
  const label = capitalize(new Intl.DateTimeFormat(locale, { month: "long", year: "numeric" }).format(value));
  return (
    <Box sx={{ display: "flex", alignItems: "center", gap: 0.5 }}>
      <IconButton aria-label={t("common.previousMonth")} onClick={() => onChange(addMonths(value, -1))}>
        <ChevronLeftRounded />
      </IconButton>
      <Typography sx={{ minWidth: 150, textAlign: "center", fontWeight: 500 }} aria-live="polite">
        {label}
      </Typography>
      <IconButton aria-label={t("common.nextMonth")} onClick={() => onChange(addMonths(value, 1))} disabled={isCurrent}>
        <ChevronRightRounded />
      </IconButton>
    </Box>
  );
}
