import { describe, expect, it } from "vitest";
import type { Account, Category, Transaction } from "../types/finance";
import { computeStat, statDelta } from "../utils/charts";

const now = new Date(2026, 11, 15, 12).getTime();
const day = (m: number, d: number) => new Date(2026, m, d, 10).getTime();
const tx = (p: Partial<Transaction>): Transaction => ({ id: Math.random().toString(), type: "expense", amount: 100, accountId: "a", date: day(11, 1), ...p }) as Transaction;
const accounts = [{ id: "a", name: "Banco", type: "bank", initialBalance: 1000 }, { id: "b", name: "Vieja", type: "cash", initialBalance: 500, archived: true }] as Account[];
const categories = [{ id: "food", name: "Comida" }, { id: "cafe", name: "Café", parentId: "food" }] as Category[];
const ctx = { categories, accounts, now };

describe("computeStat", () => {
  const txs = [
    tx({ amount: 3000, categoryId: "cafe", date: day(11, 3) }),
    tx({ amount: 999, categoryId: "other", date: day(11, 4) }),
    tx({ amount: 2000, categoryId: "food", date: day(10, 10) }),
    tx({ amount: 9999, categoryId: "food", date: day(10, 20) }), // después del día 15 del mes pasado: no cuenta al comparar
    tx({ type: "income", amount: 10000, date: day(11, 2) }),
  ];

  it("gasto de una categoría (con subcategorías) contra el mismo tramo del mes anterior", () => {
    const r = computeStat({ title: "", metric: "expense", period: "thisMonth", categoryId: "food" }, txs, ctx);
    expect(r).toEqual({ value: 3000, previous: 2000, unit: "money" });
    expect(statDelta(r)).toEqual({ value: 50, unit: "pct" });
  });

  it("tasa de ahorro en puntos y saldo actual sin comparación", () => {
    const rate = computeStat({ title: "", metric: "savingsRate", period: "thisMonth" }, txs, ctx);
    // El mes pasado no hubo ingresos: no hay tasa con qué comparar.
    expect(rate).toEqual({ value: 60, previous: null, unit: "percent" });
    expect(statDelta(rate)).toBeNull();
    const bal = computeStat({ title: "", metric: "balance", period: "thisMonth" }, txs, ctx);
    expect(bal).toEqual({ value: 1000 + 10000 - 3000 - 999 - 2000 - 9999, previous: null, unit: "money" });
  });

  it("sin datos previos no hay porcentaje", () => {
    expect(statDelta({ value: 10, previous: 0, unit: "money" })).toBeNull();
  });
});
