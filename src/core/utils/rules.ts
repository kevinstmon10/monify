import type { Category, CategoryRule, TransactionType } from "../types/finance";
import { predictCategory, type CategoryModel } from "./classify";
import { normalizeText } from "./filters";

/** Categoría según tus reglas: gana la coincidencia más larga ("oxxo gas" antes que "oxxo"). */
export function applyRules(rules: CategoryRule[] | undefined, note: string | undefined): string | undefined {
  if (!rules?.length || !note) return undefined;
  const text = normalizeText(note);
  let best: CategoryRule | undefined;
  for (const r of rules) {
    const m = normalizeText(r.match).trim();
    if (m && text.includes(m) && (!best || m.length > normalizeText(best.match).trim().length)) best = r;
  }
  return best?.categoryId;
}

/** Categoría sugerida para un texto: primero tus reglas, luego lo aprendido de tu historial (`model`). */
export function suggestCategory(
  rules: CategoryRule[] | undefined,
  model: CategoryModel | null,
  type: TransactionType,
  text: string,
  categoryById: Map<string, Category>,
): string | undefined {
  if (type === "transfer" || !text.trim()) return undefined;
  const ruled = applyRules(rules, text);
  if (ruled && categoryById.get(ruled)?.kind === type) return ruled;
  const guess = model ? predictCategory(model, text) : null;
  return guess && categoryById.get(guess.categoryId)?.kind === type ? guess.categoryId : undefined;
}
