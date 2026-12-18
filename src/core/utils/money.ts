import type { Account, Budget, CurrencyCode, Millis, RecurringRule, SavingsRule, Transaction } from "../types/finance";
import { addMonths, endOfMonth, isInMonth, startOfMonth } from "./dates";

/** País cuyo formato de números se usa para cada moneda (separador de miles y decimales). */
const CURRENCY_REGION: Record<string, string> = {
  MXN: "MX", USD: "US", EUR: "ES", COP: "CO", ARS: "AR", CLP: "CL", PEN: "PE", BRL: "BR",
  GTQ: "GT", CRC: "CR", DOP: "DO", UYU: "UY", BOB: "BO", PYG: "PY", GBP: "GB", CAD: "CA",
};

/**
 * Locale para formatear cantidades: idioma de la app + país de la moneda.
 * Así MXN se escribe 1,200.75 (es-MX) y COP 1.200,75 (es-CO), en cualquier idioma.
 */
export function numberLocale(lang: string, currency: CurrencyCode): string {
  const region = CURRENCY_REGION[currency];
  return region ? `${lang}-${region}` : lang;
}

function separators(numLocale: string): { group: string; decimal: string } {
  // Sin formatToParts: Hermes (la app de iPhone) no lo tiene. "12,345.6" -> grupo "," y decimal ".".
  const text = new Intl.NumberFormat(numLocale).format(12345.6);
  return { group: text.replace(/\d/g, "").slice(0, -1), decimal: text.charAt(text.length - 2) };
}

/**
 * Texto escrito por el usuario -> centavos, según el formato de su moneda.
 * es-MX: "1,200.75" -> 120075 · es-CO: "1.200,75" -> 120075.
 * Sin locale: acepta "12.34" o "12,34".
 */
export function toMinorUnits(value: number | string, numLocale?: string): number {
  let n: number;
  if (typeof value === "number") n = value;
  else {
    // Quita espacios (\s incluye los no separables que usa Intl) y el símbolo $.
    let s = value.trim().replace(/[\s$]/g, "");
    if (numLocale) {
      const { group, decimal } = separators(numLocale);
      if (group) s = s.split(group).join("");
      s = s.replace(decimal, ".");
    } else s = s.replace(",", ".");
    n = s === "" ? NaN : Number(s);
  }
  if (!Number.isFinite(n)) throw new Error(`Monto inválido: ${value}`);
  return Math.round(n * 100);
}

/**
 * Da formato a un monto mientras se escribe: "1000" -> "1,000", "1234567.5" -> "1,234,567.5" (es-MX).
 * Deja escribir el decimal (máximo 2) y un "-" inicial. Un separador de miles tecleado al final se
 * toma como decimal: el teclado del iPhone puede mostrar "," aunque el formato use ".".
 */
export function formatAmountTyping(text: string, numLocale: string): string {
  const { group, decimal } = separators(numLocale);
  let s = text.replace(/[\s$]/g, "");
  if (group && group !== decimal && s.endsWith(group)) s = s.slice(0, -1) + decimal;
  if (group && group.trim()) s = s.split(group).join("");
  const neg = s.startsWith("-");
  const at = s.indexOf(decimal);
  let int = (at < 0 ? s : s.slice(0, at)).replace(/\D/g, "").replace(/^0+(?=\d)/, "");
  const frac = at < 0 ? null : s.slice(at + 1).replace(/\D/g, "").slice(0, 2);
  if (!int && frac !== null) int = "0";
  const grouped = group ? int.replace(/\B(?=(\d{3})+(?!\d))/g, group) : int;
  return (neg ? "-" : "") + grouped + (frac !== null ? decimal + frac : "");
}

/** Centavos -> texto para un campo de entrada (sin separador de miles): 120075 -> "1200.75" en es-MX. */
export function amountInput(minor: number, numLocale?: string): string {
  if (!numLocale) return String(fromMinorUnits(minor));
  return new Intl.NumberFormat(numLocale, { useGrouping: false, maximumFractionDigits: 2 }).format(fromMinorUnits(minor));
}

/** 1234 -> 12.34 */
export function fromMinorUnits(minor: number): number {
  return minor / 100;
}

export function formatMoney(minor: number, currency: CurrencyCode, locale = "es"): string {
  return new Intl.NumberFormat(numberLocale(locale, currency), { style: "currency", currency }).format(fromMinorUnits(minor));
}

/** Efecto con signo de una transacción sobre el saldo de `accountId`. */
export function signedAmountFor(tx: Transaction, accountId: string): number {
  switch (tx.type) {
    case "income":
      return tx.accountId === accountId ? tx.amount : 0;
    case "expense":
      return tx.accountId === accountId ? -tx.amount : 0;
    case "transfer":
      if (tx.accountId === accountId) return -tx.amount;
      if (tx.toAccountId === accountId) return tx.amount;
      return 0;
  }
}

/** Saldo actual de cada cuenta: saldo inicial + efecto de todos sus movimientos. */
/**
 * Por qué no se puede borrar una cuenta: tiene movimientos, o un recurrente o un ahorro
 * automático la usa (si se borrara, esas reglas seguirían generando movimientos hacia la nada).
 */
export function accountInUse(
  id: string,
  d: { transactions: Transaction[]; recurring: RecurringRule[]; savings: SavingsRule[] },
): "transactions" | "rules" | null {
  if (d.transactions.some((tx) => tx.accountId === id || tx.toAccountId === id)) return "transactions";
  if (d.recurring.some((r) => r.accountId === id || r.toAccountId === id)) return "rules";
  if (d.savings.some((r) => r.accountId === id || r.fromAccountId === id)) return "rules";
  return null;
}

export function accountBalances(accounts: Account[], txs: Transaction[]): Record<string, number> {
  const out: Record<string, number> = {};
  for (const a of accounts) out[a.id] = a.initialBalance;
  for (const tx of txs) {
    if (tx.accountId in out) out[tx.accountId] += signedAmountFor(tx, tx.accountId);
    if (tx.toAccountId && tx.toAccountId in out) out[tx.toAccountId] += signedAmountFor(tx, tx.toAccountId);
  }
  return out;
}

export interface Summary {
  income: number;
  expense: number;
  net: number;
}

/** Totales de ingresos/gastos (las transferencias no cuentan). */
export function summarize(transactions: Transaction[]): Summary {
  let income = 0;
  let expense = 0;
  for (const tx of transactions) {
    if (tx.type === "income") income += tx.amount;
    else if (tx.type === "expense") expense += tx.amount;
  }
  return { income, expense, net: income - expense };
}

export function inMonth(txs: Transaction[], month: Millis): Transaction[] {
  return txs.filter((t) => isInMonth(t.date, month));
}

/**
 * Gasto total por categoría (clave "" = sin categoría), de mayor a menor.
 * `groupBy` permite agrupar (p. ej. subcategorías bajo su categoría principal).
 */
export function expenseByCategory(
  txs: Transaction[],
  groupBy: (categoryId: string) => string = (id) => id,
): { categoryId: string; amount: number }[] {
  const map = new Map<string, number>();
  for (const t of txs) {
    if (t.type !== "expense") continue;
    const k = t.categoryId ? groupBy(t.categoryId) : "";
    map.set(k, (map.get(k) ?? 0) + t.amount);
  }
  return [...map.entries()]
    .map(([categoryId, amount]) => ({ categoryId, amount }))
    .sort((a, b) => b.amount - a.amount);
}

/** Ingresos y gastos de los últimos `n` meses (el más antiguo primero). */
export function monthlyTotals(txs: Transaction[], n: number, now: Millis = Date.now()) {
  const months = Array.from({ length: n }, (_, i) => startOfMonth(addMonths(startOfMonth(now), i - n + 1)));
  return months.map((m) => {
    const end = endOfMonth(m);
    const s = summarize(txs.filter((t) => t.date >= m && t.date <= end));
    return { month: m, income: s.income, expense: s.expense };
  });
}

export type BudgetStatus = "ok" | "warning" | "over";

/**
 * Progreso de un presupuesto en el mes dado. `warning` a partir del 80 %.
 * `categoryIds` incluye las subcategorías que cuentan para el presupuesto.
 */
export function budgetProgress(
  budget: Budget,
  txs: Transaction[],
  month: Millis,
  categoryIds: Set<string> = new Set([budget.categoryId]),
) {
  // Un movimiento ligado a un presupuesto cuenta solo en ese, aunque su categoría tenga otro.
  // shortcut: si se borra el presupuesto ligado, ese movimiento deja de contar en el de su categoría; si pasa seguido, limpiar budgetId al borrar.
  const spentIn = (m: Millis) =>
    txs.filter((t) => t.type === "expense" && isInMonth(t.date, m) && (t.budgetId ? t.budgetId === budget.id : !!t.categoryId && categoryIds.has(t.categoryId))).reduce((s, t) => s + t.amount, 0);
  const spent = spentIn(month);
  // Acumulable: lo que sobró (o se pasó) en los meses anteriores desde que existe, hasta 12 meses.
  let carry = 0;
  if (budget.rollover) {
    const first = startOfMonth(budget.createdAt);
    for (let k = 1, m = addMonths(startOfMonth(month), -1, 1); k <= 12 && m >= first; k++, m = addMonths(m, -1, 1)) carry += budget.amount - spentIn(m);
  }
  const limit = Math.max(0, budget.amount + carry);
  const ratio = limit > 0 ? spent / limit : spent > 0 ? 2 : 0;
  const status: BudgetStatus = ratio > 1 ? "over" : ratio >= 0.8 ? "warning" : "ok";
  return { spent, remaining: limit - spent, ratio, status, carry, limit };
}
