"use client";

import Box from "@mui/material/Box";
import Skeleton from "@mui/material/Skeleton";
import { useEffect, useRef, useState } from "react";
import { useIsDark } from "@/theme/useIsDark";

/* eslint-disable @typescript-eslint/no-explicit-any */
export type PlotData = Record<string, any>;
export type PlotLayout = Record<string, any>;

/** Colores del tema para ejes, cuadrícula y tooltip (mismos valores que theme.ts). */
export const PLOT_THEME = {
  light: { text: "#0F172A", muted: "#475569", grid: "#E2E8E5", paper: "#FFFFFF", hoverBg: "#0F172A", hoverText: "#F8FAFC", pos: "#007A55", neg: "#B91C1C", accent: "#007A55", gold: "#F0B010", neutral: "#94A3B8" },
  dark: { text: "#E2E8F0", muted: "#9FB3AB", grid: "#1F302A", paper: "#13211D", hoverBg: "#E2E8F0", hoverText: "#0C1714", pos: "#34D399", neg: "#F87171", accent: "#34D399", gold: "#FBBF24", neutral: "#64748B" },
} as const;

type PlotlyModule = typeof import("plotly.js-dist-min").default;
let plotlyPromise: Promise<PlotlyModule> | null = null;
/** Plotly pesa ~1 MB: se descarga una sola vez y solo cuando hay una gráfica en pantalla. */
function loadPlotly(): Promise<PlotlyModule> {
  plotlyPromise ??= import("plotly.js-dist-min").then((m) => m.default);
  return plotlyPromise;
}

/**
 * Gráfica Plotly con el estilo de Monify: fondo transparente, cuadrícula punteada,
 * tooltip con el color del tema, sin barra de herramientas y adaptable al ancho.
 */
export function PlotlyChart({
  data,
  layout,
  height = 260,
  ariaLabel,
}: {
  data: PlotData[];
  layout?: PlotLayout;
  height?: number;
  ariaLabel: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);
  const dark = useIsDark();

  useEffect(() => {
    let cancelled = false;
    const el = ref.current;
    if (!el) return;
    const c = PLOT_THEME[dark ? "dark" : "light"];
    const axis = {
      gridcolor: c.grid,
      griddash: "dot",
      zeroline: false,
      showline: false,
      ticks: "",
      tickfont: { color: c.muted, size: 11 },
      automargin: true,
      fixedrange: true,
    };
    const base: PlotLayout = {
      height,
      autosize: true,
      margin: { l: 8, r: 8, t: 8, b: 8, pad: 4 },
      paper_bgcolor: "rgba(0,0,0,0)",
      plot_bgcolor: "rgba(0,0,0,0)",
      font: { family: "var(--font-inter), Inter, system-ui, sans-serif", color: c.text, size: 12 },
      hoverlabel: { bgcolor: c.hoverBg, bordercolor: c.hoverBg, font: { color: c.hoverText, size: 12 } },
      legend: { orientation: "h", x: 0, y: 1.12, xanchor: "left", font: { color: c.muted, size: 12 }, itemclick: false, itemdoubleclick: false },
      // Solo líneas horizontales por defecto: las verticales compiten con las barras.
      xaxis: { ...axis, showgrid: false, ...(layout?.xaxis ?? {}) },
      yaxis: { ...axis, ...(layout?.yaxis ?? {}) },
      separators: ".,",
      bargap: 0.35,
      bargroupgap: 0.12,
    };
    const { xaxis: _x, yaxis: _y, ...rest } = layout ?? {};
    loadPlotly().then((Plotly) => {
      if (cancelled || !ref.current) return;
      void Plotly.react(ref.current, data, { ...base, ...rest }, { displayModeBar: false, responsive: true, locale: "es" }).then(() => {
        if (!cancelled) setReady(true);
      });
    });
    return () => {
      cancelled = true;
    };
  }, [data, layout, height, dark]);

  // Se ajusta al ancho de su contenedor (p. ej. al estirar un elemento del panel), no solo de la ventana.
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    let frame = 0;
    const ro = new ResizeObserver(() => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        if (el.querySelector(".main-svg")) void loadPlotly().then((Plotly) => Plotly.Plots.resize(el));
      });
    });
    ro.observe(el);
    return () => {
      cancelAnimationFrame(frame);
      ro.disconnect();
    };
  }, []);

  useEffect(() => {
    const el = ref.current;
    return () => {
      if (el) void loadPlotly().then((Plotly) => Plotly.purge(el));
    };
  }, []);

  return (
    <Box role="img" aria-label={ariaLabel} sx={{ position: "relative", width: "100%", height }}>
      {!ready && <Skeleton variant="rounded" height={height} sx={{ position: "absolute", inset: 0 }} />}
      <Box ref={ref} sx={{ width: "100%", height, "& .hoverlayer .hovertext path": { strokeWidth: 0 } }} />
    </Box>
  );
}

/** Símbolo de la moneda ("$", "€"...) para prefijar los ejes. */
export function currencySymbol(numLocale: string, currency: string): string {
  return (
    new Intl.NumberFormat(numLocale, { style: "currency", currency }).formatToParts(0).find((p) => p.type === "currency")?.value ?? ""
  );
}

/** Ejes en formato compacto con símbolo de moneda: $5k, $1.2M. */
export function moneyAxis(symbol: string): PlotLayout {
  return { tickprefix: symbol, tickformat: "~s", separatethousands: true };
}
