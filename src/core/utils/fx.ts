import type { CurrencyCode } from "../types/finance";

/** Tipos de cambio: 1 `base` = rates[X] de X. */
export interface Rates {
  base: CurrencyCode;
  /** Fecha del Banco Central Europeo (AAAA-MM-DD). */
  date: string;
  rates: Partial<Record<CurrencyCode, number>>;
}

/**
 * Tipos del día de frankfurter.dev (gratis, sin cuenta; datos del BCE, que no publica todas las
 * monedas de Latinoamérica). Solo se envía el código de la moneda principal.
 */
export async function fetchRates(base: CurrencyCode, fetcher: typeof fetch = fetch): Promise<Rates> {
  const res = await fetcher(`https://api.frankfurter.dev/v1/latest?base=${encodeURIComponent(base)}`);
  if (!res.ok) throw new Error(`Tipo de cambio no disponible (${res.status})`);
  const body = (await res.json()) as { date: string; rates: Record<string, number> };
  return { base, date: body.date, rates: { ...(body.rates as Rates["rates"]), [base]: 1 } };
}

/** Centavos en otra moneda → centavos en la principal. `rate` = cuántas unidades de la otra vale 1 de la principal. */
export function toBase(minor: number, rate: number): number {
  return Math.round(minor / rate);
}
