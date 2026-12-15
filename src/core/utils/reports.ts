import type { Account, Category, Millis, RecurringRule, Transaction } from "../types/finance";
import { rootCategoryId } from "./categories";
import { addFrequency, addMonths, endOfMonth, startOfMonth } from "./dates";
import { accountBalances, inMonth, summarize, type Summary } from "./money";
import { anchorDay } from "./recurrence";

export interface CategoryChange {
  /** Categoría principal ("" = sin categoría). */
  categoryId: string;
  current: number;
  previous: number;
  delta: number;
}

export interface MonthReport extends Summary {
  month: Millis;
  previous: Summary;
  /** (ingresos − gastos) / ingresos; null si no hubo ingresos. */
  savingsRate: number | null;
  previousSavingsRate: number | null;
  /** Gasto por categoría principal, de mayor a menor variación absoluta. */
  expenseChanges: CategoryChange[];
  /** Movimientos y categoría más cara del mes. */
  count: number;
  biggestExpense?: Transaction;
}

const rate = (s: Summary) => (s.income > 0 ? (s.income - s.expense) / s.income : null);

/** Resumen de un mes comparado con el anterior. */
export function monthReport(txs: Transaction[], month: Millis, categoryById: Map<string, Category>): MonthReport {
  const m = startOfMonth(month);
  const cur = inMonth(txs, m);
  const prev = inMonth(txs, addMonths(m, -1));
  const sCur = summarize(cur);
  const sPrev = summarize(prev);

  const byRoot = (list: Transaction[]) => {
    const out = new Map<string, number>();
    for (const tx of list) {
      if (tx.type !== "expense") continue;
      const id = tx.categoryId ? rootCategoryId(tx.categoryId, categoryById) : "";
      out.set(id, (out.get(id) ?? 0) + tx.amount);
    }
    return out;
  };
  const a = byRoot(cur);
  const b = byRoot(prev);
  const ids = new Set([...a.keys(), ...b.keys()]);
  const expenseChanges = [...ids]
    .map((id) => ({ categoryId: id, current: a.get(id) ?? 0, previous: b.get(id) ?? 0, delta: (a.get(id) ?? 0) - (b.get(id) ?? 0) }))
    .sort((x, y) => Math.abs(y.delta) - Math.abs(x.delta) || y.current - x.current);

  let biggestExpense: Transaction | undefined;
  for (const tx of cur) if (tx.type === "expense" && (!biggestExpense || tx.amount > biggestExpense.amount)) biggestExpense = tx;

  return {
    month: m,
    ...sCur,
    previous: sPrev,
    savingsRate: rate(sCur),
    previousSavingsRate: rate(sPrev),
    expenseChanges,
    count: cur.length,
    biggestExpense,
  };
}

export interface NetWorthPoint {
  /** Inicio del mes. */
  month: Millis;
  /** Suma de saldos al cierre del mes (o a hoy en el mes actual). */
  total: number;
  /** Lo que se tiene (saldos positivos) y lo que se debe (saldos negativos, como positivo). */
  assets: number;
  debts: number;
}

/** Patrimonio (suma de saldos de todas las cuentas) al cierre de cada uno de los últimos `n` meses. */
export function netWorthSeries(accounts: Account[], txs: Transaction[], n: number, now: Millis = Date.now()): NetWorthPoint[] {
  const sorted = [...txs].sort((x, y) => x.date - y.date);
  const out: NetWorthPoint[] = [];
  const first = addMonths(startOfMonth(now), -(n - 1));
  let i = 0;
  const running: Transaction[] = [];
  for (let k = 0; k < n; k++) {
    const m = addMonths(first, k);
    const cut = Math.min(endOfMonth(m), now);
    while (i < sorted.length && sorted[i].date <= cut) running.push(sorted[i++]);
    const bal = accountBalances(accounts, running);
    let assets = 0;
    let debts = 0;
    for (const v of Object.values(bal)) {
      if (v >= 0) assets += v;
      else debts -= v;
    }
    out.push({ month: m, total: assets - debts, assets, debts });
  }
  return out;
}

export interface MonthEndProjection {
  /** Saldo total hoy. */
  balanceNow: number;
  /** Recurrentes que faltan este mes. */
  recurringIncome: number;
  recurringExpense: number;
  /** Gasto variable (no recurrente) estimado para los días que faltan. */
  variableExpense: number;
  /** Saldo total estimado al cierre del mes. */
  projectedBalance: number;
  /** Gasto del mes hasta hoy y estimado al cierre. */
  expenseSoFar: number;
  projectedExpense: number;
  daysLeft: number;
}

/**
 * Proyección al cierre del mes al ritmo actual: saldo de hoy + recurrentes pendientes
 * − gasto variable diario promedio × días restantes.
 */
export function monthEndProjection(
  accounts: Account[],
  txs: Transaction[],
  recurring: RecurringRule[],
  now: Millis = Date.now(),
): MonthEndProjection {
  const m = startOfMonth(now);
  const end = endOfMonth(m);
  const balances = accountBalances(accounts, txs.filter((t) => t.date <= now));
  const balanceNow = Object.values(balances).reduce((s, v) => s + v, 0);

  let recurringIncome = 0;
  let recurringExpense = 0;
  for (const r of recurring) {
    if (!r.active || r.type === "transfer") continue;
    for (let d = r.nextRun, k = 0; d <= end && k < 40; d = addFrequency(d, r.frequency, anchorDay(r)), k++) {
      if (d <= now) continue; // lo vencido ya se registra solo
      if (r.type === "income") recurringIncome += r.amount;
      else recurringExpense += r.amount;
    }
  }

  const monthTx = txs.filter((t) => t.date >= m && t.date <= now);
  const expenseSoFar = monthTx.filter((t) => t.type === "expense").reduce((s, t) => s + t.amount, 0);
  const variableSoFar = monthTx.filter((t) => t.type === "expense" && !t.recurringId).reduce((s, t) => s + t.amount, 0);
  const dayOfMonth = new Date(now).getDate();
  const daysInMonth = new Date(end).getDate();
  const daysLeft = daysInMonth - dayOfMonth;
  // Con pocos días de datos el promedio es poco fiable: se usa el del mes pasado si es mayor.
  const prevVariable = inMonth(txs, addMonths(m, -1))
    .filter((t) => t.type === "expense" && !t.recurringId)
    .reduce((s, t) => s + t.amount, 0);
  const prevDays = new Date(endOfMonth(addMonths(m, -1))).getDate();
  const daily = dayOfMonth < 7 ? Math.max(variableSoFar / dayOfMonth, prevVariable / prevDays) : variableSoFar / dayOfMonth;
  const variableExpense = Math.round(daily * daysLeft);

  return {
    balanceNow,
    recurringIncome,
    recurringExpense,
    variableExpense,
    projectedBalance: balanceNow + recurringIncome - recurringExpense - variableExpense,
    expenseSoFar,
    projectedExpense: expenseSoFar + recurringExpense + variableExpense,
    daysLeft,
  };
}

export interface TagSummary {
  tag: string;
  expense: number;
  income: number;
  count: number;
  first: Millis;
  last: Millis;
}

/** Totales históricos por etiqueta, de mayor a menor gasto. */
export function tagSummaries(txs: Transaction[]): TagSummary[] {
  const map = new Map<string, TagSummary>();
  for (const tx of txs) {
    for (const tag of tx.tags ?? []) {
      const s = map.get(tag) ?? { tag, expense: 0, income: 0, count: 0, first: tx.date, last: tx.date };
      if (tx.type === "expense") s.expense += tx.amount;
      else if (tx.type === "income") s.income += tx.amount;
      s.count++;
      s.first = Math.min(s.first, tx.date);
      s.last = Math.max(s.last, tx.date);
      map.set(tag, s);
    }
  }
  return [...map.values()].sort((a, b) => b.expense - a.expense || b.count - a.count);
}
