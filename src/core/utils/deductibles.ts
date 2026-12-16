import { DEDUCTIBLE_KINDS, type Account, type DeductibleKind, type Transaction } from "../types/finance";

export interface DeductibleSummary {
  total: number;
  byKind: { kind: DeductibleKind; amount: number; count: number }[];
  /** Pagados desde una cuenta de efectivo: el SAT pide pago con tarjeta, transferencia o cheque. */
  cash: Transaction[];
  txs: Transaction[];
}

/** Gastos marcados como deducibles en el año (calendario), por tipo, del mayor al menor. */
export function deductibleSummary(txs: Transaction[], year: number, accountById: Map<string, Account>): DeductibleSummary {
  const from = new Date(year, 0, 1).getTime();
  const to = new Date(year + 1, 0, 1).getTime();
  const list = txs.filter((t) => t.type === "expense" && t.deductible && DEDUCTIBLE_KINDS.includes(t.deductible) && t.date >= from && t.date < to).sort((a, b) => b.date - a.date);
  const map = new Map<DeductibleKind, { amount: number; count: number }>();
  for (const t of list) {
    const k = map.get(t.deductible!) ?? { amount: 0, count: 0 };
    k.amount += t.amount;
    k.count++;
    map.set(t.deductible!, k);
  }
  return {
    total: list.reduce((s, t) => s + t.amount, 0),
    byKind: [...map].map(([kind, v]) => ({ kind, ...v })).sort((a, b) => b.amount - a.amount),
    cash: list.filter((t) => accountById.get(t.accountId)?.type === "cash"),
    txs: list,
  };
}
