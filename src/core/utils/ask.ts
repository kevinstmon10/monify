import type { Category, Millis, Transaction } from "../types/finance";
import { addMonths, endOfMonth, startOfDay, startOfMonth } from "./dates";
import { normalizeText } from "./filters";

/**
 * Preguntas como "¿cuánto gasté en uber en noviembre?" o "how much did I spend on food last month",
 * interpretadas en el teléfono (sin mandar tus datos a ningún servicio).
 */
export interface Question {
  kind: "expense" | "income";
  from: Millis;
  to: Millis;
  /** Categoría reconocida (con sus subcategorías se filtra al responder). */
  categoryId?: string;
  /** Texto a buscar en la descripción si no es una categoría. */
  term?: string;
}

const DAY = 86_400_000;
const MONTHS = [
  ["enero", "january", "ene", "jan"],
  ["febrero", "february", "feb"],
  ["marzo", "march", "mar"],
  ["abril", "april", "abr", "apr"],
  ["mayo", "may"],
  ["junio", "june", "jun"],
  ["julio", "july", "jul"],
  ["agosto", "august", "ago", "aug"],
  ["septiembre", "setiembre", "september", "sep", "sept"],
  ["octubre", "october", "oct"],
  ["noviembre", "november", "nov"],
  ["diciembre", "december", "dic", "dec"],
];
const INCOME = /\b(ingres\w*|gane|ganado|cobre|cobrado|recibi\w*|earn\w*|income|made|received)\b/;
const FILLER = new Set(
  (
    "cuanto cuanta cuantos cuantas que he ha llevo lleve gaste gastado gastamos gasto gastos gastar pague pagado pagamos " +
    "ingrese ingresado ingreso ingresos gane ganado cobre cobrado recibi recibido dinero total en de del la el los las un una mi mis por para con " +
    "how much did do i we spend spent spending on in at for the my of total money earn earned income made received what was is"
  ).split(" "),
);

/** Quita del texto el periodo que reconoce y devuelve el rango (por omisión, este mes). */
function period(t: string, now: Millis): { from: Millis; to: Millis; rest: string } {
  const today = startOfDay(now);
  const hit = (re: RegExp, from: Millis, to: Millis) => (re.test(t) ? { from, to, rest: t.replace(re, " ") } : null);
  const weekStart = today - ((new Date(now).getDay() + 6) % 7) * DAY;
  const year = new Date(now).getFullYear();
  const n = t.match(/\b(?:ultimos|last|past)\s+(\d{1,3})\s+(dias|days|meses|months)\b/);
  if (n) {
    const k = Number(n[1]);
    const from = /mes|month/.test(n[2]) ? addMonths(today, -k) : today - (k - 1) * DAY;
    return { from, to: now, rest: t.replace(n[0], " ") };
  }
  const fixed =
    hit(/\b(hoy|today)\b/, today, now) ??
    hit(/\b(ayer|yesterday)\b/, today - DAY, today - 1) ??
    hit(/\b(la semana pasada|semana pasada|last week)\b/, weekStart - 7 * DAY, weekStart - 1) ??
    hit(/\b(esta semana|this week)\b/, weekStart, now) ??
    hit(/\b(el mes pasado|mes pasado|last month)\b/, addMonths(startOfMonth(now), -1, 1), startOfMonth(now) - 1) ??
    hit(/\b(este mes|this month)\b/, startOfMonth(now), now) ??
    hit(/\b(el ano pasado|ano pasado|last year)\b/, new Date(year - 1, 0, 1).getTime(), new Date(year, 0, 1).getTime() - 1) ??
    hit(/\b(este ano|this year|en el ano)\b/, new Date(year, 0, 1).getTime(), now);
  if (fixed) return fixed;
  for (let m = 0; m < 12; m++) {
    const re = new RegExp(`\\b(?:de |en |in )?(${MONTHS[m].join("|")})\\b(?:\\s+(?:de |del )?(\\d{4}))?`);
    const found = t.match(re);
    // "mar" y "may" también son palabras comunes: solo cuentan los nombres completos o con año.
    if (!found || (found[1].length <= 3 && !found[2] && MONTHS[m][0] !== found[1])) continue;
    const y = found[2] ? Number(found[2]) : m > new Date(now).getMonth() ? year - 1 : year;
    const from = new Date(y, m, 1).getTime();
    return { from, to: Math.min(endOfMonth(from), now), rest: t.replace(found[0], " ") };
  }
  return { from: startOfMonth(now), to: now, rest: t };
}

export function parseQuestion(text: string, categories: Category[], now: Millis = Date.now()): Question {
  const t = normalizeText(text).replace(/[¿?¡!.,;:]/g, " ");
  const kind: Question["kind"] = INCOME.test(t) ? "income" : "expense";
  const { from, to, rest } = period(t, now);
  const words = rest.split(/\s+/).filter(Boolean);
  const padded = ` ${words.join(" ")} `;
  const cat = categories
    .filter((c) => c.kind === kind || !categories.some((o) => o.kind === kind && normalizeText(o.name) === normalizeText(c.name)))
    .map((c) => ({ c, name: normalizeText(c.name) }))
    .filter(({ name }) => name && padded.includes(` ${name} `))
    .sort((a, b) => b.name.length - a.name.length)[0]?.c;
  if (cat) return { kind, from, to, categoryId: cat.id };
  const term = words.filter((w) => !FILLER.has(w)).join(" ").trim();
  return { kind, from, to, ...(term ? { term } : {}) };
}

export interface Answer {
  total: number;
  count: number;
  /** Los movimientos que cuentan, del más reciente al más viejo. */
  txs: Transaction[];
}

export function answerQuestion(q: Question, txs: Transaction[], categoryIds: (id: string) => Set<string>): Answer {
  const cats = q.categoryId ? categoryIds(q.categoryId) : null;
  const term = q.term ? normalizeText(q.term) : "";
  const hits = txs
    .filter(
      (t) =>
        t.type === q.kind &&
        t.date >= q.from &&
        t.date <= q.to &&
        (!cats || (t.categoryId !== undefined && cats.has(t.categoryId))) &&
        (!term || normalizeText(`${t.note ?? ""} ${(t.tags ?? []).join(" ")}`).includes(term)),
    )
    .sort((a, b) => b.date - a.date);
  return { total: hits.reduce((s, t) => s + t.amount, 0), count: hits.length, txs: hits };
}
