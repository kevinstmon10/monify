import type { Account, Category, Millis, Transaction, TransactionType } from "../types/finance";
import { categoryPath } from "./categories";

/** Lee CSV con comillas, saltos de línea dentro de campos y separador "," ";" o tabulador (se detecta). */
export function parseCsv(text: string): string[][] {
  const src = text.replace(/^﻿/, "");
  const firstLine = src.split(/\r?\n/, 1)[0] ?? "";
  const count = (ch: string) => (firstLine.match(new RegExp(`\\${ch}`, "g")) ?? []).length;
  const sep = [";", "\t", ","].reduce((best, ch) => (count(ch) > count(best) ? ch : best), ",");
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (quoted) {
      if (c === '"' && src[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (c === '"') quoted = false;
      else cell += c;
    } else if (c === '"' && cell === "") quoted = true;
    else if (c === sep) {
      row.push(cell.trim());
      cell = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && src[i + 1] === "\n") i++;
      row.push(cell.trim());
      if (row.some((x) => x !== "")) rows.push(row);
      row = [];
      cell = "";
    } else cell += c;
  }
  row.push(cell.trim());
  if (row.some((x) => x !== "")) rows.push(row);
  return rows;
}

const esc = (v: string) => (/[",;\n\r]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);

/** CSV con BOM para que Excel lo abra con acentos correctos. */
export function toCsv(rows: (string | number)[][]): string {
  return "﻿" + rows.map((r) => r.map((v) => esc(String(v))).join(",")).join("\r\n");
}

/** Filas de exportación de movimientos (montos en unidades, fechas AAAA-MM-DD). */
export function transactionsToRows(
  txs: Transaction[],
  ctx: { accountById: Map<string, Account>; categoryById: Map<string, Category>; typeLabel: (t: TransactionType) => string; headers: string[] },
): (string | number)[][] {
  const iso = (d: Millis) => {
    const x = new Date(d);
    return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}-${String(x.getDate()).padStart(2, "0")}`;
  };
  return [
    ctx.headers,
    ...[...txs]
      .sort((a, b) => a.date - b.date)
      .map((tx) => {
        const cat = tx.categoryId ? ctx.categoryById.get(tx.categoryId) : undefined;
        const signed = tx.type === "expense" ? -tx.amount : tx.amount;
        return [
          iso(tx.date),
          ctx.typeLabel(tx.type),
          (signed / 100).toFixed(2),
          ctx.accountById.get(tx.accountId)?.name ?? "",
          tx.toAccountId ? (ctx.accountById.get(tx.toAccountId)?.name ?? "") : "",
          cat ? categoryPath(cat, ctx.categoryById) : "",
          tx.note ?? "",
          (tx.tags ?? []).map((t) => `#${t}`).join(" "),
          tx.currency,
        ];
      }),
  ];
}

export type DateOrder = "dmy" | "mdy" | "ymd";

/** Adivina el orden de la fecha mirando los valores (si algún primer número > 12, es día). */
export function guessDateOrder(values: string[]): DateOrder {
  let dmy = 0;
  let mdy = 0;
  for (const v of values) {
    const p = v.trim().split(/[/.\-\s]+/);
    if (p.length < 3) continue;
    if (p[0].length === 4) return "ymd";
    if (+p[0] > 12) dmy++;
    else if (+p[1] > 12) mdy++;
  }
  return mdy > dmy ? "mdy" : "dmy";
}

const MONTHS: Record<string, number> = {
  ene: 1, jan: 1, feb: 2, mar: 3, abr: 4, apr: 4, may: 5, jun: 6, jul: 7, ago: 8, aug: 8, sep: 9, set: 9, oct: 10, nov: 11, dic: 12, dec: 12,
};

/** Fecha a mediodía local; null si no se entiende. Acepta 05/12/2026, 2026-12-05, 5-dic-2026. */
export function parseDate(v: string, order: DateOrder): Millis | null {
  const p = v.trim().toLowerCase().split(/[/.\-\s]+/).filter(Boolean);
  if (p.length < 3) return null;
  let y: number, m: number, d: number;
  if (order === "ymd" || p[0].length === 4) [y, m, d] = [+p[0], +p[1], +p[2]];
  else {
    const mid = isNaN(+p[1]) ? MONTHS[p[1].slice(0, 3)] : +p[1];
    if (order === "mdy" && !isNaN(+p[1])) [m, d] = [+p[0], +p[1]];
    else [d, m] = [+p[0], mid];
    y = +p[2].slice(0, 4);
  }
  if (y < 100) y += 2000;
  if (!(m >= 1 && m <= 12 && d >= 1 && d <= 31 && y > 1990 && y < 2200)) return null;
  const date = new Date(y, m - 1, d, 12);
  return date.getMonth() === m - 1 ? date.getTime() : null;
}

/** "$1,234.50", "-1.234,50", "(500)" → centavos con signo; null si no es número. */
export function parseAmount(v: string): number | null {
  let s = v.trim().replace(/[^\d.,\-()+]/g, "");
  if (!s) return null;
  const negative = s.startsWith("-") || (s.startsWith("(") && s.endsWith(")"));
  s = s.replace(/[()+-]/g, "");
  const lastDot = s.lastIndexOf(".");
  const lastComma = s.lastIndexOf(",");
  // El último separador con 1-2 dígitos detrás es el decimal.
  const decimalSep = lastComma > lastDot && s.length - lastComma <= 3 ? "," : lastDot > lastComma && s.length - lastDot <= 3 ? "." : null;
  const normalized = decimalSep ? s.split(decimalSep === "," ? "." : ",").join("").replace(decimalSep, ".") : s.replace(/[.,]/g, "");
  const n = Number(normalized);
  if (!Number.isFinite(n)) return null;
  return Math.round(n * 100) * (negative ? -1 : 1);
}

export interface ImportMapping {
  date: number;
  description: number;
  /** Una columna con signo (negativo = gasto)... */
  amount?: number;
  /** ...o dos columnas: cargos (gastos) y abonos (ingresos). */
  debit?: number;
  credit?: number;
  category?: number;
  dateOrder: DateOrder;
  /** Invierte el signo de la columna única (algunas tarjetas ponen los cargos en positivo). */
  invert?: boolean;
}

export interface ImportRow {
  line: number;
  date: Millis;
  type: Extract<TransactionType, "income" | "expense">;
  amount: number;
  note: string;
  categoryId?: string;
  duplicate: boolean;
}

/**
 * Convierte filas del CSV en movimientos. La categoría sale de la columna (por nombre) o,
 * si no hay, de la última vez que se usó la misma descripción. Marca como duplicado lo que
 * ya existe en la cuenta con misma fecha y monto.
 */
export function buildImport(
  rows: string[][],
  map: ImportMapping,
  ctx: { accountId: string; existing: Transaction[]; categories: Category[] },
): { items: ImportRow[]; errors: number[] } {
  const byName = new Map(ctx.categories.map((c) => [c.name.toLowerCase(), c]));
  const byNote = new Map<string, string>();
  for (const tx of [...ctx.existing].sort((a, b) => a.date - b.date)) {
    if (tx.note && tx.categoryId) byNote.set(tx.note.toLowerCase(), tx.categoryId);
  }
  const seen = new Set(ctx.existing.filter((t) => t.accountId === ctx.accountId).map((t) => `${new Date(t.date).toDateString()}|${t.amount}|${t.type}`));
  const items: ImportRow[] = [];
  const errors: number[] = [];
  rows.forEach((r, i) => {
    const date = parseDate(r[map.date] ?? "", map.dateOrder);
    let signed: number | null = null;
    if (map.amount !== undefined) {
      signed = parseAmount(r[map.amount] ?? "");
      if (signed !== null && map.invert) signed = -signed;
    } else {
      const d = map.debit !== undefined ? parseAmount(r[map.debit] ?? "") : null;
      const c = map.credit !== undefined ? parseAmount(r[map.credit] ?? "") : null;
      if (d) signed = -Math.abs(d);
      else if (c) signed = Math.abs(c);
    }
    if (date === null || signed === null || signed === 0) {
      errors.push(i + 1);
      return;
    }
    const type = signed < 0 ? "expense" : "income";
    const amount = Math.abs(signed);
    const note = (r[map.description] ?? "").replace(/\s+/g, " ").trim().slice(0, 140);
    const catName = map.category !== undefined ? (r[map.category] ?? "").split(/[›>/]/).pop()!.trim().toLowerCase() : "";
    let categoryId = catName ? byName.get(catName)?.id : undefined;
    if (!categoryId && note) categoryId = byNote.get(note.toLowerCase());
    if (categoryId && ctx.categories.find((c) => c.id === categoryId)?.kind !== type) categoryId = undefined;
    const key = `${new Date(date).toDateString()}|${amount}|${type}`;
    const duplicate = seen.has(key);
    seen.add(key);
    items.push({ line: i + 1, date, type, amount, note, categoryId, duplicate });
  });
  return { items, errors };
}

/** Adivina columnas por el encabezado ("Fecha", "Concepto", "Cargo", "Abono", "Monto"...). */
export function guessMapping(header: string[]): Partial<ImportMapping> {
  const find = (...words: string[]) => {
    const i = header.findIndex((h) => words.some((w) => h.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").includes(w)));
    return i >= 0 ? i : undefined;
  };
  const debit = find("cargo", "retiro", "debit", "egreso", "withdraw");
  const credit = find("abono", "deposito", "credit", "ingreso", "deposit");
  return {
    date: find("fecha", "date"),
    description: find("descrip", "concepto", "detalle", "nota", "description", "memo", "referencia"),
    amount: debit !== undefined || credit !== undefined ? undefined : find("monto", "importe", "cantidad", "amount", "valor"),
    debit,
    credit,
    category: find("categor"),
  };
}
