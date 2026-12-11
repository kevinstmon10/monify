import type { Account, Category, Transaction } from "../types/finance";

let n = 0;
/** Mediodía local de una fecha (mes 1-12), para evitar líos de zona horaria. */
export const day = (y: number, m: number, d: number) => new Date(y, m - 1, d, 12).getTime();

export function tx(p: Partial<Transaction> & Pick<Transaction, "type" | "amount">): Transaction {
  n++;
  return { id: `t${n}`, currency: "MXN", accountId: "cash", date: day(2026, 12, 1), createdAt: n, updatedAt: n, ...p };
}

export function account(p: Partial<Account> & Pick<Account, "id">): Account {
  return { name: p.id, type: "bank", currency: "MXN", initialBalance: 0, archived: false, createdAt: 0, updatedAt: 0, ...p };
}

export function category(p: Partial<Category> & Pick<Category, "id" | "name">): Category {
  return { kind: "expense", icon: "x", color: "#000", createdAt: 0, updatedAt: 0, ...p } as Category;
}
