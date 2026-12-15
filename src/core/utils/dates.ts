import type { Frequency, Millis } from "../types/finance";

export function startOfMonth(d: Date | Millis = new Date()): Millis {
  const x = new Date(d);
  return new Date(x.getFullYear(), x.getMonth(), 1).getTime();
}

export function endOfMonth(d: Date | Millis = new Date()): Millis {
  const x = new Date(d);
  return new Date(x.getFullYear(), x.getMonth() + 1, 1).getTime() - 1;
}

export function startOfDay(d: Date | Millis): Millis {
  const x = new Date(d);
  return new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
}

/**
 * Suma meses conservando el día cuando existe (31 ene + 1 mes = 28/29 feb).
 * `day` es el día ancla: sin él, 31 ene → 28 feb → 28 mar (se pierde el 31).
 */
export function addMonths(d: Millis, n: number, day = new Date(d).getDate()): Millis {
  const x = new Date(d);
  const target = new Date(x.getFullYear(), x.getMonth() + n, 1, x.getHours(), x.getMinutes());
  const lastDay = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate();
  target.setDate(Math.min(day, lastDay));
  return target.getTime();
}

export function addFrequency(d: Millis, f: Frequency, day?: number): Millis {
  if (f === "weekly") return d + 7 * 24 * 60 * 60 * 1000;
  if (f === "monthly") return addMonths(d, 1, day);
  return addMonths(d, 12, day);
}

export function isInMonth(d: Millis, month: Millis): boolean {
  return d >= startOfMonth(month) && d <= endOfMonth(month);
}

/** "2026-12-06" (fecha local) <-> millis, para inputs type="date". */
export function toDateInput(d: Millis): string {
  const x = new Date(d);
  const p = (n: number) => String(n).padStart(2, "0");
  return `${x.getFullYear()}-${p(x.getMonth() + 1)}-${p(x.getDate())}`;
}

export function fromDateInput(s: string): Millis {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y, m - 1, d, 12).getTime(); // mediodía: evita saltos por zona horaria
}
