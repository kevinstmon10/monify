import { describe, expect, it } from "vitest";
import type { Account, Budget, Category, RecurringRule, Transaction } from "../types/finance";
import { safeToSpend } from "../utils/spending";
import { budgetProgress } from "../utils/money";
import { statementToRows } from "../utils/statement";
import { toBase } from "../utils/fx";
import { installmentNote } from "../utils/recurrence";

const at = (m: number, d: number, h = 12) => new Date(2026, m - 1, d, h).getTime();
const acc = (id: string, type: Account["type"], initialBalance: number, extra: Partial<Account> = {}) => ({ id, name: id, type, currency: "MXN", initialBalance, archived: false, createdAt: 0, updatedAt: 0, ...extra }) as Account;
const tx = (p: Partial<Transaction>) => ({ id: Math.random().toString(), currency: "MXN", accountId: "bank", createdAt: 0, updatedAt: 0, date: at(12, 1), ...p }) as Transaction;

describe("safeToSpend", () => {
  const now = at(12, 22, 10); // quedan 10 días contando hoy
  it("reparte el dinero libre entre los días que quedan y descuenta lo de hoy", () => {
    const accounts = [acc("bank", "bank", 1_200_000), acc("card", "credit_card", -200_000, { dueDay: 28 }), acc("save", "savings", 5_000_000)];
    const rent = { id: "r", type: "expense", amount: 400_000, accountId: "bank", frequency: "monthly", nextRun: at(12, 30), active: true } as RecurringRule;
    const today = tx({ type: "expense", amount: 10_000, date: at(12, 22, 9) });
    const r = safeToSpend(accounts, [today], [rent], [], now);
    // 1,200,000 − 10,000 hoy = 1,190,000 en banco; +10,000 de hoy − 400,000 renta − 200,000 tarjeta = 600,000 / 10 días
    expect(r).toMatchObject({ cash: 1_190_000, committed: 600_000, daysLeft: 10, perDay: 60_000, spentToday: 10_000, leftToday: 50_000 });
  });
  it("no cuenta mensualidades ya terminadas", () => {
    const msi = { id: "m", type: "expense", amount: 100_000, accountId: "bank", frequency: "monthly", nextRun: at(12, 25), active: true, installments: { total: 3, paid: 3 } } as RecurringRule;
    expect(safeToSpend([acc("bank", "bank", 100_000)], [], [msi], [], now).committed).toBe(0);
  });
  it("reparte hasta el día antes del próximo ingreso", () => {
    const pay = { id: "p", type: "income", amount: 1_000_000, accountId: "bank", frequency: "monthly", nextRun: at(12, 26), active: true } as RecurringRule;
    const rent = { id: "r", type: "expense", amount: 400_000, accountId: "bank", frequency: "monthly", nextRun: at(12, 30), active: true } as RecurringRule;
    // Del 22 al 25: 4 días; la renta del 30 cae después del pago, así que ya no se aparta.
    const r = safeToSpend([acc("bank", "bank", 200_000)], [], [pay, rent], [], now);
    expect(r).toMatchObject({ toPayday: true, daysLeft: 4, committed: 0, incoming: 0, perDay: 50_000 });
    expect(new Date(r.until).getDate()).toBe(25);
  });
  it("si el ingreso es hoy, cuenta como entrada y reparte hasta el siguiente", () => {
    const pay = { id: "p", type: "income", amount: 100_000, accountId: "bank", frequency: "weekly", nextRun: at(12, 22, 9), active: true } as RecurringRule;
    expect(safeToSpend([acc("bank", "bank", 40_000)], [], [pay], [], now)).toMatchObject({ incoming: 100_000, daysLeft: 7, perDay: 20_000 });
  });
  it("aparta lo que queda de presupuestos aparte y no resta hoy sus gastos", () => {
    const cats = [{ id: "super", name: "Súper", kind: "expense" }, { id: "frutas", name: "Frutas", kind: "expense", parentId: "super" }] as Category[];
    const budget = { id: "b", categoryId: "super", amount: 300_000, separate: true, createdAt: 0, updatedAt: 0 } as Budget;
    const groceries = tx({ type: "expense", amount: 100_000, categoryId: "frutas", date: at(12, 22, 9) });
    const coffee = tx({ type: "expense", amount: 5_000, date: at(12, 22, 9) });
    // Banco 1,000,000 − 100,000 − 5,000 = 895,000; + 5,000 de hoy − 200,000 que le quedan al súper = 700,000 / 10 días.
    const r = safeToSpend([acc("bank", "bank", 1_000_000)], [groceries, coffee], [], [], now, { budgets: [budget], categories: cats });
    expect(r).toMatchObject({ reserved: 200_000, spentToday: 5_000, perDay: 70_000, leftToday: 65_000 });
  });
  it("un gasto ligado a un presupuesto cuenta en ese y no en el de su categoría", () => {
    const food = { id: "food", categoryId: "comida", amount: 100_000, createdAt: 0, updatedAt: 0 } as Budget;
    const trip = { id: "trip", categoryId: "viajes", amount: 500_000, separate: true, createdAt: 0, updatedAt: 0 } as Budget;
    const dinner = tx({ type: "expense", amount: 80_000, categoryId: "comida", budgetId: "trip", date: at(12, 22, 9) });
    expect(budgetProgress(food, [dinner], now).spent).toBe(0);
    expect(budgetProgress(trip, [dinner], now, new Set(["viajes"])).spent).toBe(80_000);
    // El viaje es aparte: la cena no resta de hoy.
    expect(safeToSpend([acc("bank", "bank", 1_000_000)], [dinner], [], [], now, { budgets: [food, trip] }).spentToday).toBe(0);
  });
  it("lo que no cuenta para hoy se reparte entre los días que quedan", () => {
    const tv = tx({ type: "expense", amount: 100_000, notDaily: true, date: at(12, 22, 9) });
    expect(safeToSpend([acc("bank", "bank", 1_100_000)], [tv], [], [], now)).toMatchObject({ spentToday: 0, perDay: 100_000, leftToday: 100_000 });
  });
});

describe("statementToRows", () => {
  it("toma fecha, descripción y el primer importe; los abonos positivos", () => {
    const rows = statementToRows(
      ["ESTADO DE CUENTA DICIEMBRE 2026", "02 DIC NETFLIX.COM 219.00 10,500.00", "05/12 SPEI RECIBIDO NOMINA $15,000.00 25,281.00", "SALDO ANTERIOR 10,719.00", "10 DIC SALDO 1,000.00"],
      at(12, 20),
    );
    expect(rows).toEqual([
      ["Fecha", "Descripción", "Monto"],
      ["02/12/2026", "NETFLIX.COM", "-219.00"],
      ["05/12/2026", "SPEI RECIBIDO NOMINA", "15000.00"],
    ]);
  });
  it("una fecha futura sin año es del año anterior", () => {
    expect(statementToRows(["28 DIC OXXO 50.00"], at(1, 5) + 365 * 86_400_000 * 0)[1][0]).toBe("28/12/2025");
  });
});

it("convierte a la moneda principal y numera mensualidades", () => {
  expect(toBase(5_000, 0.055)).toBe(90_909); // US$50 con 1 MXN = 0.055 USD
  expect(installmentNote("Laptop", 3, 12)).toBe("Laptop (3/12)");
});
