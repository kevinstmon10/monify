import { useState, type ReactNode } from "react";
import { View, type ColorValue } from "react-native";
import { Text } from "./hiddenText";
import Svg, { Circle, G, Line, Path, Polyline, Rect, Text as SvgText } from "react-native-svg";
import { usePref } from "./prefs";
import { colors } from "./theme";
import { useDraw } from "./motion";

/** Montos cortos para ejes: 12.5k, 1.2M. Recibe centavos. A mano: Hermes ignora notation "compact" y devolvía "26.600". */
export function compact(minor: number): string {
  const v = minor / 100;
  const abs = Math.abs(v);
  const [n, unit] = abs >= 1e6 ? [v / 1e6, "M"] : abs >= 1e3 ? [v / 1e3, "k"] : [v, ""];
  // Punto decimal como en los montos ($26,600.00): "es" a secas daría "26,6k".
  return (unit ? String(Math.round(n * 10) / 10) : String(Math.round(n))) + unit;
}

function useWidth(): [number, (e: { nativeEvent: { layout: { width: number } } }) => void] {
  const [w, setW] = useState(0);
  return [w, (e) => setW(Math.round(e.nativeEvent.layout.width))];
}

export interface Series {
  name: string;
  color: ColorValue;
  values: number[];
  dashed?: boolean;
}

function Legend({ series }: { series: Series[] }) {
  if (series.length < 2) return null;
  return (
    <View style={{ flexDirection: "row", gap: 16, flexWrap: "wrap" }}>
      {series.map((s) => (
        <View key={s.name} style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
          <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: s.color, opacity: s.dashed ? 0.5 : 1 }} />
          <Text style={{ color: colors.muted, fontSize: 13 }}>{s.name}</Text>
        </View>
      ))}
    </View>
  );
}

const PAD = { top: 12, bottom: 22, left: 40, right: 8 };

/** Escala Y que incluye el 0 (admite negativos). */
function yScale(all: number[], h: number) {
  const max = Math.max(0, ...all);
  const min = Math.min(0, ...all);
  const span = max - min || 1;
  const inner = h - PAD.top - PAD.bottom;
  return { y: (v: number) => PAD.top + ((max - v) / span) * inner, max, min };
}

function Axis({ w, y, max, min, locale }: { w: number; y: (v: number) => number; max: number; min: number; locale: string }) {
  const ticks = min < 0 ? [max, 0, min] : [max, max / 2, 0];
  const hidden = usePref("hidden");
  return (
    <G>
      {ticks.map((v, i) => (
        <G key={i}>
          <Line x1={PAD.left} x2={w - PAD.right} y1={y(v)} y2={y(v)} stroke={colors.border} strokeWidth={1} />
          <SvgText x={PAD.left - 6} y={y(v) + 4} fontSize={11} fill={colors.faint} textAnchor="end">
            {hidden && v !== 0 ? "•••" : compact(v)}
          </SvgText>
        </G>
      ))}
    </G>
  );
}

function XLabels({ labels, x, h }: { labels: string[]; x: (i: number) => number; h: number }) {
  // Con muchas etiquetas solo se muestran algunas para que no se encimen.
  const every = Math.ceil(labels.length / 7);
  return (
    <G>
      {labels.map((l, i) =>
        i % every === 0 || i === labels.length - 1 ? (
          <SvgText key={i} x={x(i)} y={h - 6} fontSize={11} fill={colors.faint} textAnchor="middle">
            {l}
          </SvgText>
        ) : null,
      )}
    </G>
  );
}

/** Barras agrupadas (una barra por serie en cada etiqueta). */
export function BarChart({ labels, series, height = 200, locale = "es" }: { labels: string[]; series: Series[]; height?: number; locale?: string }) {
  const [w, onLayout] = useWidth();
  const { y, max, min } = yScale(series.flatMap((s) => s.values), height);
  const slot = labels.length ? (w - PAD.left - PAD.right) / labels.length : 0;
  const barW = Math.max(2, Math.min(22, (slot * 0.7) / series.length));
  const p = useDraw();
  return (
    <View style={{ gap: 8 }} onLayout={onLayout}>
      {w > 0 && (
        <Svg width={w} height={height}>
          <Axis w={w} y={y} max={max} min={min} locale={locale} />
          {series.map((s, si) =>
            s.values.map((v, i) => {
              const cx = PAD.left + slot * i + slot / 2;
              const x0 = cx - (barW * series.length) / 2 + si * barW;
              // Crecen desde la línea del 0.
              const top = Math.min(y(v * p), y(0));
              return <Rect key={`${si}-${i}`} x={x0} y={top} width={barW - 1} height={Math.max(1, Math.abs(y(v * p) - y(0)))} rx={3} fill={v < 0 ? colors.expense : s.color} />;
            }),
          )}
          <XLabels labels={labels} x={(i) => PAD.left + slot * i + slot / 2} h={height} />
        </Svg>
      )}
      <Legend series={series} />
    </View>
  );
}

/** Líneas (con área opcional bajo la primera serie). */
export function LineChart({ labels, series, height = 200, area, locale = "es" }: { labels: string[]; series: Series[]; height?: number; area?: boolean; locale?: string }) {
  const [w, onLayout] = useWidth();
  const { y, max, min } = yScale(series.flatMap((s) => s.values), height);
  const n = Math.max(...series.map((s) => s.values.length), labels.length);
  const x = (i: number) => PAD.left + (n <= 1 ? 0 : (i / (n - 1)) * (w - PAD.left - PAD.right));
  return (
    <View style={{ gap: 8 }} onLayout={onLayout}>
      {w > 0 && (
        <Svg width={w} height={height}>
          <Axis w={w} y={y} max={max} min={min} locale={locale} />
          {series.map((s, si) => {
            const pts = s.values.map((v, i) => `${x(i)},${y(v)}`);
            return (
              <G key={s.name}>
                {area && si === 0 && pts.length > 1 && (
                  <Path d={`M${x(0)},${y(0)} L${pts.join(" L")} L${x(s.values.length - 1)},${y(0)} Z`} fill={s.color} opacity={0.12} />
                )}
                <Polyline points={pts.join(" ")} fill="none" stroke={s.color} strokeWidth={2.5} strokeDasharray={s.dashed ? "5,4" : undefined} opacity={s.dashed ? 0.6 : 1} />
                {s.values.length === 1 && <Circle cx={x(0)} cy={y(s.values[0])} r={4} fill={s.color} />}
              </G>
            );
          })}
          <XLabels labels={labels} x={x} h={height} />
        </Svg>
      )}
      <Legend series={series} />
    </View>
  );
}

export interface Slice {
  key: string;
  label: string;
  value: number;
  color: ColorValue;
}

const PALETTE = ["#257DE0", "#F47230", "#00B894", "#F2A600", "#EE7FAC", "#008A17", "#6A4CE2", "#EC4647", "#64748B"];
export const sliceColor = (i: number, own?: string) => own ?? PALETTE[i % PALETTE.length];

/** Dona con leyenda (valores positivos). */
export function Donut({ slices, money, centerLabel, size = 180 }: { slices: Slice[]; money: (m: number) => string; centerLabel?: string; size?: number }) {
  const total = slices.reduce((s, x) => s + Math.max(0, x.value), 0);
  const r = size / 2 - 14;
  const c = 2 * Math.PI * r;
  // En media fila no cabe el monto de cada rebanada: solo nombre y porcentaje.
  const compact = size < 150;
  // Se dibuja girando: cada rebanada crece en su lugar.
  const p = useDraw();
  let acc = 0;
  return (
    <View style={{ alignItems: "center", gap: 14 }}>
      <View style={{ width: size, height: size, alignItems: "center", justifyContent: "center" }}>
        <Svg width={size} height={size} style={{ position: "absolute" }}>
          <G rotation={-90} origin={`${size / 2},${size / 2}`}>
            <Circle cx={size / 2} cy={size / 2} r={r} stroke={colors.soft} strokeWidth={22} fill="none" />
            {total > 0 &&
              slices.map((sl) => {
                const len = (Math.max(0, sl.value) / total) * c;
                const el = (
                  <Circle key={sl.key} cx={size / 2} cy={size / 2} r={r} stroke={sl.color} strokeWidth={22} fill="none" strokeDasharray={`${Math.max(0, len * p - 1.5)} ${c}`} strokeDashoffset={-acc * p} />
                );
                acc += len;
                return el;
              })}
          </G>
        </Svg>
        <Text style={{ fontSize: 17, fontWeight: "700", color: colors.text, maxWidth: size - 56 }} adjustsFontSizeToFit numberOfLines={1}>
          {money(total)}
        </Text>
        {centerLabel ? <Text style={{ fontSize: 12, color: colors.muted }}>{centerLabel}</Text> : null}
      </View>
      <View style={{ alignSelf: "stretch", gap: 8 }}>
        {slices.map((sl) => (
          <View key={sl.key} style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
            <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: sl.color }} />
            <Text style={{ flex: 1, color: colors.text }} numberOfLines={1}>
              {sl.label}
            </Text>
            <Text style={{ color: colors.muted, fontSize: 13 }}>{total ? Math.round((sl.value / total) * 100) : 0}%</Text>
            {!compact && <Text style={{ color: colors.text, fontWeight: "600", minWidth: 90, textAlign: "right" }}>{money(sl.value)}</Text>}
          </View>
        ))}
      </View>
    </View>
  );
}

/** Barras horizontales con valor (ranking). `compare` dibuja una barra gris de referencia. */
export function HBars({ items, money }: { items: { key: string; label: string; value: number; color: ColorValue; compare?: number; note?: string }[]; money: (m: number) => string }) {
  const max = Math.max(1, ...items.flatMap((i) => [Math.abs(i.value), Math.abs(i.compare ?? 0)])) / useDraw();
  return (
    <View style={{ gap: 12 }}>
      {items.map((i) => (
        <View key={i.key} style={{ gap: 4 }}>
          <View style={{ flexDirection: "row", justifyContent: "space-between", gap: 8 }}>
            <Text style={{ color: colors.text, flex: 1 }} numberOfLines={1}>
              {i.label}
            </Text>
            <Text style={{ color: colors.text, fontWeight: "600" }}>{money(i.value)}</Text>
          </View>
          <View style={{ height: 8, borderRadius: 4, backgroundColor: colors.soft, overflow: "hidden" }}>
            <View style={{ width: `${(Math.abs(i.value) / max) * 100}%`, height: 8, borderRadius: 4, backgroundColor: i.color }} />
          </View>
          {i.compare !== undefined && (
            <View style={{ height: 4, borderRadius: 2, backgroundColor: colors.soft, overflow: "hidden" }}>
              <View style={{ width: `${(Math.abs(i.compare) / max) * 100}%`, height: 4, backgroundColor: colors.faint }} />
            </View>
          )}
          {i.note ? <Text style={{ color: colors.muted, fontSize: 12 }}>{i.note}</Text> : null}
        </View>
      ))}
    </View>
  );
}

/** Anillo de progreso (0-1) con algo al centro; se dibuja al aparecer. El valor siempre va también en texto. */
export function Ring({ ratio, color, size = 64, stroke = 7, children }: { ratio: number; color: ColorValue; size?: number; stroke?: number; children?: ReactNode }) {
  const p = useDraw();
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const shown = Math.max(0, Math.min(1, ratio)) * p;
  return (
    <View style={{ width: size, height: size, alignItems: "center", justifyContent: "center" }}>
      <Svg width={size} height={size} style={{ position: "absolute" }}>
        <G rotation={-90} origin={`${size / 2},${size / 2}`}>
          <Circle cx={size / 2} cy={size / 2} r={r} stroke={colors.soft} strokeWidth={stroke} fill="none" />
          {shown > 0 && <Circle cx={size / 2} cy={size / 2} r={r} stroke={color} strokeWidth={stroke} fill="none" strokeLinecap="round" strokeDasharray={`${shown * c} ${c}`} />}
        </G>
      </Svg>
      {children}
    </View>
  );
}
