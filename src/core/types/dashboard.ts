/** Configuración del panel (Resumen) personalizable. Se guarda en el perfil del usuario. */

export type WidgetType =
  | "summary"
  | "byCategory"
  | "trend"
  | "recent"
  | "balances"
  | "budgets"
  | "upcoming"
  | "topExpenses"
  | "dailySpending"
  | "upcomingSavings"
  | "netWorth"
  | "projection"
  | "custom";

/** Ancho en escritorio: small = 1/3, medium = 1/2, wide = 2/3, large = completo. En móvil siempre completo. */
export type WidgetSize = "small" | "medium" | "wide" | "large";

export type ChartMetric = "expense" | "income" | "net";
export type ChartGroupBy = "category" | "subcategory" | "account" | "month" | "day" | "weekday";
export type ChartKind = "bar" | "line" | "area" | "pie" | "treemap" | "waterfall";
export type ChartPeriod = "thisMonth" | "lastMonth" | "last3" | "last6" | "last12" | "thisYear";

/** Gráfica creada por el usuario. */
export interface CustomChartConfig {
  title: string;
  metric: ChartMetric;
  groupBy: ChartGroupBy;
  chart: ChartKind;
  period: ChartPeriod;
  /** Solo movimientos de esta categoría (incluye sus subcategorías). */
  categoryId?: string;
  /** Solo movimientos de esta cuenta. */
  accountId?: string;
}

export interface DashboardWidget {
  id: string;
  type: WidgetType;
  size: WidgetSize;
  /** Solo para type === "custom". */
  custom?: CustomChartConfig;
}
