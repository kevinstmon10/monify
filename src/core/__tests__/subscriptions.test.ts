import { describe, expect, it } from "vitest";
import type { RecurringRule, Transaction } from "../types/finance";
import { detectSubscriptions } from "../utils/subscriptions";

let n = 0;
const at = (y: number, m: number, d: number) => new Date(y, m - 1, d, 12).getTime();
const tx = (note: string, amount: number, date: number, extra: Partial<Transaction> = {}): Transaction =>
  ({ id: `t${n++}`, type: "expense", amount, accountId: "a", categoryId: "subs", note, date, currency: "MXN", createdAt: date, updatedAt: date, ...extra }) as Transaction;
const now = at(2026, 12, 15);

describe("detectSubscriptions", () => {
  it("encuentra un cargo mensual estable y calcula el siguiente", () => {
    const [s, ...rest] = detectSubscriptions([tx("NETFLIX.COM 8829", 21900, at(2026, 9, 3)), tx("Netflix.com 1102", 21900, at(2026, 10, 3)), tx("NETFLIX.COM", 21900, at(2026, 11, 3)), tx("NETFLIX.COM", 21900, at(2026, 12, 3))], [], now);
    expect(rest).toEqual([]);
    expect(s).toMatchObject({ key: "netflix com", amount: 21900, count: 4, increased: false, tracked: false, nextDate: at(2027, 1, 3) });
  });

  it("marca la subida de precio", () => {
    const [s] = detectSubscriptions([tx("Spotify", 11500, at(2026, 9, 10)), tx("Spotify", 11500, at(2026, 10, 10)), tx("Spotify", 12900, at(2026, 11, 10))], [], now);
    expect(s).toMatchObject({ increased: true, amount: 12900, previousAmount: 11500 });
  });

  it("ignora compras frecuentes, montos variables, cargos viejos y los de un recurrente", () => {
    const oxxo = [1, 4, 9, 15, 20].map((d) => tx("Oxxo", 5000, at(2026, 11, d)));
    const luz = [tx("CFE luz", 30000, at(2026, 8, 5)), tx("CFE luz", 52000, at(2026, 9, 5)), tx("CFE luz", 41000, at(2026, 10, 5)), tx("CFE luz", 40000, at(2026, 11, 5))];
    const old = [tx("Gym", 50000, at(2026, 4, 1)), tx("Gym", 50000, at(2026, 5, 1)), tx("Gym", 50000, at(2026, 6, 1))];
    const auto = [9, 10, 11].map((m) => tx("Renta", 800000, at(2026, m, 1), { recurringId: "r1" }));
    expect(detectSubscriptions([...oxxo, ...luz, ...old, ...auto], [], now)).toEqual([]);
  });

  it("sabe si ya hay un recurrente que lo cubre", () => {
    const rule = { id: "r", type: "expense", amount: 9900, note: "Disney Plus", active: true } as RecurringRule;
    const [s] = detectSubscriptions([10, 11, 12].map((m) => tx("DISNEY PLUS", 9900, at(2026, m, 1))), [rule], now);
    expect(s.tracked).toBe(true);
  });
});

describe("aviso de suscripción más cara", () => {
  it("avisa solo si el cargo que subió es reciente", async () => {
    const { computeAlerts } = await import("../utils/alerts");
    const base = { savings: [], recurring: [], budgets: [], accounts: [], balances: {}, categories: [] };
    // Sube en el tercer cargo: hace 7 días (avisa) o hace 35 (ya no).
    const spotify = (m: number) => [tx("Spotify", 11500, at(2026, m, 8)), tx("Spotify", 11500, at(2026, m + 1, 8)), tx("Spotify", 12900, at(2026, m + 2, 8))];
    const fresh = computeAlerts({ ...base, transactions: spotify(10), now }).filter((a) => a.kind === "priceUp");
    expect(fresh).toMatchObject([{ note: "Spotify", amount: 12900, previous: 11500 }]);
    expect(computeAlerts({ ...base, transactions: spotify(9), now }).filter((a) => a.kind === "priceUp")).toEqual([]);
  });
});
