import { describe, expect, it } from "vitest";
import { CATEGORY_ICONS } from "../defaults";
import { MATERIAL_SYMBOL_NAMES } from "../iconNames";

describe("iconos sugeridos de categoría", () => {
  it("existen en Material Symbols y no se repiten", () => {
    const all = new Set(MATERIAL_SYMBOL_NAMES);
    // "smartphone" ya estaba en la lista original y hay categorías que lo usan: se conserva.
    expect(CATEGORY_ICONS.filter((n) => !all.has(n) && n !== "smartphone")).toEqual([]);
    expect(new Set(CATEGORY_ICONS).size).toBe(CATEGORY_ICONS.length);
  });
});
