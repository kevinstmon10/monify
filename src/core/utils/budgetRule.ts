import type { Category, Millis, Transaction } from "../types/finance";
import { rootCategoryId } from "./categories";
import { inMonth, summarize } from "./money";

export type Bucket = "needs" | "wants";

/** Categorías predeterminadas que cuentan como necesidad; el resto de gastos son gustos. */
const DEFAULT_NEEDS = new Set(["def_groceries", "def_transport", "def_home", "def_bills", "def_health"]);

/** La de la categoría, la de su principal, o la predeterminada por id. */
export function bucketOf(categoryId: string | undefined, categoryById: Map<string, Category>): Bucket {
  const c = categoryId ? categoryById.get(categoryId) : undefined;
  if (c?.bucket) return c.bucket;
  const rootId = categoryId ? rootCategoryId(categoryId, categoryById) : undefined;
  const root = rootId ? categoryById.get(rootId) : undefined;
  if (root?.bucket) return root.bucket;
  return rootId && DEFAULT_NEEDS.has(rootId) ? "needs" : "wants";
}

export interface BudgetRuleMonth {
  income: number;
  needs: number;
  wants: number;
  /** Lo que quedó: ingresos − gastos (puede ser negativo). */
  saved: number;
  /** Proporciones del ingreso; `null` sin ingresos. */
  ratio: { needs: number; wants: number; saved: number } | null;
}

/** Reparto del mes contra la regla 50/30/20 (necesidades / gustos / ahorro). */
export function budgetRule(txs: Transaction[], month: Millis, categoryById: Map<string, Category>): BudgetRuleMonth {
  const list = inMonth(txs, month);
  const { income } = summarize(list);
  let needs = 0;
  let wants = 0;
  for (const t of list) {
    if (t.type !== "expense") continue;
    if (bucketOf(t.categoryId, categoryById) === "needs") needs += t.amount;
    else wants += t.amount;
  }
  const saved = income - needs - wants;
  return { income, needs, wants, saved, ratio: income > 0 ? { needs: needs / income, wants: wants / income, saved: saved / income } : null };
}
