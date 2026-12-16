import type { Millis, RecurringRule, Transaction } from "../types/finance";
import { tokenize } from "./classify";
import { addMonths } from "./dates";

const DAY = 24 * 3600 * 1000;

export interface Subscription {
  /** Descripción normalizada que agrupa los cargos. */
  key: string;
  /** Descripción del cargo más reciente, tal cual. */
  note: string;
  accountId: string;
  categoryId?: string;
  /** Monto del último cargo (centavos). */
  amount: number;
  /** Monto anterior al último; distinto de `amount` si cambió de precio. */
  previousAmount: number;
  /** Cuántos cargos mensuales seguidos se vieron. */
  count: number;
  lastDate: Millis;
  /** Cargo esperado: un mes después del último. */
  nextDate: Millis;
  /** Subió de precio en el último cargo. */
  increased: boolean;
  /** Ya existe un recurrente activo que lo cubre. */
  tracked: boolean;
}

const keyOf = (note?: string) => tokenize(note ?? "").join(" ");

/**
 * Cargos que se repiten cada mes con la misma descripción y casi el mismo monto (Netflix, gimnasio…).
 * Pide 3 cargos seguidos con 25-36 días entre ellos, montos previos estables (±5 %) y el último hace
 * menos de 40 días. Los movimientos creados por un recurrente no cuentan: ese ya está registrado.
 */
export function detectSubscriptions(txs: Transaction[], recurring: RecurringRule[], now: Millis = Date.now()): Subscription[] {
  const groups = new Map<string, Transaction[]>();
  for (const tx of txs) {
    if (tx.type !== "expense" || tx.recurringId || tx.savingsRuleId) continue;
    const key = keyOf(tx.note);
    if (!key) continue;
    const list = groups.get(key);
    if (list) list.push(tx);
    else groups.set(key, [tx]);
  }

  const rules = recurring.filter((r) => r.active && r.type === "expense");
  const out: Subscription[] = [];
  for (const [key, list] of groups) {
    if (list.length < 3) continue;
    list.sort((a, b) => a.date - b.date);
    // Racha mensual más reciente: se corta en el primer hueco que no parezca un mes.
    const run = [list[list.length - 1]];
    for (let i = list.length - 2; i >= 0 && run.length < 12; i--) {
      const gap = (run[0].date - list[i].date) / DAY;
      if (gap < 25 || gap > 36) break;
      run.unshift(list[i]);
    }
    if (run.length < 3) continue;
    const last = run[run.length - 1];
    if (now - last.date > 40 * DAY) continue;
    const prev = run.slice(0, -1).map((t) => t.amount);
    const hi = Math.max(...prev);
    const lo = Math.min(...prev);
    if (hi - lo > hi * 0.05) continue;
    const previousAmount = prev[prev.length - 1];
    if (Math.abs(last.amount - previousAmount) > previousAmount * 0.5) continue;
    const tracked = rules.some(
      (r) => (r.note && keyOf(r.note) === key) || (r.categoryId && r.categoryId === last.categoryId && Math.abs(r.amount - last.amount) <= last.amount * 0.1),
    );
    out.push({
      key,
      note: last.note ?? key,
      accountId: last.accountId,
      categoryId: last.categoryId,
      amount: last.amount,
      previousAmount,
      count: run.length,
      lastDate: last.date,
      nextDate: addMonths(last.date, 1),
      increased: last.amount > previousAmount * 1.01,
      tracked,
    });
  }
  return out.sort((a, b) => Number(b.increased) - Number(a.increased) || b.amount - a.amount);
}
