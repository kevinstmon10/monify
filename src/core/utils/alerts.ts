import type { Account, Budget, Category, Millis, RecurringRule, SavingsRule, Transaction } from "../types/finance";
import { categoryWithChildren } from "./categories";
import { isDebtAccount, nextMonthDay } from "./debts";
import { startOfMonth } from "./dates";
import { budgetProgress } from "./money";
import { visiblePending } from "./savings";
import { detectSubscriptions } from "./subscriptions";

const DAY = 24 * 3600 * 1000;

export type AppAlert =
  | { id: string; kind: "savingsPending"; count: number; amount: number }
  | { id: string; kind: "recurringSoon"; rule: RecurringRule; date: Millis }
  | { id: string; kind: "budget"; budget: Budget; ratio: number; spent: number; limit: number }
  | { id: string; kind: "cardDue"; account: Account; date: Millis; owed: number }
  | { id: string; kind: "invite"; sharedId: string; name: string; ownerName: string }
  | { id: string; kind: "priceUp"; note: string; amount: number; previous: number; date: Millis };

/**
 * Avisos activos: ahorros por confirmar, recurrentes en los próximos 2 días,
 * presupuestos al 90 % o más, tarjetas con pago en los próximos 3 días y suscripciones que subieron.
 * El `id` incluye la fecha o el umbral, así un aviso ya mostrado no se repite.
 */
export function computeAlerts(input: {
  savings: SavingsRule[];
  recurring: RecurringRule[];
  budgets: Budget[];
  accounts: Account[];
  balances: Record<string, number>;
  transactions: Transaction[];
  categories: Category[];
  invites?: { id: string; name: string; ownerName: string }[];
  now?: Millis;
}): AppAlert[] {
  const now = input.now ?? Date.now();
  const out: AppAlert[] = [];

  for (const inv of input.invites ?? []) out.push({ id: `inv_${inv.id}`, kind: "invite", sharedId: inv.id, name: inv.name, ownerName: inv.ownerName });

  let count = 0;
  let amount = 0;
  for (const r of input.savings) for (const p of visiblePending(r, now)) {
    count++;
    amount += p.amount;
  }
  if (count) out.push({ id: `sav_${count}_${amount}`, kind: "savingsPending", count, amount });

  for (const r of input.recurring) {
    if (r.active && r.nextRun > now && r.nextRun - now <= 2 * DAY) out.push({ id: `rec_${r.id}_${r.nextRun}`, kind: "recurringSoon", rule: r, date: r.nextRun });
  }

  const month = startOfMonth(now);
  for (const b of input.budgets) {
    const p = budgetProgress(b, input.transactions, month, categoryWithChildren(b.categoryId, input.categories));
    if (p.ratio >= 0.9) out.push({ id: `bud_${b.id}_${month}_${p.ratio > 1 ? "over" : "90"}`, kind: "budget", budget: b, ratio: p.ratio, spent: p.spent, limit: p.limit });
  }

  for (const a of input.accounts) {
    const owed = -(input.balances[a.id] ?? 0);
    if (a.archived || !isDebtAccount(a) || !a.dueDay || owed <= 0) continue;
    const date = nextMonthDay(a.dueDay, now);
    if (date - now <= 3 * DAY) out.push({ id: `card_${a.id}_${date}`, kind: "cardDue", account: a, date, owed });
  }
  // Suscripciones que subieron en su último cargo (de las dos últimas semanas, para no avisar tarde).
  for (const s of detectSubscriptions(input.transactions, input.recurring, now)) {
    if (s.increased && now - s.lastDate <= 14 * DAY)
      out.push({ id: `subup_${s.key}_${s.lastDate}`, kind: "priceUp", note: s.note, amount: s.amount, previous: s.previousAmount, date: s.lastDate });
  }
  return out;
}
