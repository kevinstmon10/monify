import { describe, expect, it } from "vitest";
import { debtPlan, nextMonthDay } from "../utils/debts";
import { day } from "./fixtures";

const debts = [
  { id: "a", name: "Tarjeta cara", balance: 10_000_00, rate: 60, minPayment: 500_00 },
  { id: "b", name: "Tarjeta chica", balance: 2_000_00, rate: 20, minPayment: 200_00 },
];

describe("debtPlan", () => {
  it("no es viable si el presupuesto no cubre los mínimos", () => {
    expect(debtPlan(debts, 500_00, "avalanche").feasible).toBe(false);
  });
  it("avalancha paga menos interés; bola de nieve liquida primero la chica", () => {
    const av = debtPlan(debts, 2_000_00, "avalanche");
    const sb = debtPlan(debts, 2_000_00, "snowball");
    expect(av.feasible && sb.feasible).toBe(true);
    expect(av.totalInterest).toBeLessThanOrEqual(sb.totalInterest);
    expect(sb.payoff[0].id).toBe("b");
    expect(av.payoff[0].id).toBe("a");
  });
});

describe("nextMonthDay", () => {
  it("ajusta meses cortos (31 → 28 de febrero)", () => {
    expect(new Date(nextMonthDay(31, day(2026, 2, 10))).getDate()).toBe(28);
  });
  it("si el día ya pasó, salta al mes siguiente", () => {
    expect(new Date(nextMonthDay(5, day(2026, 12, 8))).getMonth()).toBe(0);
  });
});
