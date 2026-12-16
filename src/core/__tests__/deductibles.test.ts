import { describe, expect, it } from "vitest";
import type { Account, Transaction } from "../types/finance";
import { deductibleSummary } from "../utils/deductibles";

const at = (y: number, m: number) => new Date(y, m - 1, 10, 12).getTime();
const tx = (id: string, amount: number, date: number, extra: Partial<Transaction> = {}) => ({ id, type: "expense", amount, accountId: "bank", date, currency: "MXN", createdAt: date, updatedAt: date, ...extra }) as Transaction;
const accounts = new Map([["bank", { id: "bank", type: "bank" }], ["cash", { id: "cash", type: "cash" }]] as [string, Account][]);

describe("deductibleSummary", () => {
  it("suma por tipo solo los gastos marcados del año y avisa los de efectivo", () => {
    const s = deductibleSummary(
      [
        tx("a", 100_000, at(2026, 3), { deductible: "medical" }),
        tx("b", 50_000, at(2026, 5), { deductible: "medical", accountId: "cash" }),
        tx("c", 300_000, at(2026, 8), { deductible: "tuition" }),
        tx("d", 999, at(2025, 12), { deductible: "medical" }),
        tx("e", 999, at(2026, 1)),
        tx("f", 999, at(2026, 1), { type: "income", deductible: "medical" }),
      ],
      2026,
      accounts,
    );
    expect(s.total).toBe(450_000);
    expect(s.byKind).toEqual([{ kind: "tuition", amount: 300_000, count: 1 }, { kind: "medical", amount: 150_000, count: 2 }]);
    expect(s.cash.map((t) => t.id)).toEqual(["b"]);
  });
});
