// Genera la lista de nombres de Material Symbols para el selector de iconos.
// Uso: node scripts/gen-icon-names.mjs  (tras actualizar el paquete material-symbols)
import { readFileSync, writeFileSync } from "node:fs";

const dts = readFileSync(new URL("../node_modules/material-symbols/index.d.ts", import.meta.url), "utf8");
const names = [...dts.matchAll(/^\s*"([a-z0-9_]+)",?$/gm)].map((m) => m[1]);
const out = `// Generado por scripts/gen-icon-names.mjs — no editar a mano.
// ${names.length} iconos de Material Symbols (Google).
export const MATERIAL_SYMBOL_NAMES: readonly string[] = ${JSON.stringify(names.join(","))}.split(",");
`;
writeFileSync(new URL("../src/components/ui/materialSymbolNames.ts", import.meta.url), out);
console.log(`${names.length} iconos`);
