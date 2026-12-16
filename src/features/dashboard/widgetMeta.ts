import type { WidgetType } from "@core/types/dashboard";
import type { MessageKey } from "@core/i18n";

/** Icono (Material Symbols) y textos de cada widget predefinido del catálogo. */
export const WIDGET_META: Record<Exclude<WidgetType, "custom" | "stat">, { icon: string; title: MessageKey; description: MessageKey }> = {
  summary: { icon: "space_dashboard", title: "widgets.summary", description: "widgets.summaryDesc" },
  byCategory: { icon: "leaderboard", title: "dashboard.byCategory", description: "widgets.byCategoryDesc" },
  trend: { icon: "bar_chart", title: "dashboard.trend", description: "widgets.trendDesc" },
  recent: { icon: "receipt_long", title: "dashboard.recent", description: "widgets.recentDesc" },
  balances: { icon: "account_balance_wallet", title: "widgets.balances", description: "widgets.balancesDesc" },
  budgets: { icon: "donut_small", title: "nav.budgets", description: "widgets.budgetsDesc" },
  upcoming: { icon: "event_repeat", title: "widgets.upcoming", description: "widgets.upcomingDesc" },
  topExpenses: { icon: "trending_down", title: "widgets.topExpenses", description: "widgets.topExpensesDesc" },
  dailySpending: { icon: "show_chart", title: "widgets.dailySpending", description: "widgets.dailySpendingDesc" },
  netWorth: { icon: "trending_up", title: "reports.netWorth", description: "widgets.netWorthDesc" },
  projection: { icon: "query_stats", title: "reports.projection", description: "widgets.projectionDesc" },
  upcomingSavings: { icon: "savings", title: "widgets.upcomingSavings", description: "widgets.upcomingSavingsDesc" },
};

/** Nombre visible de cualquier widget (los personalizados y los de dato usan su propio título). */
export function widgetTitleKey(type: WidgetType): MessageKey | null {
  return type === "custom" || type === "stat" ? null : WIDGET_META[type].title;
}
