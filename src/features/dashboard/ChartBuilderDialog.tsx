"use client";

import Box from "@mui/material/Box";
import MenuItem from "@mui/material/MenuItem";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import ToggleButton from "@mui/material/ToggleButton";
import ToggleButtonGroup from "@mui/material/ToggleButtonGroup";
import Typography from "@mui/material/Typography";
import { useEffect, useState } from "react";
import type { ChartGroupBy, ChartKind, ChartMetric, ChartPeriod, CustomChartConfig } from "@core/types/dashboard";
import { chartKindsFor } from "@core/utils/charts";
import { categoryMenuItems } from "@/components/ui/categoryMenuItems";
import { FormDialog } from "@/components/ui/FormDialog";
import { MaterialSymbol } from "@/components/ui/MaterialSymbol";
import { useFinance } from "@/features/data/FinanceDataProvider";
import { usePreferences } from "@/features/preferences/PreferencesProvider";
import { CustomChart } from "./CustomChart";

const METRICS: ChartMetric[] = ["expense", "income", "net"];
const GROUPS: ChartGroupBy[] = ["category", "subcategory", "account", "month", "day", "weekday"];
const PERIODS: ChartPeriod[] = ["thisMonth", "lastMonth", "last3", "last6", "last12", "thisYear"];
const KIND_ICON: Record<ChartKind, string> = {
  bar: "bar_chart",
  line: "show_chart",
  area: "area_chart",
  pie: "donut_large",
  treemap: "space_dashboard",
  waterfall: "waterfall_chart",
};

const EMPTY: CustomChartConfig = { title: "", metric: "expense", groupBy: "category", chart: "pie", period: "thisMonth" };

/** Crea o edita una gráfica personalizada, con vista previa en vivo. */
export function ChartBuilderDialog({
  open,
  initial,
  onClose,
  onSave,
}: {
  open: boolean;
  initial?: CustomChartConfig;
  onClose: () => void;
  onSave: (config: CustomChartConfig) => void;
}) {
  const { t } = usePreferences();
  const { categoryTree, accounts } = useFinance();
  const [cfg, setCfg] = useState<CustomChartConfig>(initial ?? EMPTY);

  useEffect(() => {
    if (open) setCfg(initial ?? EMPTY);
  }, [open, initial]);

  // Título sugerido mientras el usuario no escriba uno propio.
  const autoTitle = t("charts.autoTitle", {
    metric: t(`charts.metric.${cfg.metric}`),
    group: t(`charts.groupBy.${cfg.groupBy}`).toLowerCase(),
  });
  const title = cfg.title.trim() || autoTitle;

  const kinds = chartKindsFor(cfg.groupBy, cfg.metric);
  const set = (patch: Partial<CustomChartConfig>) =>
    setCfg((prev) => {
      const next = { ...prev, ...patch };
      // Si el tipo de gráfica deja de ser válido, se elige el primero disponible.
      const valid = chartKindsFor(next.groupBy, next.metric);
      if (!valid.includes(next.chart)) next.chart = valid[0];
      return next;
    });

  return (
    <FormDialog
      open={open}
      maxWidth="md"
      title={initial ? t("charts.edit") : t("charts.create")}
      saving={false}
      onClose={onClose}
      onSubmit={() => onSave({ ...cfg, title })}
    >
      <Box sx={{ display: "grid", gap: 3, gridTemplateColumns: { xs: "1fr", md: "320px 1fr" }, alignItems: "start" }}>
        <Stack spacing={2.5}>
          <TextField
            label={t("charts.title")}
            value={cfg.title}
            placeholder={autoTitle}
            onChange={(e) => set({ title: e.target.value })}
            fullWidth
            size="medium"
            slotProps={{ inputLabel: { shrink: true } }}
          />

          <Field label={t("charts.measure")}>
            <ToggleButtonGroup exclusive fullWidth size="small" value={cfg.metric} onChange={(_, v) => v && set({ metric: v })}>
              {METRICS.map((m) => (
                <ToggleButton key={m} value={m} sx={{ minHeight: 40 }}>
                  {t(`charts.metric.${m}`)}
                </ToggleButton>
              ))}
            </ToggleButtonGroup>
          </Field>

          <TextField
            select
            label={t("charts.groupByLabel")}
            value={cfg.groupBy}
            onChange={(e) => set({ groupBy: e.target.value as ChartGroupBy })}
            fullWidth
            size="medium"
          >
            {GROUPS.map((g) => (
              <MenuItem key={g} value={g}>
                {t(`charts.groupBy.${g}`)}
              </MenuItem>
            ))}
          </TextField>

          <Field label={t("charts.type")}>
            <ToggleButtonGroup
              exclusive
              size="small"
              value={cfg.chart}
              onChange={(_, v) => v && set({ chart: v })}
              sx={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(96px, 1fr))", gap: 1, "& .MuiToggleButton-root": { border: 1, borderColor: "divider", borderRadius: "10px !important", m: "0 !important" } }}
            >
              {kinds.map((k) => (
                <ToggleButton key={k} value={k} sx={{ minHeight: 40, gap: 1 }}>
                  <MaterialSymbol name={KIND_ICON[k]} size={20} filled={false} />
                  {t(`charts.kind.${k}`)}
                </ToggleButton>
              ))}
            </ToggleButtonGroup>
          </Field>

          <TextField
            select
            label={t("charts.period")}
            value={cfg.period}
            onChange={(e) => set({ period: e.target.value as ChartPeriod })}
            fullWidth
            size="medium"
          >
            {PERIODS.map((p) => (
              <MenuItem key={p} value={p}>
                {t(`charts.period.${p}`)}
              </MenuItem>
            ))}
          </TextField>

          <TextField
            select
            label={t("charts.filterCategory")}
            value={cfg.categoryId ?? ""}
            onChange={(e) => set({ categoryId: e.target.value || undefined })}
            fullWidth
            size="medium"
            slotProps={{ select: { displayEmpty: true }, inputLabel: { shrink: true } }}
          >
            <MenuItem value="">{t("common.allF")}</MenuItem>
            {categoryMenuItems(categoryTree, { avatars: false })}
          </TextField>

          <TextField
            select
            label={t("charts.filterAccount")}
            value={cfg.accountId ?? ""}
            onChange={(e) => set({ accountId: e.target.value || undefined })}
            fullWidth
            size="medium"
            slotProps={{ select: { displayEmpty: true }, inputLabel: { shrink: true } }}
          >
            <MenuItem value="">{t("common.allF")}</MenuItem>
            {accounts.map((a) => (
              <MenuItem key={a.id} value={a.id}>
                {a.name}
              </MenuItem>
            ))}
          </TextField>
        </Stack>

        <Box
          sx={{ border: 1, borderColor: "divider", borderRadius: 3, p: 2.5, minWidth: 0, position: { md: "sticky" }, top: 0 }}
          aria-label={t("charts.preview")}
        >
          <Typography variant="overline" color="text.secondary">
            {t("charts.preview")}
          </Typography>
          <Typography variant="h2" sx={{ mb: 1 }}>
            {title}
          </Typography>
          <CustomChart config={cfg} height={240} />
        </Box>
      </Box>
    </FormDialog>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <fieldset style={{ border: 0, padding: 0, margin: 0, minWidth: 0 }}>
      <Typography component="legend" variant="subtitle2" color="text.secondary" sx={{ mb: 1 }}>
        {label}
      </Typography>
      {children}
    </fieldset>
  );
}
