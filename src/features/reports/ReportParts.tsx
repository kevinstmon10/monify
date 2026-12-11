"use client";

import TrendingDownRounded from "@mui/icons-material/TrendingDownRounded";
import TrendingFlatRounded from "@mui/icons-material/TrendingFlatRounded";
import TrendingUpRounded from "@mui/icons-material/TrendingUpRounded";
import Box from "@mui/material/Box";
import Card from "@mui/material/Card";
import Typography from "@mui/material/Typography";
import { useMemo } from "react";
import { fromMinorUnits } from "@core/utils/money";
import { monthEndProjection, netWorthSeries } from "@core/utils/reports";
import { currencySymbol, moneyAxis, PLOT_THEME, PlotlyChart } from "@/components/charts/PlotlyChart";
import { useFinance } from "@/features/data/FinanceDataProvider";
import { usePreferences } from "@/features/preferences/PreferencesProvider";
import { capitalize } from "@/lib/text";
import { useIsDark } from "@/theme/useIsDark";

/** Variación porcentual con flecha. `goodWhenUp` decide el color (ingresos: subir es bueno; gastos: bajar). */
export function DeltaChip({ current, previous, goodWhenUp }: { current: number; previous: number; goodWhenUp: boolean }) {
  const { t } = usePreferences();
  if (previous === 0 && current === 0) return null;
  const pct = previous === 0 ? null : Math.round(((current - previous) / Math.abs(previous)) * 100);
  const up = current > previous;
  const flat = pct === 0;
  const good = flat ? null : up === goodWhenUp;
  const Icon = flat ? TrendingFlatRounded : up ? TrendingUpRounded : TrendingDownRounded;
  return (
    <Box
      component="span"
      sx={{
        display: "inline-flex",
        alignItems: "center",
        gap: 0.5,
        fontSize: 13,
        fontWeight: 600,
        color: good === null ? "text.secondary" : good ? "success.main" : "error.main",
      }}
    >
      <Icon sx={{ fontSize: 18 }} aria-hidden />
      {pct === null ? t("reports.new") : `${pct > 0 ? "+" : ""}${pct}%`}
      <Box component="span" sx={{ color: "text.secondary", fontWeight: 400 }}>
        {t("reports.vsPrev")}
      </Box>
    </Box>
  );
}

/** Patrimonio: suma de saldos al cierre de cada mes. */
export function NetWorthChart({ months = 12, height = 260 }: { months?: number; height?: number }) {
  const { t, locale } = usePreferences();
  const { accounts, transactions, money, currency, numLocale } = useFinance();
  const dark = useIsDark();
  const theme = PLOT_THEME[dark ? "dark" : "light"];
  const series = useMemo(() => netWorthSeries(accounts, transactions, months), [accounts, transactions, months]);
  const fmt = new Intl.DateTimeFormat(locale, { month: "short", year: "2-digit" });
  const long = new Intl.DateTimeFormat(locale, { month: "long", year: "numeric" });
  const hasDebts = series.some((p) => p.debts > 0);

  const data = [
    {
      type: "scatter",
      mode: "lines+markers",
      name: t("reports.netWorth"),
      x: series.map((p) => capitalize(fmt.format(p.month))),
      y: series.map((p) => fromMinorUnits(p.total)),
      customdata: series.map((p) => [capitalize(long.format(p.month)), money(p.total), money(p.assets), money(p.debts)]),
      line: { color: theme.accent, width: 2.5, shape: "spline", smoothing: 0.5 },
      marker: { size: 7, color: theme.accent, line: { color: theme.paper, width: 2 } },
      fill: "tozeroy",
      fillcolor: dark ? "rgba(52,211,153,0.15)" : "rgba(0,122,85,0.10)",
      hovertemplate: hasDebts
        ? `<b>%{customdata[0]}</b><br>${t("reports.netWorth")}: %{customdata[1]}<br>${t("reports.assets")}: %{customdata[2]}<br>${t("reports.debts")}: %{customdata[3]}<extra></extra>`
        : `<b>%{customdata[0]}</b><br>%{customdata[1]}<extra></extra>`,
    },
  ];
  return (
    <PlotlyChart
      ariaLabel={t("reports.netWorth")}
      height={height}
      data={data}
      layout={{ yaxis: moneyAxis(currencySymbol(numLocale, currency)), showlegend: false, hovermode: "closest" }}
    />
  );
}

/** Proyección al cierre del mes al ritmo actual. */
export function ProjectionSummary({ compact = false }: { compact?: boolean }) {
  const { t } = usePreferences();
  const { accounts, transactions, recurring, money } = useFinance();
  const p = useMemo(() => monthEndProjection(accounts, transactions, recurring), [accounts, transactions, recurring]);
  const sign = (n: number) => `${n < 0 ? "−" : ""}${money(Math.abs(n))}`;
  const rows: [string, string, string?][] = [
    [t("reports.balanceNow"), sign(p.balanceNow)],
    ...(p.recurringIncome ? ([[t("reports.recurringIncome"), `+${money(p.recurringIncome)}`, "success.main"]] as [string, string, string][]) : []),
    ...(p.recurringExpense ? ([[t("reports.recurringExpense"), `−${money(p.recurringExpense)}`]] as [string, string][]) : []),
    [t("reports.variableExpense", { days: p.daysLeft }), `−${money(p.variableExpense)}`],
  ];
  return (
    <Box>
      <Typography variant="body2" color="text.secondary">
        {t("reports.projectedClose")}
      </Typography>
      <Typography sx={{ fontSize: compact ? "1.5rem" : "1.875rem", fontWeight: 700, letterSpacing: "-0.02em", color: p.projectedBalance < 0 ? "error.main" : "text.primary" }}>
        {sign(p.projectedBalance)}
      </Typography>
      <Typography variant="caption" color="text.secondary" component="p" sx={{ mb: 1.5 }}>
        {t("reports.projectedExpense", { amount: money(p.projectedExpense), soFar: money(p.expenseSoFar) })}
      </Typography>
      <Box component="dl" sx={{ m: 0, display: "grid", gridTemplateColumns: "1fr auto", rowGap: 0.75, columnGap: 2 }}>
        {rows.map(([label, value, color]) => (
          <Box key={label} sx={{ display: "contents" }}>
            <Typography component="dt" variant="body2" color="text.secondary">
              {label}
            </Typography>
            <Typography component="dd" variant="body2" sx={{ m: 0, textAlign: "right", fontWeight: 600, color }}>
              {value}
            </Typography>
          </Box>
        ))}
      </Box>
    </Box>
  );
}

export function StatCard({ label, value, color, children }: { label: string; value: string; color?: string; children?: React.ReactNode }) {
  return (
    <Card sx={{ p: 2.5 }}>
      <Typography variant="body2" color="text.secondary">
        {label}
      </Typography>
      <Typography sx={{ fontSize: "1.5rem", fontWeight: 700, letterSpacing: "-0.02em", color, my: 0.5 }}>{value}</Typography>
      {children}
    </Card>
  );
}
