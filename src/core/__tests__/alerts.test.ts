import { describe, expect, it } from "vitest";
import { computeAlerts } from "../utils/alerts";
import { account, day, tx } from "./fixtures";

const base = { savings: [], recurring: [], budgets: [], accounts: [], balances: {}, transactions: [], categories: [] };

describe("computeAlerts", () => {
  it("avisa de un presupuesto al 90 % o más", () => {
    const now = day(2026, 12, 8);
    const a = computeAlerts({
      ...base,
      now,
      budgets: [{ id: "b", categoryId: "food", amount: 1000_00, createdAt: 0, updatedAt: 0 } as never],
      transactions: [tx({ type: "expense", amount: 950_00, categoryId: "food", date: day(2026, 12, 3) })],
    });
    expect(a.map((x) => x.kind)).toEqual(["budget"]);
  });
  it("avisa de una tarjeta con pago en 3 días o menos y nada si no se debe", () => {
    const card = account({ id: "c", type: "credit_card", dueDay: 10 });
    const now = day(2026, 12, 8);
    expect(computeAlerts({ ...base, now, accounts: [card], balances: { c: -500_00 } }).map((x) => x.kind)).toEqual(["cardDue"]);
    expect(computeAlerts({ ...base, now, accounts: [card], balances: { c: 0 } })).toEqual([]);
  });
  it("incluye invitaciones a cuentas compartidas", () => {
    expect(computeAlerts({ ...base, invites: [{ id: "s", name: "Casa", ownerName: "Ana" }] })[0].kind).toBe("invite");
  });
});
