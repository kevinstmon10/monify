import { useSyncExternalStore } from "react";
import type { CustomChartConfig, DashboardWidget, WidgetType } from "@core/types/dashboard";

/** Borrador del panel mientras se edita: lo comparten la pantalla de edición y el formulario de cada tarjeta. */
let draft: DashboardWidget[] = [];
const listeners = new Set<() => void>();

export function setDraft(next: DashboardWidget[] | ((d: DashboardWidget[]) => DashboardWidget[])) {
  draft = typeof next === "function" ? next(draft) : next;
  listeners.forEach((l) => l());
}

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

