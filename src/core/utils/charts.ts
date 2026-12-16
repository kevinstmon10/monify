import type {
  ChartMetric,
  ChartGroupBy,
  ChartKind,
  ChartPeriod,
  CustomChartConfig,
  DashboardWidget,
  StatConfig,
  WidgetType,
} from "../types/dashboard";
import type { Account, Category, Millis, Transaction } from "../types/finance";
import { categoryWithChildren, rootCategoryId } from "./categories";
import { addMonths, endOfMonth, startOfDay, startOfMonth } from "./dates";
import { accountBalances } from "./money";

/** Panel por defecto (el que había antes de poder personalizarlo). */
export const DEFAULT_DASHBOARD: DashboardWidget[] = [
  { id: "w_summary", type: "summary", size: "large" },
  { id: "w_bycat", type: "byCategory", size: "medium" },
  { id: "w_trend", type: "trend", size: "medium" },
  { id: "w_recent", type: "recent", size: "large" },
];

/** Tamaño inicial de cada tipo al añadirlo. */
export const WIDGET_DEFAULT_SIZE: Record<WidgetType, DashboardWidget["size"]> = {
  summary: "large",
  byCategory: "medium",
  trend: "medium",
  recent: "large",
  balances: "small",
  budgets: "medium",
  upcoming: "small",
  topExpenses: "medium",
  dailySpending: "medium",
  upcomingSavings: "small",
  netWorth: "medium",
  projection: "small",
  custom: "medium",
  stat: "small",
};

/** Agrupaciones temporales (eje X ordenado por fecha). */
export const TIME_GROUPS: ChartGroupBy[] = ["month", "day", "weekday"];

/** Tipos de gráfica que tienen sentido para cada agrupación. */
export function chartKindsFor(groupBy: ChartGroupBy, metric: ChartMetric = "expense"): ChartKind[] {
  if (groupBy === "month" || groupBy === "day") {
    // Cascada: cómo se acumula el balance periodo a periodo (solo tiene sentido con el neto).
    return metric === "net" ? ["bar", "line", "area", "waterfall"] : ["bar", "line", "area"];
  }
  if (groupBy === "weekday") return ["bar", "line"];
  // Proporciones (dona, mapa de árbol) no admiten valores negativos.
  return metric === "net" ? ["bar"] : ["bar", "pie", "treemap"];
}

/** Rango [inicio, fin] de un periodo relativo a `now`. */
export function periodRange(period: ChartPeriod, now: Millis = Date.now()): { start: Millis; end: Millis } {
  const month = startOfMonth(now);
  switch (period) {
    case "thisMonth":
      return { start: month, end: endOfMonth(month) };
    case "lastMonth": {
      const m = addMonths(month, -1);
      return { start: m, end: endOfMonth(m) };
    }
    case "last3":
    case "last6":
    case "last12": {
      const n = Number(period.slice(4));
      return { start: addMonths(month, -(n - 1)), end: endOfMonth(month) };
    }
    case "thisYear": {
      const d = new Date(now);
      return { start: new Date(d.getFullYear(), 0, 1).getTime(), end: endOfMonth(month) };
    }
  }
}

export interface ChartPoint {
  key: string;
  /** Para agrupaciones temporales: inicio del mes/día (ms) o día de la semana (0 = lunes). */
  time?: number;
  /** Etiqueta ya resuelta para categorías y cuentas. */
  label?: string;
  color?: string;
  /** Centavos (en `net` puede ser negativo). */
  value: number;
}

interface ChartContext {
  categories: Category[];
  categoryById: Map<string, Category>;
  accountById: Map<string, Account>;
  uncategorized: string;
  now?: Millis;
}

/** Calcula los puntos de una gráfica personalizada a partir de los movimientos. */
export function computeCustomChart(config: CustomChartConfig, txs: Transaction[], ctx: ChartContext): ChartPoint[] {
  const { start, end } = periodRange(config.period, ctx.now);
  const catIds = config.categoryId ? categoryWithChildren(config.categoryId, ctx.categories) : null;

  const signed = (t: Transaction): number => {
    if (t.type === "transfer") return 0;
    if (config.metric === "net") return t.type === "income" ? t.amount : -t.amount;
    return t.type === config.metric ? t.amount : 0;
  };

  const items = txs.filter(
    (t) =>
      t.date >= start &&
      t.date <= end &&
      t.type !== "transfer" &&
      (!catIds || (!!t.categoryId && catIds.has(t.categoryId))) &&
      (!config.accountId || t.accountId === config.accountId),
  );

  const sum = new Map<string, number>();
  const add = (k: string, v: number) => v && sum.set(k, (sum.get(k) ?? 0) + v);

  switch (config.groupBy) {
    case "month": {
      const points: ChartPoint[] = [];
      for (let m = start; m <= end; m = addMonths(m, 1)) points.push({ key: String(m), time: m, value: 0 });
      const idx = new Map(points.map((p, i) => [p.time!, i]));
      for (const t of items) {
        const i = idx.get(startOfMonth(t.date));
        if (i !== undefined) points[i].value += signed(t);
      }
      return points;
    }
    case "day": {
      const points: ChartPoint[] = [];
      for (let d = startOfDay(start); d <= end; d = startOfDay(d + 36 * 3600 * 1000)) {
        points.push({ key: String(d), time: d, value: 0 });
      }
      const idx = new Map(points.map((p, i) => [p.time!, i]));
      for (const t of items) {
        const i = idx.get(startOfDay(t.date));
        if (i !== undefined) points[i].value += signed(t);
      }
      return points;
    }
    case "weekday": {
      const points: ChartPoint[] = Array.from({ length: 7 }, (_, i) => ({ key: String(i), time: i, value: 0 }));
      for (const t of items) points[(new Date(t.date).getDay() + 6) % 7].value += signed(t);
      return points;
    }
    case "category":
    case "subcategory": {
      for (const t of items) {
        const id = t.categoryId
          ? config.groupBy === "category"
            ? rootCategoryId(t.categoryId, ctx.categoryById)
            : t.categoryId
          : "";
        add(id, signed(t));
      }
      return [...sum.entries()]
        .map(([id, value]) => {
          const c = ctx.categoryById.get(id);
          return { key: id || "none", label: c?.name ?? ctx.uncategorized, color: c?.color, value };
        })
        .sort((a, b) => Math.abs(b.value) - Math.abs(a.value));
    }
    case "account": {
      for (const t of items) add(t.accountId, signed(t));
      return [...sum.entries()]
        .map(([id, value]) => ({ key: id, label: ctx.accountById.get(id)?.name ?? "—", value }))
        .sort((a, b) => Math.abs(b.value) - Math.abs(a.value));
    }
  }
}

/** Gasto acumulado día a día de un mes (para comparar con el mes anterior). */
export function cumulativeDaily(txs: Transaction[], month: Millis, type: "expense" | "income" = "expense"): number[] {
  const end = endOfMonth(month);
  const days = new Date(end).getDate();
  const daily = new Array<number>(days).fill(0);
  for (const t of txs) {
    if (t.type !== type || t.date < month || t.date > end) continue;
    daily[new Date(t.date).getDate() - 1] += t.amount;
  }
  let acc = 0;
  return daily.map((v) => (acc += v));
}

const PERIOD_MONTHS: Record<ChartPeriod, number> = { thisMonth: 1, lastMonth: 1, last3: 3, last6: 6, last12: 12, thisYear: 12 };
const DAY = 24 * 3600 * 1000;

export interface StatResult {
  /** Centavos, porcentaje entero o número de movimientos según `unit`. */
  value: number;
  /** Mismo cálculo en el periodo anterior equivalente (hasta el mismo día si el actual sigue en curso); null si no aplica. */
  previous: number | null;
  unit: "money" | "percent" | "count";
}

/** Calcula la cifra de una tarjeta de dato. */
export function computeStat(cfg: StatConfig, txs: Transaction[], ctx: { categories: Category[]; accounts: Account[]; now?: Millis }): StatResult {
  const now = ctx.now ?? Date.now();
  if (cfg.metric === "balance") {
    const accs = ctx.accounts.filter((a) => !a.archived && (!cfg.accountId || a.id === cfg.accountId));
    const bal = accountBalances(accs, txs);
    return { value: accs.reduce((s, a) => s + (bal[a.id] ?? 0), 0), previous: null, unit: "money" };
  }
  const catIds = cfg.categoryId ? categoryWithChildren(cfg.categoryId, ctx.categories) : null;
  // null: sin ingresos no hay tasa de ahorro que comparar.
  const measure = (start: Millis, end: Millis): number | null => {
    let income = 0;
    let expense = 0;
    let count = 0;
    for (const t of txs) {
      if (t.type === "transfer" || t.date < start || t.date > end) continue;
      if (catIds && !(t.categoryId && catIds.has(t.categoryId))) continue;
      if (cfg.accountId && t.accountId !== cfg.accountId) continue;
      if (t.type === "income") income += t.amount;
      else {
        expense += t.amount;
        count++;
      }
    }
    switch (cfg.metric) {
      case "expense":
        return expense;
      case "income":
        return income;
      case "net":
        return income - expense;
      case "savingsRate":
        return income > 0 ? Math.round(((income - expense) / income) * 100) : null;
      case "avgDaily":
        return Math.round(expense / Math.max(1, Math.ceil((end - start) / DAY)));
      default:
        return count;
    }
  };
  const { start, end } = periodRange(cfg.period, now);
  const k = PERIOD_MONTHS[cfg.period];
  const until = Math.min(end, now);
  const prevEnd = end <= now ? endOfMonth(addMonths(startOfMonth(end), -k)) : addMonths(now, -k);
  return {
    value: measure(start, until) ?? 0,
    previous: measure(addMonths(start, -k), prevEnd),
    unit: cfg.metric === "savingsRate" ? "percent" : cfg.metric === "count" ? "count" : "money",
  };
}

/** Cambio frente al periodo anterior: % para montos y conteos, puntos para la tasa; null si no se puede comparar. */
export function statDelta(r: StatResult): { value: number; unit: "pct" | "pts" } | null {
  if (r.previous === null) return null;
  if (r.unit === "percent") return { value: r.value - r.previous, unit: "pts" };
  if (!r.previous) return null;
  return { value: Math.round(((r.value - r.previous) / Math.abs(r.previous)) * 100), unit: "pct" };
}

/** En gastos, subir es malo; en ingresos, balance, ahorro y saldo, subir es bueno. */
export const statUpIsGood = (cfg: StatConfig) => cfg.metric !== "expense" && cfg.metric !== "avgDaily" && cfg.metric !== "count";

/** Id corto y único para un widget nuevo. */
export function newWidgetId(): string {
  return `w_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
}
