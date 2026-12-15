import { describe, expect, it } from "vitest";
import type { Transaction } from "../types/finance";
import { predictCategory, tokenize, trainCategoryModel } from "../utils/classify";

let n = 0;
const tx = (note: string, categoryId: string, type: Transaction["type"] = "expense"): Transaction =>
  ({ id: `t${n++}`, type, amount: 100, accountId: "a", categoryId, note, date: n, currency: "MXN", createdAt: n, updatedAt: n }) as Transaction;

const history = [
  tx("Oxxo", "food"),
  tx("Oxxo refresco", "food"),
  tx("Soriana despensa", "food"),
  tx("Gasolina Pemex", "transport"),
  tx("Pemex magna", "transport"),
  tx("Uber al trabajo", "transport"),
  tx("Netflix", "subs"),
  tx("Sueldo", "salary", "income"),
];

describe("classifier", () => {
  const model = trainCategoryModel(history, "expense");
  it("normaliza acentos y quita palabras vacías", () => expect(tokenize("Café de la Esquina")).toEqual(["cafe", "esquina"]));
  it("descripción idéntica → misma categoría", () => expect(predictCategory(model, "OXXO")).toEqual({ categoryId: "food", confidence: 1 }));
  it("aprende de palabras sueltas dentro de un ticket entero", () => {
    expect(predictCategory(model, "Gasolinera PEMEX Sucursal 123 Magna 40.5 L")?.categoryId).toBe("transport");
  });
  it("no usa movimientos de otro tipo", () => expect(predictCategory(model, "Sueldo")).toBeNull());
  it("null si no reconoce ninguna palabra", () => expect(predictCategory(model, "Ferretería López")).toBeNull());
  it("null con muy poco historial", () => expect(predictCategory(trainCategoryModel([tx("Oxxo", "food")], "expense"), "Oxxo")).toBeNull());
});
