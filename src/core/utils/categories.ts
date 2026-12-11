import { DEFAULT_CATEGORIES } from "../defaults";
import type { Category, Locale } from "../types/finance";

const defaultsById = new Map(DEFAULT_CATEGORIES.map((c) => [c.id, c]));

/**
 * Traduce las categorías por defecto al idioma actual.
 * Si el usuario renombró una categoría (su nombre no coincide con ninguna
 * traducción por defecto), se respeta su nombre.
 */
export function localizeCategory(c: Category, locale: Locale): Category {
  const def = defaultsById.get(c.id);
  if (!def) return c;
  const isDefaultName = Object.values(def.name).includes(c.name);
  return isDefaultName && c.name !== def.name[locale] ? { ...c, name: def.name[locale] } : c;
}

export interface CategoryNode {
  category: Category;
  children: Category[];
}

/**
 * Agrupa las categorías en árbol (principal -> subcategorías), ordenado por nombre.
 * Una subcategoría cuyo padre ya no existe se trata como principal.
 */
export function categoryTree(categories: Category[], locale: Locale): CategoryNode[] {
  const byName = (a: Category, b: Category) => a.name.localeCompare(b.name, locale);
  const ids = new Set(categories.map((c) => c.id));
  const isRoot = (c: Category) => !c.parentId || !ids.has(c.parentId);
  const children = new Map<string, Category[]>();
  for (const c of categories) {
    if (isRoot(c)) continue;
    const list = children.get(c.parentId!) ?? [];
    list.push(c);
    children.set(c.parentId!, list);
  }
  return categories
    .filter(isRoot)
    .sort(byName)
    .map((category) => ({ category, children: (children.get(category.id) ?? []).sort(byName) }));
}

/** Árbol aplanado para listas y menús: cada principal seguida de sus subcategorías. */
export function flattenTree(tree: CategoryNode[]): { category: Category; depth: 0 | 1 }[] {
  return tree.flatMap((n) => [
    { category: n.category, depth: 0 as const },
    ...n.children.map((c) => ({ category: c, depth: 1 as const })),
  ]);
}

/** Id de la categoría principal (la propia si ya es principal). */
export function rootCategoryId(id: string, byId: Map<string, Category>): string {
  const parentId = byId.get(id)?.parentId;
  return parentId && byId.has(parentId) ? parentId : id;
}

/** Ids de la categoría y de todas sus subcategorías. */
export function categoryWithChildren(id: string, categories: Category[]): Set<string> {
  return new Set([id, ...categories.filter((c) => c.parentId === id).map((c) => c.id)]);
}

/** "Ocio › Videojuegos" para subcategorías; el nombre tal cual para las principales. */
export function categoryPath(c: Category, byId: Map<string, Category>): string {
  const parent = c.parentId ? byId.get(c.parentId) : undefined;
  return parent ? `${parent.name} › ${c.name}` : c.name;
}
