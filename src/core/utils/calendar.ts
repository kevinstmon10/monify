import type { Account, Millis, RecurringRule, SavingsRule, TransactionType } from "../types/finance";
import { addFrequency } from "./dates";
import { isDebtAccount, nextMonthDay } from "./debts";
import { anchorDay, installmentNote } from "./recurrence";
import { isScheduled, nextSavingsDate, savingsAmountAt, savingsAnchor, savingsEndExclusive, savingsSeq } from "./savings";

export interface PaymentEvent {
  date: Millis;
  kind: "recurring" | "installment" | "card" | "saving";
  type: TransactionType;
  title: string;
  amount: number;
  /** Recurrente, cuenta o regla de ahorro a la que lleva. */
  refId: string;
}

/**
 * Lo que viene entre `from` y `to`: recurrentes (y mensualidades a meses), fechas de pago de tarjetas y
 * préstamos con deuda, y ahorros programados. `balances` sirve para saber cuánto se debe hoy.
 */
export function paymentCalendar(
  recurring: RecurringRule[],
  accounts: Account[],
  balances: Record<string, number>,
  savings: SavingsRule[],
  from: Millis,
  to: Millis,
  now: Millis = Date.now(),
): PaymentEvent[] {
  const out: PaymentEvent[] = [];
  for (const r of recurring) {
    if (!r.active) continue;
    let k = r.installments ? r.installments.paid : 0;
    for (let d = r.nextRun, i = 0; d <= to && i < 400; d = addFrequency(d, r.frequency, anchorDay(r)), i++) {
      if (r.installments && k >= r.installments.total) break;
      k++;
      if (d < from) continue;
      out.push({
        date: d,
        kind: r.installments ? "installment" : "recurring",
        type: r.type,
        title: r.installments ? installmentNote(r.note, k, r.installments.total) : r.note || "",
        amount: r.amount,
        refId: r.id,
      });
    }
  }
  for (const a of accounts) {
    if (a.archived || !isDebtAccount(a) || !a.dueDay) continue;
    const owed = -(balances[a.id] ?? 0);
    if (owed <= 0) continue;
    // Solo el próximo pago: el siguiente depende de lo que gastes con la tarjeta.
    const d = nextMonthDay(a.dueDay, Math.max(from, now));
    if (d <= to) out.push({ date: d, kind: "card", type: "transfer", title: a.name, amount: a.type === "loan" && a.minPayment ? Math.min(owed, a.minPayment) : owed, refId: a.id });
  }
  for (const s of savings) {
    if (!s.active || !isScheduled(s) || !s.frequency || s.nextRun === undefined) continue;
    const end = savingsEndExclusive(s);
    for (let d = s.nextRun, n = savingsSeq(s), i = 0; d <= to && i < 400; d = nextSavingsDate(d, s.frequency, savingsAnchor(s)), n++, i++) {
      if (end !== undefined && d >= end) break;
      if (d >= from) out.push({ date: d, kind: "saving", type: "transfer", title: s.name, amount: savingsAmountAt(s, n), refId: s.id });
    }
  }
  return out.sort((a, b) => a.date - b.date || a.title.localeCompare(b.title));
}
