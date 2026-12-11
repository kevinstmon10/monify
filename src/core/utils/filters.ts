import type { Account, Category, Millis, Transaction, TransactionType } from "../types/finance";
import { categoryWithChildren } from "./categories";

/** Filtros de la lista de movimientos (también los usan la exportación y los reportes). */
export interface TransactionFilter {
  /** Inicio y fin (inclusive) del periodo. */
  from?: Millis;
  to?: Millis;
  type?: TransactionType;
  accountId?: string;
  /** Id de categoría (incluye subcategorías) o "none" para sin categoría. */
  categoryId?: string;
  /** Etiqueta sin "#". */
  tag?: string;
  /** Centavos, inclusive. */
  minAmount?: number;
  maxAmount?: number;
  /** Texto libre: nota, categoría, cuenta, etiqueta o monto. */
  query?: string;
}

interface FilterContext {
  categories: Category[];
  categoryById: Map<string, Category>;
  accountById: Map<string, Account>;
}

/** Quita acentos y pasa a minúsculas para comparar ("Café" ≈ "cafe"). */
export function normalizeText(s: string): string {
  return s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
}

/** Normaliza una etiqueta: sin "#", sin espacios extra, minúsculas. */
export function normalizeTag(s: string): string {
  return normalizeText(s.replace(/^#+/, "")).replace(/\s+/g, "-");
}

export function filterTransactions(txs: Transaction[], f: TransactionFilter, ctx: FilterContext): Transaction[] {
  const catIds = f.categoryId && f.categoryId !== "none" ? categoryWithChildren(f.categoryId, ctx.categories) : null;
  const terms = normalizeText(f.query ?? "")
    .split(/\s+/)
    .filter(Boolean);

  const haystack = (tx: Transaction): string => {
    const cat = tx.categoryId ? ctx.categoryById.get(tx.categoryId) : undefined;
    const parent = cat?.parentId ? ctx.categoryById.get(cat.parentId) : undefined;
    return normalizeText(
      [
        tx.note,
        cat?.name,
        parent?.name,
        ctx.accountById.get(tx.accountId)?.name,
        tx.toAccountId ? ctx.accountById.get(tx.toAccountId)?.name : "",
        ...(tx.tags ?? []).map((t) => `#${t}`),
        (tx.amount / 100).toFixed(2),
      ]
        .filter(Boolean)
        .join(" "),
    );
  };

  return txs.filter((tx) => {
    if (f.from !== undefined && tx.date < f.from) return false;
    if (f.to !== undefined && tx.date > f.to) return false;
    if (f.type && tx.type !== f.type) return false;
    if (f.accountId && tx.accountId !== f.accountId && tx.toAccountId !== f.accountId) return false;
    if (f.categoryId) {
      if (f.categoryId === "none") {
        if (tx.categoryId || tx.type === "transfer") return false;
      } else if (!tx.categoryId || !catIds!.has(tx.categoryId)) return false;
    }
    if (f.tag && !(tx.tags ?? []).includes(f.tag)) return false;
    if (f.minAmount !== undefined && tx.amount < f.minAmount) return false;
    if (f.maxAmount !== undefined && tx.amount > f.maxAmount) return false;
    if (terms.length) {
      const h = haystack(tx);
      // Cada palabra debe aparecer en algún campo ("uber marzo" no; "uber transporte" sí).
      if (!terms.every((term) => h.includes(term.replace(/^\$/, "").replace(/,/g, "")))) return false;
    }
    return true;
  });
}

/** Todas las etiquetas usadas, de la más frecuente a la menos. */
export function allTags(txs: Transaction[]): string[] {
  const count = new Map<string, number>();
  for (const tx of txs) for (const t of tx.tags ?? []) count.set(t, (count.get(t) ?? 0) + 1);
  return [...count.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([t]) => t);
}
