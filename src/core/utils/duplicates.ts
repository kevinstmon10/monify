import type { Millis, Transaction, TransactionType } from "../types/finance";

const DAY = 86_400_000;

/**
 * Filas de una importación que ya están anotadas: mismo tipo y monto, a un día o menos de distancia.
 * Cada movimiento existente cubre una sola fila (dos cafés iguales el mismo día siguen siendo dos).
 */
export function findDuplicates(rows: { date: Millis; amount: number; type: TransactionType }[], txs: Transaction[]): Set<number> {
  const pool = new Map<string, Transaction[]>();
  for (const t of txs) {
    const k = `${t.type}|${t.amount}`;
    pool.set(k, [...(pool.get(k) ?? []), t]);
  }
  const used = new Set<string>();
  const dup = new Set<number>();
  rows.forEach((r, i) => {
    const match = (pool.get(`${r.type}|${r.amount}`) ?? [])
      .filter((t) => !used.has(t.id) && Math.abs(t.date - r.date) <= DAY + 1)
      .sort((a, b) => Math.abs(a.date - r.date) - Math.abs(b.date - r.date))[0];
    if (match) {
      used.add(match.id);
      dup.add(i);
    }
  });
  return dup;
}
