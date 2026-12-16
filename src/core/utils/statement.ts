import type { Millis } from "../types/finance";

/**
 * Convierte el texto leído (OCR) de un estado de cuenta en PDF en filas de CSV
 * ["Fecha", "Descripción", "Monto"], listas para la pantalla de importar. Una fila es una línea que
 * empieza con fecha y termina con importes; con dos importes (movimiento y saldo) se toma el primero.
 * Los abonos se reconocen por palabras clave; todo lo demás es cargo (negativo).
 */

const MONTHS: Record<string, number> = {
  ene: 1, jan: 1, feb: 2, mar: 3, abr: 4, apr: 4, may: 5, jun: 6, jul: 7, ago: 8, aug: 8, sep: 9, set: 9, oct: 10, nov: 11, dic: 12, dec: 12,
};
const DATE = /^(\d{1,2})[/\-. ]([a-z]{3}|\d{1,2})(?:[a-z]*)(?:[/\-. ](\d{2,4}))?\b/i;
const AMOUNT = /-?\$?\s?\d{1,3}(?:[,\s]\d{3})*\.\d{2}\b|-?\$?\s?\d+\.\d{2}\b/g;
const CREDIT = /\b(abono|deposito|depósito|dep\.|spei recibido|transferencia recibida|pago recibido|su pago|gracias por su pago|nomina|nómina|reembolso|devoluci[oó]n|bonificaci[oó]n|intereses? ganados?|payment|deposit|refund|credit)\b/i;

const pad = (n: number) => String(n).padStart(2, "0");

/** Año que más aparece en el documento (los estados suelen poner las fechas sin año). */
function documentYear(lines: string[], now: Millis): number {
  const counts = new Map<number, number>();
  for (const l of lines) for (const m of l.matchAll(/\b(20\d{2})\b/g)) counts.set(+m[1], (counts.get(+m[1]) ?? 0) + 1);
  let best = new Date(now).getFullYear();
  let n = 0;
  for (const [y, c] of counts) if (c > n && y <= best) [best, n] = [y, c];
  return best;
}

export function statementToRows(lines: string[], now: Millis = Date.now()): string[][] {
  const year = documentYear(lines, now);
  const rows: string[][] = [["Fecha", "Descripción", "Monto"]];
  for (const raw of lines) {
    const line = raw.replace(/\s+/g, " ").trim();
    const d = line.match(DATE);
    if (!d) continue;
    const day = +d[1];
    const month = isNaN(+d[2]) ? MONTHS[d[2].slice(0, 3).toLowerCase()] : +d[2];
    let y = d[3] ? +d[3] : year;
    if (y < 100) y += 2000;
    if (!month || month > 12 || day < 1 || day > 31) continue;
    // Sin año en la línea y fecha futura: es del año anterior (estado de diciembre leído en enero).
    if (!d[3] && new Date(y, month - 1, day).getTime() > now + 86_400_000) y--;
    const rest = line.slice(d[0].length);
    const amounts = [...rest.matchAll(AMOUNT)];
    if (!amounts.length) continue;
    const first = amounts[0];
    const description = rest.slice(0, first.index).replace(/^[\s\d/.-]+(?=[A-Za-zÁÉÍÓÚÑ])/, "").replace(/[\s$-]+$/, "").trim();
    if (!description || /^(saldo|balance|total)\b/i.test(description)) continue;
    const value = first[0].replace(/[$\s,]/g, "").replace(/^-/, "");
    const negative = first[0].trim().startsWith("-") || !CREDIT.test(description);
    rows.push([`${pad(day)}/${pad(month)}/${y}`, description, `${negative ? "-" : ""}${value}`]);
  }
  return rows;
}
