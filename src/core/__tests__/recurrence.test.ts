import { describe, expect, it } from "vitest";
import type { RecurringRule, SavingsRule } from "../types/finance";
import { accountInUse } from "../utils/money";
import { addMonths } from "../utils/dates";
import { dueOccurrences } from "../utils/recurrence";
import { nextSavingsDate, planSavings, rollForward } from "../utils/savings";
import { day, tx } from "./fixtures";

const dates = (ms: number[]) => ms.map((d) => new Date(d).getDate());

describe("recurrentes mensuales", () => {
  it("un cargo del 31 vuelve al 31 después de febrero", () => {
    const rule = { nextRun: day(2027, 1, 31), frequency: "monthly" as const, active: true, anchorDay: 31 };
    const { dates: due, nextRun } = dueOccurrences(rule, day(2027, 5, 1));
    expect(dates(due)).toEqual([31, 28, 31, 30]);
    expect(new Date(nextRun).getMonth()).toBe(4);
    expect(new Date(nextRun).getDate()).toBe(31);
  });

  it("sin ancla usa el día de la próxima fecha (reglas viejas)", () => {
    const rule = { nextRun: day(2027, 1, 30), frequency: "monthly" as const, active: true };
    expect(dates(dueOccurrences(rule, day(2027, 3, 31)).dates)).toEqual([30, 28, 30]);
  });

  it("anual del 29 de febrero vuelve al 29 en bisiesto", () => {
    let d = day(2028, 2, 29);
    for (let i = 0; i < 4; i++) d = addMonths(d, 12, 29);
    expect(new Date(d).getDate()).toBe(29);
  });
});

describe("ahorro mensual por calendario", () => {
  it("el 31 no se queda en 28", () => {
    let d = day(2027, 1, 31);
    const out: number[] = [];
    for (let i = 0; i < 3; i++) out.push(new Date((d = nextSavingsDate(d, "monthly", 31))).getDate());
    expect(out).toEqual([28, 31, 30]);
  });

  it("al reanudar respeta el ancla", () => {
    const next = rollForward(day(2027, 1, 31), "monthly", day(2027, 3, 5), 31);
    expect(new Date(next).getDate()).toBe(31);
  });
});

describe("ahorro por depósito", () => {
  const rule = {
    id: "r", name: "x", trigger: "deposit" as const, categoryId: "salary", accountId: "save", mode: "fixed" as const,
    amount: 100_00, appliedCount: 0, seq: 0, totalSaved: 0, cursor: 1000, active: true, confirm: false, createdAt: 0, updatedAt: 0,
  };
  const income = (id: string, imported?: boolean) =>
    tx({ id, type: "income", amount: 5000_00, categoryId: "salary", accountId: "cash", createdAt: 2000, imported });

  it("los ingresos importados de un CSV no generan ahorro", () => {
    const plans = planSavings([rule], [income("csv", true)], () => new Set(["salary"]), "MXN");
    expect(plans).toEqual([]);
  });

  it("un ingreso registrado a mano sí genera ahorro", () => {
    const plans = planSavings([rule], [income("manual")], () => new Set(["salary"]), "MXN");
    expect(plans[0].transfers.map((t) => t.sourceTxId)).toEqual(["manual"]);
  });
});

describe("accountInUse", () => {
  const none = { transactions: [], recurring: [], savings: [] };
  it("una cuenta usada solo por un ahorro automático no se puede borrar", () => {
    const savings = [{ accountId: "save", fromAccountId: "cash" }] as SavingsRule[];
    expect(accountInUse("cash", { ...none, savings })).toBe("rules");
  });
  it("una cuenta destino de un recurrente no se puede borrar", () => {
    const recurring = [{ accountId: "cash", toAccountId: "card" }] as RecurringRule[];
    expect(accountInUse("card", { ...none, recurring })).toBe("rules");
  });
  it("los movimientos tienen prioridad y una cuenta libre se puede borrar", () => {
    expect(accountInUse("cash", { ...none, transactions: [tx({ type: "expense", amount: 1 })] })).toBe("transactions");
    expect(accountInUse("otra", none)).toBeNull();
  });
});
