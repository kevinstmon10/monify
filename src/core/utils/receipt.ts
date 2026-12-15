import { parseAmount } from "./csv";

const AMOUNT = /-?\d{1,3}(?:[.,\s]\d{3})*[.,]\d{2}(?!\d)|-?\d+[.,]\d{2}(?!\d)/g;
const TOTAL = /\b(total|importe|a pagar|amount due|balance due|grand total)\b/i;
const NOT_TOTAL = /sub\s*-?total|total\s+(art|items?|productos|piezas|ahorro|savings)|iva|impuesto|\btax\b|propina|tip|cambio|change|efectivo|cash/i;

const amountsIn = (line: string) => (line.match(AMOUNT) ?? []).map((m) => parseAmount(m.replace(/\s/g, ""))).filter((n): n is number => n !== null && n > 0);

/**
 * Adivina el total de un ticket a partir de sus líneas (OCR). Busca la línea "TOTAL"
 * (o su valor en la línea siguiente, el OCR suele separarlos); si no hay, el monto mayor.
 * Devuelve centavos o null.
 */
export function guessReceiptTotal(lines: string[]): number | null {
  const candidates: number[] = [];
  lines.forEach((line, i) => {
    if (!TOTAL.test(line) || NOT_TOTAL.test(line)) return;
    const here = amountsIn(line);
    candidates.push(...(here.length ? here : amountsIn(lines[i + 1] ?? "")));
  });
  if (candidates.length) return Math.max(...candidates);
  // Sin "TOTAL": el monto mayor, sin contar efectivo, cambio, IVA ni subtotal.
  const all = lines.filter((l) => !NOT_TOTAL.test(l)).flatMap(amountsIn);
  return all.length ? Math.max(...all) : null;
}

const MONTHS: Record<string, number> = {
  ene: 1, jan: 1, feb: 2, mar: 3, abr: 4, apr: 4, may: 5, jun: 6, jul: 7, ago: 8, aug: 8, sep: 9, set: 9, oct: 10, nov: 11, dic: 12, dec: 12,
};
const DAY = 24 * 3600 * 1000;

function makeDate(y: number, m: number, d: number): number | null {
  if (y < 100) y += 2000;
  if (m < 1 || m > 12 || d < 1 || d > 31) return null;
  const date = new Date(y, m - 1, d, 12);
  return date.getMonth() === m - 1 ? date.getTime() : null;
}

/**
 * Fecha de compra del ticket: 15/12/2026, 15-12-26, 2026-12-15, "15 dic 2026", "Dec 15, 2026".
 * Día primero salvo que no pueda serlo. Ignora fechas futuras y de hace más de un año (vigencias, caducidades).
 */
export function guessReceiptDate(lines: string[], now: number = Date.now()): number | null {
  const ok = (ms: number | null) => ms !== null && ms <= now + DAY && ms >= now - 366 * DAY;
  for (const line of lines) {
    const l = line.toLowerCase();
    let m = l.match(/\b(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})\b/);
    if (m) {
      const d = makeDate(+m[1], +m[2], +m[3]);
      if (ok(d)) return d;
    }
    m = l.match(/\b(\d{1,2})[-/.](\d{1,2})[-/.](\d{2}|\d{4})\b/);
    if (m) {
      const [a, b, y] = [+m[1], +m[2], +m[3]];
      const d = b > 12 ? makeDate(y, a, b) : makeDate(y, b, a);
      if (ok(d)) return d;
    }
    m = l.match(/\b(\d{1,2})\s*(?:de\s+)?([a-z]{3})[a-z]*\.?\s*(?:de\s+|,\s*)?(\d{4}|\d{2})\b/);
    if (m && MONTHS[m[2]]) {
      const d = makeDate(+m[3], MONTHS[m[2]], +m[1]);
      if (ok(d)) return d;
    }
    m = l.match(/\b([a-z]{3})[a-z]*\.?\s+(\d{1,2}),?\s+(\d{4})\b/);
    if (m && MONTHS[m[1]]) {
      const d = makeDate(+m[3], MONTHS[m[1]], +m[2]);
      if (ok(d)) return d;
    }
  }
  return null;
}

const NOT_MERCHANT = /\b(rfc|ticket|factura|fecha|hora|tel|tel[eé]fono|www|http|sucursal|folio|caja|cajero|cliente|bienvenid|gracias|c\.?p\.?|col\.?|calle|av\.?|avenida|regimen|r[eé]gimen|s\.?a\.? de|nit|cuit|recibo|receipt|store\s*#|no\.)\b/i;

/** Nombre del comercio: la primera línea con aspecto de nombre entre las primeras del ticket. */
export function guessMerchant(lines: string[]): string | null {
  for (const raw of lines.slice(0, 6)) {
    const line = raw.replace(/\s+/g, " ").trim();
    const letters = line.replace(/[^a-záéíóúüñ]/gi, "").length;
    if (letters < 3 || letters < line.length * 0.6 || NOT_MERCHANT.test(line)) continue;
    const name = line.slice(0, 40);
    // "OXXO TIENDAS" → "Oxxo Tiendas"; si ya trae minúsculas se respeta.
    return name === name.toUpperCase() ? name.toLowerCase().replace(/(^|\s)\S/g, (c) => c.toUpperCase()) : name;
  }
  return null;
}

/** Todo lo que se puede leer de un ticket. */
export function readReceipt(lines: string[], now: number = Date.now()) {
  return { total: guessReceiptTotal(lines), date: guessReceiptDate(lines, now), merchant: guessMerchant(lines) };
}
