import type { Account, Millis } from "../types/finance";

export function isDebtAccount(a: Pick<Account, "type">): boolean {
  return a.type === "credit_card" || a.type === "loan";
}

/** Próxima fecha (a mediodía) en que cae el día `day` del mes, desde hoy. Meses cortos usan su último día. */
export function nextMonthDay(day: number, now: Millis = Date.now()): Millis {
  const d = new Date(now);
  const at = (y: number, m: number) => new Date(y, m, Math.min(day, new Date(y, m + 1, 0).getDate()), 12).getTime();
  const today = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const thisMonth = at(d.getFullYear(), d.getMonth());
  return thisMonth >= today ? thisMonth : at(d.getFullYear(), d.getMonth() + 1);
}

export interface Debt {
  id: string;
  name: string;
  /** Lo que se debe, en centavos (positivo). */
  balance: number;
  /** Tasa anual en %. */
  rate: number;
  /** Pago mínimo mensual en centavos. */
  minPayment: number;
}

/** Pago mínimo supuesto si no se capturó: 3 % del saldo o $200, lo que sea mayor (sin pasar del saldo). */
export function assumedMinPayment(balance: number): number {
  return Math.min(balance, Math.max(Math.round(balance * 0.03), 200_00));
}

/** Deudas a partir de las cuentas: tarjetas y préstamos con saldo negativo. */
export function debtsFromAccounts(accounts: Account[], balances: Record<string, number>): Debt[] {
  return accounts
    .filter((a) => !a.archived && isDebtAccount(a) && (balances[a.id] ?? 0) < 0)
    .map((a) => {
      const balance = -(balances[a.id] ?? 0);
      return { id: a.id, name: a.name, balance, rate: a.interestRate ?? 0, minPayment: a.minPayment ?? assumedMinPayment(balance) };
    });
}

export type DebtStrategy = "avalanche" | "snowball";

export interface DebtPlan {
  /** false si el presupuesto no alcanza ni para los mínimos o la deuda crece. */
  feasible: boolean;
  /** Meses hasta liquidar todo. */
  months: number;
  totalInterest: number;
  totalPaid: number;
  minimumTotal: number;
  /** Orden en que se liquidan y en qué mes (1 = el próximo). */
  payoff: { id: string; name: string; month: number; interest: number }[];
}

const MAX_MONTHS = 600;

/**
 * Simula mes a mes: se cobra el interés, se paga el mínimo de cada deuda y todo lo que sobra
 * del presupuesto va a la deuda objetivo. Avalancha: mayor tasa primero (paga menos interés).
 * Bola de nieve: menor saldo primero (victorias rápidas). Lo que se libera al liquidar una deuda
 * se suma a la siguiente.
 */
export function debtPlan(debts: Debt[], monthlyBudget: number, strategy: DebtStrategy): DebtPlan {
  const state = debts.filter((d) => d.balance > 0).map((d) => ({ ...d, interest: 0 }));
  const minimumTotal = state.reduce((s, d) => s + Math.min(d.minPayment, d.balance), 0);
  const order = [...state].sort((a, b) =>
    strategy === "avalanche" ? b.rate - a.rate || a.balance - b.balance : a.balance - b.balance || b.rate - a.rate,
  );
  const payoff: DebtPlan["payoff"] = [];
  let totalInterest = 0;
  let totalPaid = 0;
  if (state.length === 0) return { feasible: true, months: 0, totalInterest: 0, totalPaid: 0, minimumTotal, payoff };
  if (monthlyBudget < minimumTotal) return { feasible: false, months: 0, totalInterest: 0, totalPaid: 0, minimumTotal, payoff };

  let month = 0;
  while (order.some((d) => d.balance > 0) && month < MAX_MONTHS) {
    month++;
    const startTotal = order.reduce((s, d) => s + d.balance, 0);
    for (const d of order) {
      if (d.balance <= 0) continue;
      const i = Math.round((d.balance * d.rate) / 100 / 12);
      d.balance += i;
      d.interest += i;
      totalInterest += i;
    }
    let left = monthlyBudget;
    for (const d of order) {
      if (d.balance <= 0) continue;
      const pay = Math.min(d.balance, d.minPayment, left);
      d.balance -= pay;
      left -= pay;
      totalPaid += pay;
    }
    for (const d of order) {
      if (left <= 0) break;
      if (d.balance <= 0) continue;
      const pay = Math.min(d.balance, left);
      d.balance -= pay;
      left -= pay;
      totalPaid += pay;
    }
    for (const d of order) if (d.balance <= 0 && !payoff.some((p) => p.id === d.id)) payoff.push({ id: d.id, name: d.name, month, interest: d.interest });
    // Si después de pagar se debe más que al inicio del mes, el presupuesto no alcanza al interés.
    if (order.reduce((s, d) => s + Math.max(0, d.balance), 0) >= startTotal) {
      return { feasible: false, months: 0, totalInterest, totalPaid, minimumTotal, payoff };
    }
  }
  return { feasible: month < MAX_MONTHS, months: month, totalInterest, totalPaid, minimumTotal, payoff };
}
