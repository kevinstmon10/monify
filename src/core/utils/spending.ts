import type { Account, Budget, Category, Millis, RecurringRule, SavingsRule, Transaction } from "../types/finance";
import { categoryWithChildren } from "./categories";
import { addFrequency, endOfMonth, startOfDay, startOfMonth } from "./dates";
import { nextPayment } from "./debts";
import { accountBalances, budgetProgress } from "./money";
import { anchorDay } from "./recurrence";
import { upcomingSavings } from "./savings";

/** Cuentas con dinero disponible para gastar: efectivo, banco y "otra". */
export const isSpendable = (a: Pick<Account, "type" | "archived">) => !a.archived && (a.type === "cash" || a.type === "bank" || a.type === "other");

/**
 * ¿El gasto sale de un presupuesto "aparte"? Si está ligado a un presupuesto, cuenta ese; si no, el de su categoría
 * (o de su categoría principal). Esos gastos no restan de "Puedes gastar hoy" ni del balance del mes.
 */
export function separateExpense(budgets: Budget[], categories: Category[]): (t: Pick<Transaction, "type" | "budgetId" | "categoryId">) => boolean {
  const ids = new Set<string>();
  const cats = new Set<string>();
  for (const b of budgets) {
    if (!b.separate) continue;
    ids.add(b.id);
    categoryWithChildren(b.categoryId, categories).forEach((c) => cats.add(c));
  }
  return (t) => t.type === "expense" && (t.budgetId ? ids.has(t.budgetId) : !!t.categoryId && cats.has(t.categoryId));
}

export interface SafeToSpend {
  /** Dinero hoy en cuentas para gastar. */
  cash: number;
  /** Lo que falta entrar en el periodo (recurrentes). */
  incoming: number;
  /** Lo que falta salir en el periodo: recurrentes, pagos de tarjeta y ahorros programados. */
  committed: number;
  /** Lo que queda en presupuestos "aparte" este mes: ya no está libre para el día a día. */
  reserved: number;
  /** Último momento del periodo: el día antes del próximo ingreso o, si no hay, fin de mes. */
  until: Millis;
  /** true si el periodo termina por el próximo ingreso (quincena o nómina). */
  toPayday: boolean;
  /** Días que quedan del periodo, contando hoy. */
  daysLeft: number;
  /** Presupuesto del día (antes de lo gastado hoy). */
  perDay: number;
  spentToday: number;
  /** Lo que queda para hoy; negativo si ya te pasaste. */
  leftToday: number;
}

const DAY = 86_400_000;

/**
 * Cuánto puedes gastar hoy sin quedarte corto hasta tu próximo ingreso (o fin de mes si no hay uno):
 * (dinero disponible + ingresos que faltan − recurrentes, pagos de tarjeta y ahorros que faltan − presupuestos aparte)
 * ÷ días que quedan. Lo gastado hoy se descuenta, salvo lo marcado "No cuenta para hoy" y lo de presupuestos aparte.
 */
export function safeToSpend(
  accounts: Account[],
  txs: Transaction[],
  recurring: RecurringRule[],
  savings: SavingsRule[],
  now: Millis = Date.now(),
  { budgets = [], categories = [] }: { budgets?: Budget[]; categories?: Category[] } = {},
): SafeToSpend {
  const today = startOfDay(now);
  const tomorrow = startOfDay(new Date(new Date(today).setDate(new Date(today).getDate() + 1)));
  const spendable = new Set(accounts.filter(isSpendable).map((a) => a.id));
  const balances = accountBalances(accounts, txs.filter((t) => t.date <= now));
  const cash = [...spendable].reduce((s, id) => s + (balances[id] ?? 0), 0);

  // Próxima quincena o nómina (ingreso recurrente a una cuenta para gastar, desde mañana): se reparte hasta el día antes.
  let payday: Millis | undefined;
  for (const r of recurring) {
    if (!r.active || r.type !== "income" || !spendable.has(r.accountId)) continue;
    let left = r.installments ? r.installments.total - r.installments.paid : Infinity;
    for (let d = r.nextRun, k = 0; k < 40 && left > 0 && d < tomorrow + 45 * DAY; d = addFrequency(d, r.frequency, anchorDay(r)), k++, left--) {
      if (d < tomorrow) continue;
      if (payday === undefined || d < payday) payday = startOfDay(d);
      break;
    }
  }
  const end = payday !== undefined ? payday - 1 : endOfMonth(now);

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

  // Tarjetas y préstamos con fecha de pago dentro del periodo (si no se pagan ya con un recurrente).
  for (const a of accounts) {
    if (paidByRule.has(a.id)) continue;
    const p = nextPayment(a, balances[a.id] ?? 0, txs, now);
    if (p && p.date <= end) committed += p.amount;
  }

  for (const u of upcomingSavings(savings, now, 6)) {
    if (u.date !== undefined && u.date >= today && u.date <= end && spendable.has(u.rule.fromAccountId ?? "") && !spendable.has(u.rule.accountId)) committed += u.amount;
  }

  // Presupuestos aparte: lo que les queda este mes no es para el día a día, y sus gastos salen de ahí.
  // shortcut: solo se aparta lo del mes en curso, aunque el periodo cruce al siguiente; si molesta, sumar el mes siguiente.
  let reserved = 0;
  for (const b of budgets) if (b.separate) reserved += Math.max(0, budgetProgress(b, txs, startOfMonth(now), categoryWithChildren(b.categoryId, categories)).remaining);
  const isSeparate = separateExpense(budgets, categories);

  const spentToday = txs
    .filter((t) => t.type === "expense" && t.date >= today && t.date <= now && spendable.has(t.accountId) && !t.recurringId && !t.notDaily && !isSeparate(t))
    .reduce((s, t) => s + t.amount, 0);
  const daysLeft = Math.round((startOfDay(end) - today) / DAY) + 1;
  const perDay = Math.max(0, Math.floor((cash + spentToday + incoming - committed - reserved) / daysLeft));
  return { cash, incoming, committed, reserved, until: end, toPayday: payday !== undefined, daysLeft, perDay, spentToday, leftToday: perDay - spentToday };
}
