import { describe, expect, it } from "vitest";
import { lastMonthDay, nextPayment } from "../utils/debts";
import { accountBalances } from "../utils/money";
import { account, day, tx } from "./fixtures";

// Tarjeta con corte el 15 y pago el 5 del mes siguiente.
const card = account({ id: "c", type: "credit_card", statementDay: 15, dueDay: 5 });
const pay = (txs: ReturnType<typeof tx>[], now: number, a = card) => nextPayment(a, accountBalances([a], txs)[a.id], txs, now);

describe("lastMonthDay", () => {
  it("toma el corte de este mes si ya llegó (hoy incluido) y si no el del mes pasado", () => {
    expect(new Date(lastMonthDay(15, day(2026, 12, 20))).getDate()).toBe(15);
    expect(new Date(lastMonthDay(15, day(2026, 12, 15))).getMonth()).toBe(11);
    expect(new Date(lastMonthDay(15, day(2026, 12, 10))).getMonth()).toBe(10);
  });
  it("en meses cortos usa el último día", () => {
    expect(new Date(lastMonthDay(31, day(2027, 3, 10))).getDate()).toBe(28);
  });
});

describe("nextPayment (tarjeta con corte)", () => {
  it("cobra solo lo comprado hasta el corte; lo de después va al siguiente", () => {
    const txs = [
      tx({ type: "expense", accountId: "c", amount: 1000_00, date: day(2026, 12, 10) }),
      tx({ type: "expense", accountId: "c", amount: 300_00, date: day(2026, 12, 18) }),
    ];
    const p = pay(txs, day(2026, 12, 20))!;
    expect(p.amount).toBe(1000_00);
    expect(new Date(p.date).getMonth()).toBe(0); // 5 de enero
    expect(new Date(p.date).getDate()).toBe(5);
    expect(p.statement).toMatchObject({ balance: 1000_00, paid: 0 });
    expect(p.overdue).toBe(false);
  });

  it("descuenta lo pagado después del corte y no pide nada si ya se cubrió", () => {
    const base = [tx({ type: "expense", accountId: "c", amount: 1000_00, date: day(2026, 12, 10) })];
    const partial = [...base, tx({ type: "transfer", accountId: "cash", toAccountId: "c", amount: 400_00, date: day(2026, 12, 22) })];
    expect(pay(partial, day(2026, 12, 23))!.amount).toBe(600_00);
    const full = [...base, tx({ type: "transfer", accountId: "cash", toAccountId: "c", amount: 1000_00, date: day(2026, 12, 22) })];
    expect(pay(full, day(2026, 12, 23))).toBeNull();
  });

  it("incluye el saldo inicial y marca vencido si pasó la fecha límite sin pagar", () => {
    const a = { ...card, initialBalance: -500_00 };
    const p = pay([], day(2027, 1, 8), a)!;
    expect(p.amount).toBe(500_00);
    expect(p.overdue).toBe(true);
  });
});

describe("nextPayment (sin corte)", () => {
  it("una tarjeta sin día de corte pide todo lo que se debe; un préstamo, su mínimo", () => {
    const noCut = account({ id: "n", type: "credit_card", dueDay: 10 });
    const txs = [tx({ type: "expense", accountId: "n", amount: 800_00, date: day(2026, 12, 1) })];
    expect(nextPayment(noCut, -800_00, txs, day(2026, 12, 3))!.amount).toBe(800_00);
    const loan = account({ id: "l", type: "loan", dueDay: 10, minPayment: 2000_00 });
    expect(nextPayment(loan, -50000_00, [], day(2026, 12, 3))!.amount).toBe(2000_00);
  });
  it("no hay pago si no se debe nada o no tiene fecha de pago", () => {
    expect(nextPayment(card, 0, [], day(2026, 12, 3))).toBeNull();
    expect(nextPayment(account({ id: "x", type: "credit_card" }), -100_00, [], day(2026, 12, 3))).toBeNull();
  });
});
