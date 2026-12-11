import { describe, expect, it } from "vitest";
import { monthEndProjection, monthReport } from "../utils/reports";
import { account, category, day, tx } from "./fixtures";

describe("monthReport", () => {
  it("compara contra el mes anterior y calcula la tasa de ahorro", () => {
    const cats = new Map([["food", category({ id: "food", name: "Comida" })]]);
    const txs = [
      tx({ type: "income", amount: 10000_00, date: day(2026, 12, 1) }),
      tx({ type: "expense", amount: 3000_00, categoryId: "food", date: day(2026, 12, 2) }),
      tx({ type: "expense", amount: 1000_00, categoryId: "food", date: day(2026, 11, 2) }),
    ];
    const r = monthReport(txs, day(2026, 12, 1), cats);
    expect(r.income).toBe(10000_00);
    expect(r.expense).toBe(3000_00);
    expect(r.savingsRate).toBeCloseTo(0.7);
    expect(r.expenseChanges[0]).toMatchObject({ categoryId: "food", current: 3000_00, previous: 1000_00 });
  });
});

describe("monthEndProjection", () => {
  it("proyecta gasto variable diario por los días restantes", () => {
    const accounts = [account({ id: "cash", initialBalance: 0 })];
    const txs = [
      tx({ type: "income", amount: 15000_00, date: day(2026, 12, 1) }),
      tx({ type: "expense", amount: 2250_00, date: day(2026, 12, 6) }),
    ];
    const p = monthEndProjection(accounts, txs, [], day(2026, 12, 8));
    expect(p.daysLeft).toBe(23);
    expect(p.variableExpense).toBe(Math.round((2250_00 / 8) * 23));
    expect(p.projectedBalance).toBe(12750_00 - p.variableExpense);
  });
});
