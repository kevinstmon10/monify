import type { Millis, Transaction } from "../types/finance";
import { addMonths, startOfMonth } from "./dates";

export type Insight =
  | { kind: "categoryUp"; key: string; categoryId: string; current: number; usual: number; pct: number }
  | { kind: "unusual"; key: string; txId: string; amount: number; usual: number; categoryId?: string; note?: string };

/**
 * Avisos del mes, calculados con tu historial (en el teléfono):
 * - categoryUp: lo gastado en una categoría hasta hoy supera en 30 % o más a lo que solías llevar a estas
 *   alturas en los 3 meses anteriores (y la diferencia es de al menos `minDiff`).
 * - unusual: un gasto de este mes que es 3 veces o más la mediana de esa categoría (con 5 gastos o más de historial).
 * `rootOf` agrupa subcategorías en su categoría principal.
 */
export function spendingInsights(txs: Transaction[], rootOf: (id: string) => string, now: Millis = Date.now(), minDiff = 50000): Insight[] {
  const month = startOfMonth(now);
  const day = new Date(now).getDate();
  const expenses = txs.filter((t) => t.type === "expense" && !t.sharedId && t.date <= now);
  const out: Insight[] = [];

  const sumBy = (from: Millis, to: Millis) => {
    const m = new Map<string, number>();
    for (const t of expenses) if (t.categoryId && t.date >= from && t.date < to) m.set(rootOf(t.categoryId), (m.get(rootOf(t.categoryId)) ?? 0) + t.amount);
    return m;
  };
  const current = sumBy(month, now + 1);
  const past = [1, 2, 3].map((k) => {
    const start = addMonths(month, -k, 1);
    // Mismo tramo del mes (del 1 al día de hoy, o al fin si ese mes es más corto).
    const cut = new Date(new Date(start).getFullYear(), new Date(start).getMonth(), day + 1).getTime();
    return sumBy(start, Math.min(cut, month));
  });
  const hasHistory = expenses.some((t) => t.date < addMonths(month, -1, 1));
  if (hasHistory)
    for (const [cat, cur] of current) {
      const usual = Math.round(past.reduce((s, m) => s + (m.get(cat) ?? 0), 0) / 3);
      if (usual > 0 && cur >= usual * 1.3 && cur - usual >= minDiff)
        out.push({ kind: "categoryUp", key: `up_${cat}_${month}`, categoryId: cat, current: cur, usual, pct: Math.round(((cur - usual) / usual) * 100) });
    }

  const since = addMonths(month, -6, 1);
  const byCat = new Map<string, number[]>();
  for (const t of expenses) if (t.categoryId && t.date >= since && t.date < month) byCat.set(rootOf(t.categoryId), [...(byCat.get(rootOf(t.categoryId)) ?? []), t.amount]);
  for (const t of expenses) {
    if (t.date < month || !t.categoryId || t.recurringId) continue;
    const hist = (byCat.get(rootOf(t.categoryId)) ?? []).sort((a, b) => a - b);
    if (hist.length < 5) continue;
    const median = hist[Math.floor(hist.length / 2)];
    if (median > 0 && t.amount >= median * 3 && t.amount - median >= minDiff)
      out.push({ kind: "unusual", key: `odd_${t.id}`, txId: t.id, amount: t.amount, usual: median, categoryId: t.categoryId, note: t.note });
  }
  return out.sort((a, b) => (b.kind === "categoryUp" ? b.current - b.usual : b.amount - b.usual) - (a.kind === "categoryUp" ? a.current - a.usual : a.amount - a.usual));
}
