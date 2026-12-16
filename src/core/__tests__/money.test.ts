import { describe, expect, it } from "vitest";
import { accountBalances, amountInput, budgetProgress, formatAmountTyping, summarize, toMinorUnits } from "../utils/money";
import { savingsAmountAt } from "../utils/savings";
import { account, day, tx } from "./fixtures";

describe("toMinorUnits", () => {
  it("convierte a centavos sin errores de punto flotante", () => {
    expect(toMinorUnits("19.99")).toBe(1999);
    expect(toMinorUnits("0.29")).toBe(29);
    expect(toMinorUnits("$ 1 500")).toBe(150000);
  });

  it("respeta los separadores del idioma", () => {
    expect(toMinorUnits("1,234.56", "es-MX")).toBe(123456);
    expect(toMinorUnits("1.234,56", "de-DE")).toBe(123456);
  });

  it("rechaza lo que no es un monto", () => {
    expect(() => toMinorUnits("")).toThrow();
    expect(() => toMinorUnits("abc")).toThrow();
  });

  it("ida y vuelta con amountInput", () => {
    expect(toMinorUnits(amountInput(123456, "es-MX"), "es-MX")).toBe(123456);
  });
});

describe("accountBalances", () => {
  it("suma ingresos, resta gastos y mueve transferencias entre cuentas", () => {
    const accounts = [account({ id: "cash", initialBalance: 1000 }), account({ id: "save" })];
    const txs = [
      tx({ type: "income", amount: 500, accountId: "cash" }),
      tx({ type: "expense", amount: 200, accountId: "cash" }),
      tx({ type: "transfer", amount: 300, accountId: "cash", toAccountId: "save" }),
    ];
    expect(accountBalances(accounts, txs)).toEqual({ cash: 1000, save: 300 });
  });

  it("ignora movimientos de cuentas que ya no existen", () => {
    expect(accountBalances([account({ id: "cash" })], [tx({ type: "income", amount: 5, accountId: "gone" })])).toEqual({ cash: 0 });
  });
});

describe("summarize", () => {
  it("las transferencias no cuentan como ingreso ni gasto", () => {
    const s = summarize([
      tx({ type: "income", amount: 1000 }),
      tx({ type: "expense", amount: 400 }),
      tx({ type: "transfer", amount: 300, toAccountId: "save" }),
    ]);
    expect(s).toMatchObject({ income: 1000, expense: 400, net: 600 });
  });
});

describe("budgetProgress", () => {
  const budget = { id: "b", categoryId: "food", amount: 1000, createdAt: 0, updatedAt: 0 };
  const spend = (amount: number, date = day(2026, 12, 10)) => tx({ type: "expense", amount, categoryId: "food", date });

  it("solo cuenta el mes pedido", () => {
    const p = budgetProgress(budget, [spend(300), spend(999, day(2026, 11, 30))], day(2026, 12, 1));
    expect(p).toMatchObject({ spent: 300, remaining: 700, status: "ok" });
  });

  it("avisa al 80 % y marca excedido arriba del 100 %", () => {
    expect(budgetProgress(budget, [spend(800)], day(2026, 12, 1)).status).toBe("warning");
    expect(budgetProgress(budget, [spend(1001)], day(2026, 12, 1))).toMatchObject({ status: "over", remaining: -1 });
  });
});

describe("savingsAmountAt", () => {
  it("fijo siempre igual; incremental sube un escalón por apartado", () => {
    expect(savingsAmountAt({ mode: "fixed", amount: 100 }, 5)).toBe(100);
    expect(savingsAmountAt({ mode: "incremental", amount: 100, step: 50 }, 0)).toBe(100);
    expect(savingsAmountAt({ mode: "incremental", amount: 100, step: 50 }, 3)).toBe(250);
  });
});

describe("formatAmountTyping", () => {
  it("agrupa miles mientras se escribe", () => {
    expect(formatAmountTyping("1000", "es-MX")).toBe("1,000");
    expect(formatAmountTyping("1,0000", "es-MX")).toBe("10,000");
    expect(formatAmountTyping("1234567.5", "es-MX")).toBe("1,234,567.5");
    expect(formatAmountTyping("12.345", "es-MX")).toBe("12.34");
    expect(formatAmountTyping("1,000,", "es-MX")).toBe("1,000.");
    expect(formatAmountTyping(".5", "es-MX")).toBe("0.5");
    expect(formatAmountTyping("-1500", "es-MX")).toBe("-1,500");
    expect(formatAmountTyping("", "es-MX")).toBe("");
    expect(formatAmountTyping("1234,5", "de-DE")).toBe("1.234,5");
    expect(toMinorUnits(formatAmountTyping("1234567.89", "es-MX"), "es-MX")).toBe(123456789);
  });
});
