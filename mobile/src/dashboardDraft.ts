import { useSyncExternalStore } from "react";
import type { MessageKey } from "@core/i18n";
import type { CustomChartConfig, DashboardWidget, WidgetType } from "@core/types/dashboard";
import type { IconName } from "./ui";

/** Borrador del panel mientras se edita: lo comparten la pantalla de edición y el formulario de cada tarjeta. */
let draft: DashboardWidget[] = [];
const listeners = new Set<() => void>();

export function setDraft(next: DashboardWidget[] | ((d: DashboardWidget[]) => DashboardWidget[])) {
  draft = typeof next === "function" ? next(draft) : next;
  listeners.forEach((l) => l());
}

export const getDraft = () => draft;

export const useDraft = () =>
  useSyncExternalStore(
    (l) => (listeners.add(l), () => listeners.delete(l)),
    () => draft,
  );

/** Gráficas predefinidas que se pueden cambiar de tipo: se convierten en una personalizada equivalente. */
export const AS_CUSTOM: Partial<Record<WidgetType, CustomChartConfig>> = {
  byCategory: { title: "", metric: "expense", groupBy: "category", chart: "pie", period: "thisMonth" },
  trend: { title: "", metric: "expense", groupBy: "month", chart: "bar", period: "last6" },
  dailySpending: { title: "", metric: "expense", groupBy: "day", chart: "line", period: "thisMonth" },
};

export type Preset = Exclude<WidgetType, "custom" | "stat">;

/** Icono y nombre de cada tarjeta predefinida (mismo catálogo que la web). */
export const META: Record<Preset, { icon: IconName; title: MessageKey }> = {
  summary: { icon: "dashboard", title: "widgets.summary" },
  byCategory: { icon: "donut-large", title: "dashboard.byCategory" },
  trend: { icon: "bar-chart", title: "dashboard.trend" },
  recent: { icon: "receipt-long", title: "dashboard.recent" },
  balances: { icon: "account-balance-wallet", title: "widgets.balances" },
  budgets: { icon: "pie-chart", title: "nav.budgets" },
  upcoming: { icon: "event-repeat", title: "widgets.upcoming" },
  topExpenses: { icon: "trending-down", title: "widgets.topExpenses" },
  dailySpending: { icon: "show-chart", title: "widgets.dailySpending" },
  upcomingSavings: { icon: "savings", title: "widgets.upcomingSavings" },
  netWorth: { icon: "trending-up", title: "reports.netWorth" },
  projection: { icon: "query-stats", title: "reports.projection" },
};
