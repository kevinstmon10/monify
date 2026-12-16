import type { Millis, RecurringRule } from "../types/finance";
import { addFrequency } from "./dates";

/** Máximo de ocurrencias que se generan de golpe (p. ej. tras meses sin abrir la app). */
const MAX_CATCH_UP = 36;

/** Fechas pendientes de registrar para una regla hasta `now` y la siguiente fecha resultante. */
export function dueOccurrences(
  rule: Pick<RecurringRule, "nextRun" | "frequency" | "active" | "anchorDay">,
  now: Millis,
): { dates: Millis[]; nextRun: Millis } {
  const dates: Millis[] = [];
  let next = rule.nextRun;
  if (!rule.active) return { dates, nextRun: next };
  while (next <= now && dates.length < MAX_CATCH_UP) {
    dates.push(next);
    next = addFrequency(next, rule.frequency, anchorDay(rule));
  }
  return { dates, nextRun: next };
}

/** Día ancla de la regla; las reglas viejas usan el día de su próxima fecha. */
export function anchorDay(rule: Pick<RecurringRule, "nextRun" | "anchorDay">): number {
  return rule.anchorDay ?? new Date(rule.nextRun).getDate();
}

/** Id determinista del movimiento generado: evita duplicados si dos pestañas lo procesan a la vez. */
export function occurrenceId(ruleId: string, date: Millis): string {
  return `rec_${ruleId}_${date}`;
}

/** "Laptop (3/12)": la mensualidad número `k` de `total` de una compra a meses. */
export function installmentNote(note: string | undefined, k: number, total: number): string {
  return `${note?.trim() || "MSI"} (${k}/${total})`;
}
