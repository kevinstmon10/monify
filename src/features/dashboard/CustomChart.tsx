"use client";

import { useMemo } from "react";
import { CATEGORY_COLORS } from "@core/defaults";
import type { CustomChartConfig } from "@core/types/dashboard";
import { computeCustomChart, type ChartPoint } from "@core/utils/charts";
import { fromMinorUnits } from "@core/utils/money";
import { currencySymbol, moneyAxis, PLOT_THEME, PlotlyChart, type PlotData, type PlotLayout } from "@/components/charts/PlotlyChart";
import { EmptyState } from "@/components/ui/EmptyState";
import { useFinance } from "@/features/data/FinanceDataProvider";
import { usePreferences } from "@/features/preferences/PreferencesProvider";
import { capitalize } from "@/lib/text";
import { useIsDark, VIZ } from "@/theme/useIsDark";

/** Máximo de porciones en dona o mapa; el resto se agrupa en "Otras" (nunca un color generado). */
const MAX_SLICES = 7;
const OTHERS_COLOR = "#64748B";
/** Barras horizontales: como mucho 10 filas. */
const MAX_ROWS = 10;

/** Transparencia para rellenos de área. */
const withAlpha = (hex: string, a: number) => {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${a})`;
};

/** Dibuja una gráfica personalizada con Plotly según su configuración. */
export function CustomChart({ config, height = 260 }: { config: CustomChartConfig; height?: number }) {
  const { t, locale } = usePreferences();
  const { transactions, categories, categoryById, accountById, money, currency, numLocale } = useFinance();
  const dark = useIsDark();
  const viz = VIZ[dark ? "dark" : "light"];
  const theme = PLOT_THEME[dark ? "dark" : "light"];

  const points = useMemo(
    () =>
      computeCustomChart(config, transactions, {
        categories,
        categoryById,
        accountById,
        uncategorized: t("common.noCategory"),
      }),
    [config, transactions, categories, categoryById, accountById, t],
  );

  const labelOf = useMemo(() => {
    const monthShort = new Intl.DateTimeFormat(locale, { month: "short" });
    const monthLong = new Intl.DateTimeFormat(locale, { month: "long", year: "numeric" });
    const day = new Intl.DateTimeFormat(locale, { day: "numeric", month: "short" });
    const weekday = new Intl.DateTimeFormat(locale, { weekday: "short" });
    const weekdayLong = new Intl.DateTimeFormat(locale, { weekday: "long" });
    const monday = new Date(2024, 0, 1); // lunes
    return (p: ChartPoint, long = false): string => {
      if (p.label !== undefined) return p.label;
      switch (config.groupBy) {
        case "month":
          return capitalize((long ? monthLong : monthShort).format(p.time!));
        case "day":
          return day.format(p.time!);
        case "weekday":
          return capitalize((long ? weekdayLong : weekday).format(new Date(monday.getFullYear(), 0, 1 + p.time!)));
        default:
          return p.key;
      }
    };
  }, [config.groupBy, locale]);

  const plot = useMemo((): { data: PlotData[]; layout: PlotLayout; height: number } | null => {
    if (points.length === 0 || points.every((p) => p.value === 0)) return null;
    const color = config.metric === "income" ? viz.income : config.metric === "expense" ? viz.expense : theme.accent;
    const axis = moneyAxis(currencySymbol(numLocale, currency));
    const hover = "<b>%{customdata[0]}</b><br>%{customdata[1]}<extra></extra>";
    const custom = (ps: ChartPoint[]) => ps.map((p) => [labelOf(p, true), money(p.value)]);

    // Proporciones: dona y mapa de árbol (top 7 + "Otras").
    if (config.chart === "pie" || config.chart === "treemap") {
      const positive = points.filter((p) => p.value > 0);
      const top = positive.slice(0, MAX_SLICES);
      const rest = positive.slice(MAX_SLICES).reduce((s, p) => s + p.value, 0);
      const labels = top.map((p) => labelOf(p));
      const values = top.map((p) => fromMinorUnits(p.value));
      // Categorías: su propio color; cuentas: paleta categórica en orden fijo.
      const colors = top.map((p, i) => p.color ?? CATEGORY_COLORS[i % (CATEGORY_COLORS.length - 1)]);
      const customdata = top.map((p) => [labelOf(p, true), money(p.value)]);
      if (rest > 0) {
        labels.push(t("dashboard.others"));
        values.push(fromMinorUnits(rest));
        colors.push(OTHERS_COLOR);
        customdata.push([t("dashboard.others"), money(rest)]);
      }
      const total = positive.reduce((s, p) => s + p.value, 0);

      if (config.chart === "pie") {
        return {
          height,
          data: [
            {
              type: "pie",
              labels,
              values,
              customdata,
              hole: 0.62,
              sort: false,
              direction: "clockwise",
              textinfo: "none",
              marker: { colors, line: { color: theme.paper, width: 2 } },
              hovertemplate: "<b>%{customdata[0]}</b><br>%{customdata[1]} · %{percent}<extra></extra>",
            },
          ],
          layout: {
            showlegend: true,
            legend: { orientation: "v", x: 1, xanchor: "left", y: 0.5, yanchor: "middle" },
            margin: { l: 8, r: 8, t: 8, b: 8 },
            annotations: [
              { text: `<b>${money(total)}</b>`, showarrow: false, font: { size: 15, color: theme.text }, x: 0.5, y: 0.53, xref: "paper", yref: "paper", xanchor: "center" },
              { text: t("charts.total"), showarrow: false, font: { size: 11, color: theme.muted }, x: 0.5, y: 0.43, xref: "paper", yref: "paper", xanchor: "center" },
            ],
          },
        };
      }
      return {
        height,
        data: [
          {
            type: "treemap",
            labels,
            parents: labels.map(() => ""),
            values,
            customdata,
            branchvalues: "total",
            sort: true,
            marker: { colors, line: { color: theme.paper, width: 3 }, cornerradius: 6 },
            textinfo: "label+percent root",
            texttemplate: "<b>%{label}</b><br>%{customdata[1]}",
            textfont: { size: 13 }, // Plotly elige texto claro u oscuro según el color de fondo.
            hovertemplate: "<b>%{customdata[0]}</b><br>%{customdata[1]} · %{percentRoot:.0%}<extra></extra>",
            tiling: { pad: 2 },
            pathbar: { visible: false },
          },
        ],
        layout: { margin: { l: 0, r: 0, t: 0, b: 0 } },
      };
    }

    const isTime = config.groupBy === "month" || config.groupBy === "day" || config.groupBy === "weekday";

    // Barras horizontales ordenadas para categorías y cuentas.
    if (!isTime) {
      const rows = points.slice(0, MAX_ROWS).reverse(); // la mayor arriba
      const h = Math.max(height, rows.length * 34 + 24);
      return {
        height: h,
        data: [
          {
            type: "bar",
            orientation: "h",
            y: rows.map((p) => labelOf(p)),
            x: rows.map((p) => fromMinorUnits(p.value)),
            customdata: custom(rows),
            marker: { color: rows.map((p) => (p.value < 0 ? theme.neg : color)), cornerradius: 4 },
            hovertemplate: hover,
          },
        ],
        layout: { xaxis: { ...axis, showgrid: true }, yaxis: { showgrid: false, tickfont: { color: theme.text, size: 12 } }, bargap: 0.3, showlegend: false },
      };
    }

    const x = points.map((p) => labelOf(p));

    if (config.chart === "waterfall") {
      const total = points.reduce((s, p) => s + p.value, 0);
      return {
        height,
        data: [
          {
            type: "waterfall",
            x: [...x, t("charts.total")],
            y: [...points.map((p) => fromMinorUnits(p.value)), fromMinorUnits(total)],
            measure: [...points.map(() => "relative"), "total"],
            customdata: [...custom(points), [t("charts.total"), money(total)]],
            increasing: { marker: { color: theme.pos } },
            decreasing: { marker: { color: theme.neg } },
            totals: { marker: { color: theme.gold } }, // total en dorado: distinto de las subidas en verde
            connector: { line: { color: theme.neutral, width: 1, dash: "dot" } },
            hovertemplate: hover,
          },
        ],
        layout: { yaxis: axis, showlegend: false },
      };
    }

    if (config.chart === "line" || config.chart === "area") {
      return {
        height,
        data: [
          {
            type: "scatter",
            mode: points.length <= 12 ? "lines+markers" : "lines",
            x,
            y: points.map((p) => fromMinorUnits(p.value)),
            customdata: custom(points),
            line: { color, width: 2.5, shape: "spline", smoothing: 0.6 },
            marker: { size: 8, color, line: { color: theme.paper, width: 2 } },
            fill: config.chart === "area" ? "tozeroy" : "none",
            fillcolor: withAlpha(color, dark ? 0.22 : 0.14),
            hovertemplate: hover,
          },
        ],
        layout: { yaxis: axis, showlegend: false, hovermode: "x" },
      };
    }

    return {
      height,
      data: [
        {
          type: "bar",
          x,
          y: points.map((p) => fromMinorUnits(p.value)),
          customdata: custom(points),
          marker: { color: points.map((p) => (p.value < 0 ? theme.neg : color)), cornerradius: 4 },
          hovertemplate: hover,
        },
      ],
      layout: { yaxis: axis, showlegend: false, bargap: points.length > 20 ? 0.2 : 0.4 },
    };
  }, [points, config.chart, config.groupBy, config.metric, viz, theme, dark, labelOf, money, currency, numLocale, height, t]);

  if (!plot) return <EmptyState title={t("charts.noData")} />;
  return <PlotlyChart data={plot.data} layout={plot.layout} height={plot.height} ariaLabel={config.title} />;
}
