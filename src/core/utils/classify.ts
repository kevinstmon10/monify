import type { Transaction, TransactionType } from "../types/finance";

/**
 * Clasificador de categoría que aprende del historial del propio usuario (Naive Bayes multinomial
 * sobre las palabras de la descripción). Corre en el dispositivo, sin modelos descargados:
 * si siempre pones "OXXO" en Comida, el próximo ticket de OXXO cae en Comida.
 */

const STOP = new Set(["de", "del", "la", "las", "los", "el", "en", "con", "por", "para", "and", "the", "for", "pago", "compra", "total"]);

export function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[áàä]/g, "a")
    .replace(/[éèë]/g, "e")
    .replace(/[íìï]/g, "i")
    .replace(/[óòö]/g, "o")
    .replace(/[úùü]/g, "u")
    .replace(/ñ/g, "n")
    .split(/[^a-z]+/)
    .filter((w) => w.length >= 3 && !STOP.has(w));
}

export interface CategoryModel {
  /** Descripción exacta (normalizada) → categoría usada la última vez. */
  exact: Map<string, string>;
  docs: Map<string, number>;
  words: Map<string, Map<string, number>>;
  wordTotals: Map<string, number>;
  vocab: Set<string>;
  n: number;
}

/** Entrena con los movimientos de un tipo (los más recientes primero pesan igual; se usan hasta `limit`). */
export function trainCategoryModel(txs: Transaction[], type: TransactionType, limit = 2000): CategoryModel {
  const model: CategoryModel = { exact: new Map(), docs: new Map(), words: new Map(), wordTotals: new Map(), vocab: new Set(), n: 0 };
  const sample = txs.filter((t) => t.type === type && t.categoryId && t.note).sort((a, b) => b.date - a.date).slice(0, limit);
  for (const tx of [...sample].reverse()) {
    const cat = tx.categoryId!;
    const tokens = tokenize(tx.note!);
    if (!tokens.length) continue;
    model.exact.set(tokens.join(" "), cat);
    model.n++;
    model.docs.set(cat, (model.docs.get(cat) ?? 0) + 1);
    const w = model.words.get(cat) ?? new Map<string, number>();
    for (const tok of tokens) {
      w.set(tok, (w.get(tok) ?? 0) + 1);
      model.vocab.add(tok);
    }
    model.words.set(cat, w);
    model.wordTotals.set(cat, (model.wordTotals.get(cat) ?? 0) + tokens.length);
  }
  return model;
}

/**
 * Categoría más probable para un texto, o null si no hay base suficiente.
 * Solo cuentan palabras que el modelo ya vio: el resto del ticket (direcciones, códigos) no sesga.
 */
export function predictCategory(model: CategoryModel, text: string, minConfidence = 0.6): { categoryId: string; confidence: number } | null {
  if (model.n < 3) return null;
  const tokens = tokenize(text);
  const exact = model.exact.get(tokens.join(" "));
  if (exact) return { categoryId: exact, confidence: 1 };
  const known = tokens.filter((t) => model.vocab.has(t));
  if (!known.length) return null;
  const V = model.vocab.size;
  const scores: [string, number][] = [];
  for (const [cat, docs] of model.docs) {
    const w = model.words.get(cat)!;
    const total = model.wordTotals.get(cat)!;
    let s = Math.log(docs / model.n);
    for (const t of known) s += Math.log(((w.get(t) ?? 0) + 1) / (total + V));
    scores.push([cat, s]);
  }
  const max = Math.max(...scores.map(([, s]) => s));
  const sum = scores.reduce((acc, [, s]) => acc + Math.exp(s - max), 0);
  const [best, bestScore] = scores.reduce((a, b) => (b[1] > a[1] ? b : a));
  const confidence = Math.exp(bestScore - max) / sum;
  return confidence >= minConfidence ? { categoryId: best, confidence } : null;
}
