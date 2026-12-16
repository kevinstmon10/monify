import type { Account, Millis, RecurringRule, SavingsRule, Transaction } from "../types/finance";
import { addFrequency, endOfMonth, startOfDay } from "./dates";
import { isDebtAccount, nextMonthDay } from "./debts";
import { accountBalances } from "./money";
import { anchorDay } from "./recurrence";
import { upcomingSavings } from "./savings";

/** Cuentas con dinero disponible para gastar: efectivo, banco y "otra". */
export const isSpendable = (a: Pick<Account, "type" | "archived">) => !a.archived && (a.type === "cash" || a.type === "bank" || a.type === "other");

export interface SafeToSpend {
  /** Dinero hoy en cuentas para gastar. */
  cash: number;
  /** Lo que falta entrar este mes (recurrentes). */
  incoming: number;
  /** Lo que falta salir este mes: recurrentes, pagos de tarjeta y ahorros programados. */
  committed: number;
  /** Días que quedan del mes, contando hoy. */
  daysLeft: number;
  /** Presupuesto del día (antes de lo gastado hoy). */
  perDay: number;
  spentToday: number;
  /** Lo que queda para hoy; negativo si ya te pasaste. */
  leftToday: number;
}

/**
 * Cuánto puedes gastar hoy sin quedarte corto este mes: (dinero disponible + ingresos que faltan −
 * recurrentes, pagos de tarjeta y ahorros que faltan) ÷ días que quedan. Lo gastado hoy se descuenta.
 */
export function safeToSpend(accounts: Account[], txs: Transaction[], recurring: RecurringRule[], savings: SavingsRule[], now: Millis = Date.now()): SafeToSpend {
  const today = startOfDay(now);
  const end = endOfMonth(now);
  const spendable = new Set(accounts.filter(isSpendable).map((a) => a.id));
  const balances = accountBalances(accounts, txs.filter((t) => t.date <= now));
  const cash = [...spendable].reduce((s, id) => s + (balances[id] ?? 0), 0);

  let incoming = 0;
  let committed = 0;
  const paidByRule = new Set<string>();
  for (const r of recurring) {
    if (!r.active) continue;
    let left = r.installments ? r.installments.total - r.installments.paid : Infinity;
    for (let d = r.nextRun, k = 0; d <= end && k < 40 && left > 0; d = addFrequency(d, r.frequency, anchorDay(r)), k++, left--) {
      if (d < today) continue;
      const from = spendable.has(r.accountId);
      const to = r.toAccountId ? spendable.has(r.toAccountId) : false;
      if (r.type === "income" && from) incoming += r.amount;
      else if (r.type === "expense" && from) committed += r.amount;
      else if (r.type === "transfer" && from !== to) {
        if (from) committed += r.amount;
        else incoming += r.amount;
        if (r.toAccountId) paidByRule.add(r.toAccountId);
      }
    }
  }

  // Tarjetas y préstamos con fecha de pago antes de fin de mes (si no se pagan ya con un recurrente).
  for (const a of accounts) {
    if (a.archived || !isDebtAccount(a) || !a.dueDay || paidByRule.has(a.id)) continue;
    const owed = -(balances[a.id] ?? 0);
    if (owed > 0 && nextMonthDay(a.dueDay, now) <= end) committed += a.type === "loan" && a.minPayment ? Math.min(owed, a.minPayment) : owed;
  }

  for (const u of upcomingSavings(savings, now, 6)) {
    if (u.date !== undefined && u.date >= today && u.date <= end && spendable.has(u.rule.fromAccountId ?? "") && !spendable.has(u.rule.accountId)) committed += u.amount;
  }

  const spentToday = txs
    .filter((t) => t.type === "expense" && t.date >= today && t.date <= now && spendable.has(t.accountId) && !t.recurringId)
    .reduce((s, t) => s + t.amount, 0);
  const daysLeft = new Date(end).getDate() - new Date(now).getDate() + 1;
  const perDay = Math.max(0, Math.floor((cash + spentToday + incoming - committed) / daysLeft));
  return { cash, incoming, committed, daysLeft, perDay, spentToday, leftToday: perDay - spentToday };
}
