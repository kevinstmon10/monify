"use client";

import BarChartRounded from "@mui/icons-material/BarChartRounded";
import TableRowsRounded from "@mui/icons-material/TableRowsRounded";
import Box from "@mui/material/Box";
import Card from "@mui/material/Card";
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableHead from "@mui/material/TableHead";
import TableRow from "@mui/material/TableRow";
import ToggleButton from "@mui/material/ToggleButton";
import ToggleButtonGroup from "@mui/material/ToggleButtonGroup";
import Typography from "@mui/material/Typography";
import { useMemo, useState } from "react";
import type { Transaction } from "@core/types/finance";
import { fromMinorUnits, monthlyTotals } from "@core/utils/money";
import { currencySymbol, moneyAxis, PlotlyChart } from "@/components/charts/PlotlyChart";
import { useFinance } from "@/features/data/FinanceDataProvider";
import { usePreferences } from "@/features/preferences/PreferencesProvider";
import { capitalize } from "@/lib/text";
import { useIsDark, VIZ } from "@/theme/useIsDark";

/** Ingresos vs gastos de los últimos 6 meses: barras agrupadas con leyenda, tooltip y vista de tabla. */
export function MonthlyTrend({ transactions }: { transactions: Transaction[] }) {
  const { t, locale } = usePreferences();
  const { money, currency, numLocale } = useFinance();
  const colors = VIZ[useIsDark() ? "dark" : "light"];
  const [view, setView] = useState<"chart" | "table">("chart");

  const data = monthlyTotals(transactions, 6);
  const monthFmt = new Intl.DateTimeFormat(locale, { month: "short" });
  const longFmt = new Intl.DateTimeFormat(locale, { month: "long", year: "numeric" });

  const plot = useMemo(() => {
    const x = data.map((d) => capitalize(monthFmt.format(d.month)));
    const long = data.map((d) => capitalize(longFmt.format(d.month)));
    const series = (name: string, key: "income" | "expense", color: string) => ({
      type: "bar",
      name,
      x,
      y: data.map((d) => fromMinorUnits(d[key])),
      customdata: data.map((d, i) => [long[i], money(d[key])]),
      marker: { color, cornerradius: 4 },
      hovertemplate: `<b>%{customdata[0]}</b><br>${name}: %{customdata[1]}<extra></extra>`,
    });
    return {
      data: [series(t("dashboard.income"), "income", colors.income), series(t("dashboard.expenses"), "expense", colors.expense)],
      layout: { barmode: "group", yaxis: moneyAxis(currencySymbol(numLocale, currency)), margin: { l: 8, r: 8, t: 36, b: 8 } },
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [transactions, locale, currency, numLocale, colors, t, money]);

  return (
    <Card component="section" aria-labelledby="trend-title" sx={{ p: 3 }}>
      <Box sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 2, mb: 1 }}>
        <Typography id="trend-title" variant="h2">
          {t("dashboard.trend")}
        </Typography>
        <ToggleButtonGroup size="small" exclusive value={view} onChange={(_, v) => v && setView(v)}>
          <ToggleButton value="chart" aria-label="Chart" sx={{ minWidth: 40 }}>
            <BarChartRounded fontSize="small" />
          </ToggleButton>
          <ToggleButton value="table" aria-label="Table" sx={{ minWidth: 40 }}>
            <TableRowsRounded fontSize="small" />
          </ToggleButton>
        </ToggleButtonGroup>
      </Box>

      {view === "chart" ? (
        <PlotlyChart
          ariaLabel={t("dashboard.trend")}
          height={260}
          data={plot.data}
          layout={plot.layout}
        />
      ) : (
        <Table size="small" sx={{ mt: 1 }}>
          <TableHead>
            <TableRow>
              <TableCell />
              <TableCell align="right">{t("dashboard.income")}</TableCell>
              <TableCell align="right">{t("dashboard.expenses")}</TableCell>
              <TableCell align="right">{t("dashboard.balance")}</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {data.map((d) => (
              <TableRow key={d.month}>
                <TableCell>{capitalize(longFmt.format(d.month))}</TableCell>
                <TableCell align="right">{money(d.income)}</TableCell>
                <TableCell align="right">{money(d.expense)}</TableCell>
                <TableCell align="right" sx={{ fontWeight: 500 }}>
                  {money(d.income - d.expense)}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </Card>
  );
}
