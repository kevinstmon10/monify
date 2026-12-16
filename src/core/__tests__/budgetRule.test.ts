import { describe, expect, it } from "vitest";
import type { Category, Transaction } from "../types/finance";
import { bucketOf, budgetRule } from "../utils/budgetRule";

const cat = (id: string, extra: Partial<Category> = {}) => ({ id, name: id, kind: "expense", icon: "category", color: "#000", createdAt: 0, updatedAt: 0, ...extra }) as Category;
const byId = new Map([cat("def_home"), cat("def_food"), cat("gym", { bucket: "needs" }), cat("rent_sub", { parentId: "def_home" }), cat("bar", { parentId: "def_food" }), cat("meds", { parentId: "def_food", bucket: "needs" })].map((c) => [c.id, c]));
const at = new Date(2026, 11, 10, 12).getTime();
const tx = (type: Transaction["type"], amount: number, categoryId?: string) => ({ id: `${type}${amount}`, type, amount, categoryId, accountId: "a", date: at, currency: "MXN", createdAt: at, updatedAt: at }) as Transaction;

describe("regla 50/30/20", () => {
  it("usa la categoría, luego la principal, luego el predeterminado", () => {
    expect(bucketOf("def_home", byId)).toBe("needs");
    expect(bucketOf("rent_sub", byId)).toBe("needs");
    expect(bucketOf("bar", byId)).toBe("wants");
    expect(bucketOf("meds", byId)).toBe("needs");
    expect(bucketOf("gym", byId)).toBe("needs");
    expect(bucketOf(undefined, byId)).toBe("wants");
  });
  it("reparte el mes contra el ingreso", () => {
    const r = budgetRule([tx("income", 100_000), tx("expense", 50_000, "def_home"), tx("expense", 30_000, "bar"), tx("transfer", 9_999)], new Date(2026, 11, 1).getTime(), byId);
    expect(r).toMatchObject({ income: 100_000, needs: 50_000, wants: 30_000, saved: 20_000 });
    expect(r.ratio?.saved).toBeCloseTo(0.2);
    expect(budgetRule([], new Date(2026, 11, 1).getTime(), byId).ratio).toBeNull();
  });
});
