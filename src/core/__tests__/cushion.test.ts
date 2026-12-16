import { describe, expect, it } from "vitest";
import type { Account, Transaction } from "../types/finance";
import { compoundGrowth, emergencyFund, monthlyYield } from "../utils/cushion";

const at = (y: number, m: number, d: number) => new Date(y, m - 1, d, 12).getTime();
const acc = (id: string, type: Account["type"], extra: Partial<Account> = {}) => ({ id, name: id, type, currency: "MXN", initialBalance: 0, archived: false, ...extra }) as Account;
const exp = (amount: number, date: number) => ({ id: `${date}`, type: "expense", amount, accountId: "b", date, currency: "MXN", createdAt: date, updatedAt: date }) as Transaction;

describe("emergencyFund", () => {
  const accounts = [acc("b", "bank"), acc("s", "savings"), acc("i", "investment"), acc("c", "credit_card"), acc("old", "bank", { archived: true })];
  const balances = { b: 3_000_000, s: 3_000_000, i: 9_000_000, c: -500_000, old: 9_000_000 };
  it("cuenta solo dinero disponible y promedia los meses completos", () => {
    const txs = [exp(1_000_000, at(2026, 9, 5)), exp(2_000_000, at(2026, 10, 5)), exp(3_000_000, at(2026, 11, 5)), exp(9_000_000, at(2026, 12, 2))];
    expect(emergencyFund(accounts, balances, txs, at(2026, 12, 15))).toEqual({ liquid: 6_000_000, monthly: 2_000_000, months: 3 });
  });
  it("sin gastos no inventa meses", () => {
    expect(emergencyFund(accounts, balances, [], at(2026, 12, 15)).months).toBeNull();
  });
});

describe("rendimientos", () => {
  it("monthlyYield ignora deudas y saldos negativos", () => {
    const accounts = [acc("nu", "savings", { interestRate: 12 }), acc("tdc", "credit_card", { interestRate: 60 }), acc("x", "bank", { interestRate: 10 })];
    expect(monthlyYield(accounts, { nu: 1_200_000, tdc: -100_000, x: -5 })).toBe(12_000);
  });
  it("compoundGrowth suma aportes y capitaliza cada mes", () => {
    expect(compoundGrowth(0, [100_000, 100_000], 12)).toEqual([101_000, 203_010]);
    expect(compoundGrowth(500, [0, 0], 0)).toEqual([500, 500]);
  });
});
