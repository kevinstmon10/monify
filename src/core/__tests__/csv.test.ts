import { describe, expect, it } from "vitest";
import { buildImport, guessDateOrder, guessMapping, parseAmount, parseCsv, parseDate, toCsv } from "../utils/csv";
import { category, day, tx } from "./fixtures";

describe("parseCsv", () => {
  it("detecta el separador y respeta comillas, comillas dobles y saltos de línea", () => {
    const rows = parseCsv('﻿Fecha;Concepto;Monto\n05/12/2026;"OXXO, SUC 12";-150.50\n06/12/2026;"Dice ""hola""\nmulti";10\n');
    expect(rows).toEqual([
      ["Fecha", "Concepto", "Monto"],
      ["05/12/2026", "OXXO, SUC 12", "-150.50"],
      ["06/12/2026", 'Dice "hola"\nmulti', "10"],
    ]);
  });
  it("toCsv agrega BOM y escapa", () => {
    expect(toCsv([["a", "b,c", 'd"e']])).toBe('﻿a,"b,c","d""e"');
  });
});

describe("parseAmount", () => {
  it.each([
    ["$1,234.50", 123450],
    ["-1.234,50", -123450],
    ["(500)", -50000],
    ["15,000.00", 1500000],
    ["1,5", 150],
    ["+20", 2000],
    ["abc", null],
  ])("%s → %s", (input, expected) => expect(parseAmount(input)).toBe(expected));
});

describe("fechas", () => {
  it("entiende varios formatos y rechaza fechas imposibles", () => {
    expect(parseDate("05/12/2026", "dmy")).toBe(day(2026, 12, 5));
    expect(parseDate("12/05/2026", "mdy")).toBe(day(2026, 12, 5));
    expect(parseDate("2026-12-05", "dmy")).toBe(day(2026, 12, 5));
    expect(parseDate("5-dic-2026", "dmy")).toBe(day(2026, 12, 5));
    expect(parseDate("31/02/2026", "dmy")).toBeNull();
  });
  it("adivina el orden", () => {
    expect(guessDateOrder(["05/12/2026", "13/12/2026"])).toBe("dmy");
    expect(guessDateOrder(["12/13/2026"])).toBe("mdy");
    expect(guessDateOrder(["2026-01-02"])).toBe("ymd");
  });
});

describe("buildImport", () => {
  const rows = parseCsv("Fecha,Concepto,Cargo,Abono\n05/12/2026,OXXO,150.50,\n13/12/2026,Nómina,,15000\nxx,mal,,\n");
  const map = { ...guessMapping(rows[0]), dateOrder: "dmy" as const };
  it("adivina columnas de cargo/abono", () => {
    expect(map).toMatchObject({ date: 0, description: 1, debit: 2, credit: 3 });
  });
  it("marca duplicados, toma la categoría del historial y reporta filas malas", () => {
    const existing = [tx({ type: "expense", amount: 15050, accountId: "a", date: day(2026, 12, 5), note: "OXXO", categoryId: "food" })];
    const r = buildImport(rows.slice(1), map as never, { accountId: "a", existing, categories: [category({ id: "food", name: "Comida" })] });
    expect(r.errors).toEqual([3]);
    expect(r.items[0]).toMatchObject({ type: "expense", amount: 15050, duplicate: true, categoryId: "food" });
    expect(r.items[1]).toMatchObject({ type: "income", amount: 1500000, duplicate: false });
  });
});
