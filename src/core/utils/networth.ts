import type { Account, Millis, RecurringRule, Transaction } from "../types/finance";
import { addMonths, endOfMonth, startOfMonth } from "./dates";
import { accountBalances } from "./money";

export interface NetWorthPoint {
  month: Millis;
  /** Cuentas con saldo a favor. */
  assets: number;
  /** Saldos negativos (tarjetas, préstamos) en positivo. */
  debts: number;
  net: number;
}

/** Mensualidades a meses que faltan por cobrarse (aún no están en el saldo de la tarjeta). */
export function pendingInstallments(recurring: RecurringRule[]): number {
  return recurring.reduce((s, r) => (r.active && r.installments ? s + Math.max(0, r.installments.total - r.installments.paid) * r.amount : s), 0);
}

/**
 * Patrimonio al cierre de cada uno de los últimos `months` meses (el actual, hasta hoy).
 * No cuenta cuentas compartidas (ese dinero es de varias personas).
 */
export function netWorthHistory(accounts: Account[], txs: Transaction[], months = 12, now: Millis = Date.now()): NetWorthPoint[] {
  const own = accounts.filter((a) => !a.sharedId);
  const out: NetWorthPoint[] = [];
  for (let k = months - 1; k >= 0; k--) {
    const month = addMonths(startOfMonth(now), -k, 1);
    const cut = Math.min(endOfMonth(month), now);
    const bal = accountBalances(own, txs.filter((t) => t.date <= cut));
    let assets = 0;
    let debts = 0;
    for (const a of own) {
      const b = bal[a.id] ?? 0;
      if (b >= 0) assets += b;
      else debts -= b;
    }
    out.push({ month, assets, debts, net: assets - debts });
  }
  return out;
}
