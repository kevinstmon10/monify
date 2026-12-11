import { describe, expect, it } from "vitest";
import { allTags, filterTransactions, normalizeTag } from "../utils/filters";
import { account, category, tx } from "./fixtures";

const cats = [category({ id: "food", name: "Comida" }), category({ id: "cafe", name: "Café", parentId: "food" })];
const ctx = { categories: cats, categoryById: new Map(cats.map((c) => [c.id, c])), accountById: new Map([["cash", account({ id: "cash", name: "Efectivo" })]]) };
const txs = [
  tx({ type: "expense", amount: 4500, categoryId: "cafe", note: "Latte grande", tags: ["viaje"] }),
  tx({ type: "expense", amount: 20000, categoryId: "food", note: "Súper" }),
  tx({ type: "income", amount: 100000, note: "Nómina" }),
];

describe("filterTransactions", () => {
  it("busca sin acentos y con varias palabras", () => {
    expect(filterTransactions(txs, { query: "cafe latte" }, ctx).map((t) => t.note)).toEqual(["Latte grande"]);
    expect(filterTransactions(txs, { query: "super" }, ctx)).toHaveLength(1);
  });
  it("una categoría incluye sus subcategorías", () => {
    expect(filterTransactions(txs, { categoryId: "food" }, ctx)).toHaveLength(2);
  });
  it("filtra por etiqueta, tipo y montos", () => {
    expect(filterTransactions(txs, { query: "#viaje" }, ctx)).toHaveLength(1);
    expect(filterTransactions(txs, { type: "income" }, ctx)).toHaveLength(1);
    expect(filterTransactions(txs, { minAmount: 10000, maxAmount: 50000 }, ctx)).toHaveLength(1);
  });
  it("normaliza etiquetas", () => {
    expect(normalizeTag("#Mi Boda")).toBe("mi-boda");
    expect(allTags(txs)).toEqual(["viaje"]);
  });
});
