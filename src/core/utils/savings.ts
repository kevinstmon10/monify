import type { CurrencyCode, Frequency, Millis, PendingSaving, RecurringRule, SavingsFrequency, SavingsRule, Transaction } from "../types/finance";
import { addFrequency, addMonths } from "./dates";

const DAY = 86_400_000;

/** Fin (exclusivo) del último día de la regla. */
export function savingsEndExclusive(rule: Pick<SavingsRule, "endDate">): Millis | undefined {
  return rule.endDate === undefined ? undefined : rule.endDate + DAY;
}

export const SAVINGS_FREQUENCIES: SavingsFrequency[] = ["weekly", "semimonthly", "monthly"];

/** Máximo de apartados que se registran de golpe (p. ej. tras meses sin abrir la app). */
const MAX_CATCH_UP = 60;

export function isScheduled(rule: Pick<SavingsRule, "trigger">): boolean {
  return rule.trigger === "schedule";
}

export function isRoundup(rule: Pick<SavingsRule, "trigger">): boolean {
  return rule.trigger === "roundup";
}

/** Lo que falta para llegar al siguiente múltiplo de `unit`: 47.30 con unidad 10 → 2.70. */
export function roundupAmount(amount: number, unit: number): number {
  if (unit <= 0) return 0;
  const rest = amount % unit;
  return rest === 0 ? 0 : unit - rest;
}

/**
 * Siguiente fecha del calendario. Quincenal: el 15 y el último día de cada mes
 * (como se paga la quincena en México); una fecha intermedia salta al siguiente de esos dos días.
 */
export function nextSavingsDate(d: Millis, f: SavingsFrequency, anchor?: number): Millis {
  if (f === "weekly") return d + 7 * DAY;
  if (f === "monthly") return addMonths(d, 1, anchor);
  const x = new Date(d);
  const y = x.getFullYear();
  const m = x.getMonth();
  const last = new Date(y, m + 1, 0).getDate();
  const day = x.getDate();
  if (day < 15) return new Date(y, m, 15, 12).getTime();
  if (day < last) return new Date(y, m, last, 12).getTime();
  return new Date(y, m + 1, 15, 12).getTime();
}

/** Día ancla del calendario mensual; las reglas viejas usan el día de su próxima fecha. */
export function savingsAnchor(rule: Pick<SavingsRule, "nextRun" | "anchorDay">): number | undefined {
  return rule.anchorDay ?? (rule.nextRun !== undefined ? new Date(rule.nextRun).getDate() : undefined);
}

/** Primera fecha del calendario que no ha pasado (para reanudar sin apartar lo atrasado). */
export function rollForward(d: Millis, f: SavingsFrequency, now: Millis, day?: number): Millis {
  const today = new Date(now);
  const startToday = new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime();
  let next = d;
  for (let i = 0; next < startToday && i < 2000; i++) next = nextSavingsDate(next, f, day);
  return next;
}

/** Monto que aportará la regla en su aplicación número `n` (0 = la primera). */
export function savingsAmountAt(rule: Pick<SavingsRule, "mode" | "amount" | "step">, n: number): number {
  return rule.mode === "incremental" ? rule.amount + (rule.step ?? 0) * n : rule.amount;
}

/** Apartados ya generados (escalón actual del incremental). */
export function savingsSeq(rule: Pick<SavingsRule, "seq" | "appliedCount">): number {
  return rule.seq ?? rule.appliedCount;
}

/** Monto del próximo apartado. */
export function nextSavingsAmount(rule: SavingsRule): number {
  return savingsAmountAt(rule, savingsSeq(rule));
}

/** Suma de los apartados pendientes de confirmar. */
export function pendingTotal(rule: Pick<SavingsRule, "pending">): number {
  return (rule.pending ?? []).reduce((s, p) => s + p.amount, 0);
}

/** Pendientes visibles ahora (los pospuestos aparecen al llegar su fecha). */
export function visiblePending(rule: Pick<SavingsRule, "pending">, now = Date.now()): PendingSaving[] {
  return (rule.pending ?? []).filter((p) => !p.snoozedUntil || p.snoozedUntil <= now).sort((a, b) => a.date - b.date);
}

/** Id determinista de la transferencia de ahorro (evita duplicados entre pestañas). */
export function savingsTxId(ruleId: string, sourceTxId: string): string {
  return `sav_${ruleId}_${sourceTxId}`;
}

export interface SavingsTransfer {
  id: string;
  amount: number;
  date: Millis;
  fromAccountId: string;
  currency: CurrencyCode;
  /** Depósito que lo disparó (solo reglas por depósito). */
  sourceTxId?: string;
}

export interface SavingsPlan {
  rule: SavingsRule;
  /** Transferencias a crear (sin timestamps). */
  transfers: SavingsTransfer[];
  /** Apartados que esperan confirmación (reglas con `confirm`). */
  pending: PendingSaving[];
  appliedCount: number;
  totalSaved: number;
  seq: number;
  /** Campo de avance de la regla: `cursor` (por depósito) o `nextRun` (calendario). */
  advance: { field: "cursor" | "nextRun"; from: Millis; to: Millis };
}

/**
 * Calcula qué depósitos nuevos disparan cada regla. Un depósito cuenta si es un ingreso
 * de la categoría (o subcategoría) de la regla y se registró después del `cursor`.
 * Los depósitos ya en la cuenta destino solo avanzan el cursor (no tiene sentido transferir a sí misma).
 */
export function planSavings(
  rules: SavingsRule[],
  txs: Transaction[],
  categoryIds: (rule: SavingsRule) => Set<string>,
  currency: CurrencyCode,
  now = Date.now(),
): SavingsPlan[] {
  const plans: SavingsPlan[] = [];
  for (const rule of rules) {
    if (!rule.active) continue;
    if (isScheduled(rule)) {
      const plan = planScheduled(rule, currency, now);
      if (plan) plans.push(plan);
      continue;
    }
    if (isRoundup(rule)) {
      const plan = planRoundup(rule, txs, currency);
      if (plan) plans.push(plan);
      continue;
    }
    const cats = categoryIds(rule);
    const end = savingsEndExclusive(rule);
    const triggers = txs
      .filter((tx) => tx.type === "income" && !tx.imported && tx.categoryId && cats.has(tx.categoryId) && tx.createdAt > rule.cursor)
      .sort((a, b) => a.createdAt - b.createdAt || a.id.localeCompare(b.id));
    if (!triggers.length) continue;
    const acc = accumulator(rule, currency);
    for (const tx of triggers) {
      if (tx.accountId === rule.accountId) continue;
      if (end !== undefined && tx.date >= end) continue;
      acc.add(savingsTxId(rule.id, tx.id), tx.date, tx.accountId, tx.currency, tx.id);
    }
    plans.push(acc.plan({ field: "cursor", from: rule.cursor, to: triggers[triggers.length - 1].createdAt }));
  }
  return plans;
}

/** Redondeo: cada gasto nuevo de la cuenta origen aparta lo que le falta para el múltiplo de `amount`. */
function planRoundup(rule: SavingsRule, txs: Transaction[], currency: CurrencyCode): SavingsPlan | null {
  if (!rule.fromAccountId || rule.fromAccountId === rule.accountId) return null;
  const end = savingsEndExclusive(rule);
  const triggers = txs
    .filter((tx) => tx.type === "expense" && !tx.imported && !tx.savingsRuleId && tx.accountId === rule.fromAccountId && tx.createdAt > rule.cursor)
    .sort((a, b) => a.createdAt - b.createdAt || a.id.localeCompare(b.id));
  if (!triggers.length) return null;
  const acc = accumulator(rule, currency);
  for (const tx of triggers) {
    if (end !== undefined && tx.date >= end) continue;
    acc.add(savingsTxId(rule.id, tx.id), tx.date, tx.accountId, tx.currency, tx.id, roundupAmount(tx.amount, rule.amount));
  }
  return acc.plan({ field: "cursor", from: rule.cursor, to: triggers[triggers.length - 1].createdAt });
}

/** Apartados por calendario vencidos hasta hoy (y antes de la fecha fin). */
function planScheduled(rule: SavingsRule, currency: CurrencyCode, now: Millis): SavingsPlan | null {
  if (!rule.frequency || rule.nextRun === undefined || !rule.fromAccountId) return null;
  if (rule.nextRun > now) return null;
  const end = savingsEndExclusive(rule);
  let next = rule.nextRun;
  const acc = accumulator(rule, currency);
  let steps = 0;
  while (next <= now && steps < MAX_CATCH_UP) {
    if (end !== undefined && next >= end) break;
    if (rule.fromAccountId !== rule.accountId) acc.add(savingsTxId(rule.id, String(next)), next, rule.fromAccountId, currency);
    next = nextSavingsDate(next, rule.frequency, savingsAnchor(rule));
    steps++;
  }
  // Pasada la fecha fin no queda nada pendiente.
  if (!steps && next === rule.nextRun) return null;
  return acc.plan({ field: "nextRun", from: rule.nextRun, to: next });
}

/** Junta los apartados de una regla: transferencias directas o pendientes de confirmar. */
function accumulator(rule: SavingsRule, currency: CurrencyCode) {
  let seq = savingsSeq(rule);
  let appliedCount = rule.appliedCount;
  let totalSaved = rule.totalSaved;
  const transfers: SavingsTransfer[] = [];
  const pending: PendingSaving[] = [];
  return {
    add(id: string, date: Millis, fromAccountId: string, txCurrency: CurrencyCode = currency, sourceTxId?: string, fixed?: number) {
      const amount = fixed ?? savingsAmountAt(rule, seq);
      if (amount <= 0) return;
      seq += 1;
      if (rule.confirm) {
        pending.push({ id, amount, date, fromAccountId, ...(sourceTxId ? { sourceTxId } : {}) });
      } else {
        transfers.push({ id, amount, date, fromAccountId, currency: txCurrency, sourceTxId });
        appliedCount += 1;
        totalSaved += amount;
      }
    },
    plan(advance: SavingsPlan["advance"]): SavingsPlan {
      return { rule, transfers, pending, appliedCount, totalSaved, seq, advance };
    },
  };
}

export type SavingsStatus = "good" | "tight" | "behind" | "done";

export interface SavingsProjection {
  /** Depósitos esperados entre hoy y la fecha fin. */
  remainingDeposits: number;
  /** Total estimado al llegar a la fecha fin. */
  projected: number;
  /** Cómo se estimó la frecuencia de los depósitos. */
  basis: "schedule" | "recurring" | "history" | "assumedMonthly";
  /** Solo si hay meta. */
  status?: SavingsStatus;
  /** Lo que falta (meta − estimado) si no se alcanza. */
  shortfall?: number;
  /** Monto por depósito (fijo) o aumento (incremental) que alcanzaría la meta. */
  suggested?: number;
}

/** Cuántas fechas de `frequency` desde `from` caen antes de `endExclusive`. */
function countOccurrences(from: Millis, frequency: Frequency, endExclusive: Millis, now: Millis, day = new Date(from).getDate()): number {
  let n = 0;
  let d = from;
  while (d < now) d = addFrequency(d, frequency, day);
  for (; d < endExclusive && n < 1000; d = addFrequency(d, frequency, day)) n++;
  return n;
}

/**
 * Estima cuánto habrá ahorrado la regla al llegar a su fecha fin.
 * La frecuencia de los depósitos sale de (en orden): un recurrente activo de esa categoría,
 * el historial de ingresos de la categoría (intervalo medio), o mensual si no hay datos.
 */
export function projectSavings(
  rule: SavingsRule,
  txs: Transaction[],
  recurring: RecurringRule[],
  categoryIds: Set<string>,
  now = Date.now(),
): SavingsProjection | null {
  const end = savingsEndExclusive(rule);
  // El redondeo depende de cada gasto: no hay una frecuencia que proyectar.
  if (end === undefined || isRoundup(rule)) return null;

  let remainingDeposits = 0;
  let basis: SavingsProjection["basis"] = "assumedMonthly";
  if (rule.active && now < end && isScheduled(rule)) {
    basis = "schedule";
    if (rule.frequency && rule.nextRun !== undefined) {
      let d = rollForward(rule.nextRun, rule.frequency, now, savingsAnchor(rule));
      for (; d < end && remainingDeposits < 2000; d = nextSavingsDate(d, rule.frequency, savingsAnchor(rule))) remainingDeposits++;
    }
  } else if (rule.active && now < end) {
    const rec = recurring.filter(
      (r) => r.active && r.type === "income" && r.categoryId && categoryIds.has(r.categoryId) && r.accountId !== rule.accountId,
    );
    if (rec.length) {
      basis = "recurring";
      remainingDeposits = rec.reduce((s, r) => s + countOccurrences(r.nextRun, r.frequency, end, now, r.anchorDay), 0);
    } else {
      const dates = txs
        .filter((t) => t.type === "income" && t.categoryId && categoryIds.has(t.categoryId) && t.accountId !== rule.accountId && t.date >= now - 365 * DAY)
        .map((t) => t.date)
        .sort((a, b) => a - b);
      let interval = 30.44 * DAY;
      let last = now;
      if (dates.length >= 2) {
        basis = "history";
        interval = Math.max(DAY, (dates[dates.length - 1] - dates[0]) / (dates.length - 1));
        last = dates[dates.length - 1];
      }
      let d = last + interval;
      while (d < now) d += interval;
      for (; d < end && remainingDeposits < 1000; d += interval) remainingDeposits++;
    }
  }

  // Lo pendiente de confirmar se cuenta como ahorrado (se espera aceptarlo).
  const saved = rule.totalSaved + pendingTotal(rule);
  const k0 = savingsSeq(rule);
  let projected = saved;
  for (let i = 0; i < remainingDeposits; i++) projected += savingsAmountAt(rule, k0 + i);

  const result: SavingsProjection = { remainingDeposits, projected, basis };
  if (rule.goal && rule.goal > 0) {
    if (rule.totalSaved >= rule.goal) result.status = "done";
    else if (projected >= rule.goal) result.status = "good";
    else {
      result.status = projected >= rule.goal * 0.9 ? "tight" : "behind";
      result.shortfall = rule.goal - projected;
      const missing = rule.goal - saved;
      if (remainingDeposits > 0) {
        if (rule.mode === "fixed") {
          result.suggested = Math.ceil(missing / remainingDeposits);
        } else {
          // amount + step·(k+i), i = 0..n-1  =>  step = (missing − n·amount) / Σ(k+i)
          const n = remainingDeposits;
          const k = k0;
          const sumIdx = n * k + (n * (n - 1)) / 2;
          if (sumIdx > 0) result.suggested = Math.max(0, Math.ceil((missing - n * rule.amount) / sumIdx));
        }
      }
    }
  }
  return result;
}

/** Próximo apartado de una regla (para listas de "próximos ahorros"). */
export interface UpcomingSaving {
  rule: SavingsRule;
  /** Fecha del apartado; `undefined` en reglas por depósito (ocurre al recibir el ingreso). */
  date?: Millis;
  amount: number;
  /** Número de apartado (0 = el primero), para mostrar el escalón del incremental. */
  n: number;
}

/**
 * Siguientes apartados de las reglas activas, ordenados por fecha.
 * Las programadas aportan hasta `perRule` fechas futuras (respetando la fecha fin);
 * las de depósito, una entrada sin fecha con el monto que tocará en el próximo ingreso.
 */
export function upcomingSavings(rules: SavingsRule[], now: Millis = Date.now(), perRule = 3): UpcomingSaving[] {
  const out: UpcomingSaving[] = [];
  for (const rule of rules) {
    if (!rule.active) continue;
    const end = savingsEndExclusive(rule);
    // Los pendientes ya generados cuentan como escalones usados.
    const n0 = savingsSeq(rule);
    if (isScheduled(rule) && rule.frequency && rule.nextRun !== undefined) {
      let d = rule.nextRun;
      for (let k = 0; k < perRule; k++) {
        if (end !== undefined && d >= end) break;
        out.push({ rule, date: d, amount: savingsAmountAt(rule, n0 + k), n: n0 + k });
        d = nextSavingsDate(d, rule.frequency, savingsAnchor(rule));
      }
    } else if (!isScheduled(rule) && !isRoundup(rule)) {
      if (end !== undefined && now >= end) continue;
      out.push({ rule, amount: savingsAmountAt(rule, n0), n: n0 });
    }
  }
  // Primero las fechadas (más cercanas primero); al final las que dependen de un depósito.
  return out.sort((a, b) => (a.date ?? Infinity) - (b.date ?? Infinity));
}
