import { describe, expect, it } from "vitest";
import type { Account, Budget, Category, RecurringRule, SavingsRule, Transaction } from "../types/finance";
import { answerQuestion, parseQuestion } from "../utils/ask";
import { paymentCalendar } from "../utils/calendar";
import { findDuplicates } from "../utils/duplicates";
import { spendingInsights } from "../utils/insights";
import { budgetProgress } from "../utils/money";
import { netWorthHistory, pendingInstallments } from "../utils/networth";
import { applyRules } from "../utils/rules";
import { planSavings, roundupAmount } from "../utils/savings";
import { accountForCard } from "../brands";

const at = (y: number, m: number, d: number) => new Date(y, m - 1, d, 12).getTime();
const NOW = at(2026, 12, 15);
let n = 0;
const tx = (p: Partial<Transaction>): Transaction => ({
  id: `t${n++}`,
  type: "expense",
  amount: 10000,
  currency: "MXN",
  accountId: "cash",
  date: NOW,
  createdAt: p.date ?? NOW,
  updatedAt: NOW,
  ...p,
});
const cat = (id: string, name: string, kind: Category["kind"] = "expense"): Category => ({ id, name, kind, icon: "x", color: "#000", createdAt: 0, updatedAt: 0 });

describe("reglas", () => {
  it("usa la coincidencia más larga, sin acentos", () => {
    const rules = [
      { id: "1", match: "oxxo", categoryId: "tienda" },
      { id: "2", match: "Oxxo Gas", categoryId: "gasolina" },
    ];
    expect(applyRules(rules, "OXXO GAS Insurgentes")).toBe("gasolina");
    expect(applyRules(rules, "oxxo centro")).toBe("tienda");
    expect(applyRules(rules, "Café")).toBeUndefined();
  });
});

describe("duplicados", () => {
  it("cada movimiento cubre una fila", () => {
    const txs = [tx({ amount: 4500, date: at(2026, 12, 10) })];
    const rows = [
      { date: at(2026, 12, 11), amount: 4500, type: "expense" as const },
      { date: at(2026, 12, 11), amount: 4500, type: "expense" as const },
      { date: at(2026, 12, 20), amount: 4500, type: "expense" as const },
    ];
    expect([...findDuplicates(rows, txs)]).toEqual([0]);
  });
});

describe("avisos", () => {
  it("detecta una categoría arriba de lo normal y un gasto raro", () => {
    const txs: Transaction[] = [];
    for (const m of [9, 10, 11]) for (const d of [3, 8, 12, 20]) txs.push(tx({ categoryId: "food", amount: 30000, date: at(2026, m, d) }));
    txs.push(tx({ categoryId: "food", amount: 200000, date: at(2026, 12, 5) }));
    const ins = spendingInsights(txs, (id) => id, NOW);
    expect(ins.map((i) => i.kind).sort()).toEqual(["categoryUp", "unusual"]);
    const up = ins.find((i) => i.kind === "categoryUp")!;
    // Hasta el día 15 solías llevar 3 gastos de 300 = 900.
    expect(up.kind === "categoryUp" && up.usual).toBe(90000);
  });
});

describe("patrimonio", () => {
  it("separa activos y deudas por mes", () => {
    const accounts = [
      { id: "cash", type: "bank", initialBalance: 100000, archived: false },
      { id: "card", type: "credit_card", initialBalance: 0, archived: false },
    ] as Account[];
    const txs = [tx({ accountId: "card", amount: 30000, date: at(2026, 11, 20) })];
    const h = netWorthHistory(accounts, txs, 2, NOW);
    expect(h.map((p) => p.net)).toEqual([70000, 70000]);
    expect(h[1]).toMatchObject({ assets: 100000, debts: 30000 });
    expect(pendingInstallments([{ active: true, amount: 1000, installments: { total: 12, paid: 3 } } as RecurringRule])).toBe(9000);
  });
});

describe("calendario de pagos", () => {
  it("incluye recurrentes, mensualidades con su número y tarjetas", () => {
    const rec = [
      { id: "r", type: "expense", amount: 500, accountId: "cash", frequency: "monthly", nextRun: at(2026, 12, 20), active: true, note: "Netflix" },
      { id: "m", type: "expense", amount: 1000, accountId: "card", frequency: "monthly", nextRun: at(2026, 12, 18), active: true, note: "Laptop", installments: { total: 3, paid: 2 } },
    ] as RecurringRule[];
    const accounts = [{ id: "card", name: "Visa", type: "credit_card", dueDay: 25, initialBalance: 0, archived: false }] as Account[];
    const ev = paymentCalendar(rec, accounts, { card: -8000 }, [], at(2026, 12, 15), at(2027, 1, 31), NOW);
    expect(ev.map((e) => `${e.kind}:${e.title}`)).toEqual(["installment:Laptop (3/3)", "recurring:Netflix", "card:Visa", "recurring:Netflix"]);
  });
});

describe("presupuesto acumulable", () => {
  it("suma lo que sobró del mes anterior", () => {
    const b = { id: "b", categoryId: "food", amount: 100000, rollover: true, createdAt: at(2026, 11, 1), updatedAt: 0 } as Budget;
    const txs = [tx({ categoryId: "food", amount: 60000, date: at(2026, 11, 10) }), tx({ categoryId: "food", amount: 50000, date: at(2026, 12, 2) })];
    const p = budgetProgress(b, txs, NOW);
    expect(p.carry).toBe(40000);
    expect(p.remaining).toBe(90000);
    expect(budgetProgress({ ...b, rollover: false }, txs, NOW).remaining).toBe(50000);
  });
});

describe("redondeo", () => {
  it("aparta lo que falta para el múltiplo", () => {
    expect(roundupAmount(4730, 1000)).toBe(270);
    expect(roundupAmount(5000, 1000)).toBe(0);
    const rule = { id: "s", name: "Redondeo", trigger: "roundup", categoryId: "c", fromAccountId: "cash", accountId: "save", mode: "fixed", amount: 1000, appliedCount: 0, totalSaved: 0, cursor: 0, active: true } as SavingsRule;
    const [plan] = planSavings([rule], [tx({ amount: 4730 }), tx({ amount: 2000 }), tx({ amount: 999, accountId: "card" })], () => new Set(), "MXN", NOW);
    expect(plan.transfers.map((t) => t.amount)).toEqual([270]);
  });
});

describe("preguntas", () => {
  const cats = [cat("food", "Comida"), cat("trans", "Transporte"), cat("sal", "Salario", "income")];
  it("entiende categoría, texto y periodo", () => {
    const q = parseQuestion("¿Cuánto gasté en comida en noviembre?", cats, NOW);
    expect(q).toMatchObject({ kind: "expense", categoryId: "food", from: new Date(2026, 10, 1).getTime() });
    expect(parseQuestion("cuanto gaste en uber el mes pasado", cats, NOW)).toMatchObject({ term: "uber", from: new Date(2026, 10, 1).getTime() });
    expect(parseQuestion("how much did I earn this year", cats, NOW)).toMatchObject({ kind: "income", from: new Date(2026, 0, 1).getTime() });
    expect(parseQuestion("gastos en Oxxo", cats, NOW)).toMatchObject({ term: "oxxo", from: new Date(2026, 11, 1).getTime() });
  });
  it("suma los movimientos que coinciden", () => {
    const txs = [tx({ note: "Uber al trabajo", amount: 8000 }), tx({ note: "UBER Eats", amount: 12000 }), tx({ note: "Metro", amount: 500 })];
    const a = answerQuestion({ kind: "expense", from: at(2026, 12, 1), to: NOW, term: "uber" }, txs, (id) => new Set([id]));
    expect([a.total, a.count]).toEqual([20000, 2]);
  });
});

describe("brands", () => {
  it("finds a brand by whole words, longest match first", async () => {
    const { findBrand, SUBSCRIPTIONS, BANKS, accountBrand } = await import("../brands");
    expect(findBrand(SUBSCRIPTIONS, "NETFLIX.COM MX")?.id).toBe("netflix");
    expect(findBrand(SUBSCRIPTIONS, "Apple One familiar")?.id).toBe("apple_one");
    expect(findBrand(SUBSCRIPTIONS, "Maxi despensa")).toBeUndefined();
    expect(findBrand(BANKS, "Tarjeta Nu")?.id).toBe("nu");
    expect(findBrand(BANKS, "Nuevo ahorro")).toBeUndefined();
    expect(accountBrand({ name: "Débito BBVA" })?.id).toBe("bbva");
    expect(accountBrand({ name: "Mi cuenta", bank: "hsbc" })?.id).toBe("hsbc");
  });
});

describe("brand logos", () => {
  it("every logo belongs to a brand in the catalog", async () => {
    const { BRAND_LOGOS } = await import("../brandLogos");
    const { brandById } = await import("../brands");
    for (const id of Object.keys(BRAND_LOGOS)) expect(brandById(id), id).toBeDefined();
  });
});

describe("accountForCard", () => {
  const accounts = [
    { id: "a", name: "Nomina", bank: "santander" },
    { id: "b", name: "Tarjeta Nu" },
    { id: "c", name: "BBVA Azul" },
    { id: "d", name: "BBVA Oro", archived: true },
  ];
  it("matches by account name or by a single bank", () => {
    expect(accountForCard(accounts, "BBVA Azul")?.id).toBe("c");
    expect(accountForCard(accounts, "Nu")?.id).toBe("b");
    expect(accountForCard(accounts, "Santander LikeU")?.id).toBe("a");
  });
  it("does not guess", () => {
    expect(accountForCard(accounts, "HSBC")).toBeUndefined();
    expect(accountForCard(accounts, "")).toBeUndefined();
    expect(accountForCard([...accounts, { id: "e", name: "Santander Free", bank: "santander" }], "Santander LikeU")).toBeUndefined();
  });
  it("prefers the card linked by hand", () => {
    const linked = [...accounts, { id: "e", name: "Gastos", walletCard: "BBVA Azul" }];
    expect(accountForCard(linked, "bbva azul")?.id).toBe("e");
    expect(accountForCard(linked, "Santander LikeU")?.id).toBe("a");
  });
});
