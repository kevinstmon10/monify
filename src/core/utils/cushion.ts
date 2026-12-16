import type { Account, Millis, Transaction } from "../types/finance";
import { addMonths, startOfMonth } from "./dates";
import { inMonth, summarize } from "./money";

/** Cuentas que se pueden usar de inmediato en una emergencia (no inversiones ni deudas). */
const LIQUID = new Set<Account["type"]>(["cash", "bank", "savings"]);

export interface EmergencyFund {
  /** Dinero disponible en efectivo, bancos y ahorro (centavos). */
  liquid: number;
  /** Gasto mensual promedio de los últimos meses completos con gastos; 0 si no hay datos. */
  monthly: number;
  /** Meses de gastos que cubre `liquid`; `null` sin gasto mensual. */
  months: number | null;
}

/** Cuántos meses de gastos cubre lo que tienes disponible (promedio de hasta 3 meses completos). */
export function emergencyFund(accounts: Account[], balances: Record<string, number>, txs: Transaction[], now: Millis = Date.now()): EmergencyFund {
  const liquid = accounts
    .filter((a) => !a.archived && !a.sharedId && LIQUID.has(a.type))
    .reduce((s, a) => s + Math.max(0, balances[a.id] ?? 0), 0);
  const month = startOfMonth(now);
  const spent = [1, 2, 3].map((k) => summarize(inMonth(txs, addMonths(month, -k))).expense).filter((x) => x > 0);
  const monthly = spent.length ? Math.round(spent.reduce((s, x) => s + x, 0) / spent.length) : 0;
  return { liquid, monthly, months: monthly ? liquid / monthly : null };
}

/** Rendimiento aproximado de un mes: saldo positivo × tasa anual / 12, en cuentas que no son deuda. */
export function monthlyYield(accounts: Account[], balances: Record<string, number>): number {
  return Math.round(
    accounts
      .filter((a) => !a.archived && a.type !== "credit_card" && a.type !== "loan" && (a.interestRate ?? 0) > 0)
      .reduce((s, a) => s + (Math.max(0, balances[a.id] ?? 0) * (a.interestRate ?? 0)) / 100 / 12, 0),
  );
}

/**
 * Saldo acumulado al cierre de cada mes con aportes y rendimiento compuesto mensual.
 * `contributions[i]` es lo que se aparta en el mes i; el interés se calcula sobre el saldo al cierre.
 */
export function compoundGrowth(start: number, contributions: number[], annualRate: number): number[] {
  const r = annualRate / 100 / 12;
  let balance = start;
  return contributions.map((c) => (balance = Math.round((balance + c) * (1 + r))));
}
