import { accountBrand, BANKS, findBrand } from "../brands";
import type { Account } from "../types/finance";

/** Movimiento leído de un aviso del banco (SMS o correo). Monto en centavos. */
export interface BankAlert {
  type: "expense" | "income";
  amount: number;
  merchant?: string;
  /** Últimos 4 dígitos de la tarjeta o cuenta, si el aviso los trae. */
  last4?: string;
  /** Id del banco en `BANKS`, si se reconoce en el texto. */
  bank?: string;
}

const plain = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

// Rechazos, códigos de verificación, promociones y pagos a la propia tarjeta (ese pago ya es una transferencia).
const IGNORE = /rechaz|declin|no (fue )?aprobad|no exitos|fallid|codigo|clave|token|\bnip\b|\botp\b|verificacion|aprovecha|promocion|oferta|participa|recibimos tu pago|pago a tu tarjeta|pago recibido/;
const INCOME = /deposito|abono|recibiste|te (enviaron|transfirieron|depositaron)|transferencia recibida|reembolso|devolucion|bonificacion/;
const EXPENSE = /compra|cargo|pago|retiro|enviaste|transferencia enviada|domiciliacion|cobro|disposicion|consumo/;
const AMOUNT = /\$\s?(\d{1,3}(?:,\d{3})+(?:\.\d{1,2})?|\d+(?:\.\d{1,2})?)|(\d{1,3}(?:,\d{3})+(?:\.\d{2})?|\d+\.\d{2})\s?(?:mxn|pesos|m\.n\.)/i;
const LAST4 = /(?:terminacion|terminada en|term\.?|tarjeta|cuenta|tdc|tdd)\s*(?:no\.?\s*)?[*x•]*\s*(\d{4})\b|[*x•]+\s?(\d{4})\b/;
// Lo que sigue a "en" (compras) o "de" (depósitos) hasta la siguiente palabra de unión o signo.
const STOP = String.raw`(?=\s+(?:con|el|a las|por|tarjeta|tdc|tdd|desde|a tu|en tu|hoy|cargo|ref)\b|[,;\n]|\.\s|\.$|$)`;
const MERCHANT = { expense: new RegExp(String.raw`\ben\s+(?!tu\b|su\b)([A-Za-z0-9ÁÉÍÓÚÑáéíóúñ*][^,;\n]*?)` + STOP, "i"), income: new RegExp(String.raw`\bde\s+(?!tu\b|su\b|\$)([A-Za-zÁÉÍÓÚÑáéíóúñ][^,;\n$]*?)` + STOP, "i") };

/**
 * Lee un aviso de cargo o depósito ("Compra por $250.00 en OXXO con tu tarjeta *1234").
 * Devuelve null si no es un movimiento claro: códigos, promociones, rechazos o textos sin monto.
 * shortcut: patrones generales de bancos de México; si un banco escribe distinto, agregar su forma aquí con su prueba.
 */
export function parseBankAlert(text: string): BankAlert | null {
  const t = plain(text);
  if (IGNORE.test(t)) return null;
  const type = INCOME.test(t) ? "income" : EXPENSE.test(t) ? "expense" : null;
  const m = text.match(AMOUNT);
  if (!type || !m) return null;
  const amount = Math.round(Number((m[1] ?? m[2]).replace(/,/g, "")) * 100);
  if (!(amount > 0)) return null;
  const digits = t.match(LAST4);
  const merchant = text.match(MERCHANT[type])?.[1].trim().replace(/\s+/g, " ").slice(0, 60);
  const bank = findBrand(BANKS, text)?.id;
  return { type, amount, ...(merchant ? { merchant } : {}), ...(digits ? { last4: digits[1] ?? digits[2] } : {}), ...(bank ? { bank } : {}) };
}

/** Cuenta del aviso: la que tiene esos 4 dígitos; si no, la única de ese banco. Sin adivinar entre dos. */
export function accountForAlert<T extends Pick<Account, "id" | "name" | "bank" | "cardLast4"> & { archived?: boolean; sharedId?: string }>(accounts: T[], alert: BankAlert): T | undefined {
  const live = accounts.filter((a) => !a.archived && !a.sharedId);
  const byDigits = alert.last4 ? live.filter((a) => a.cardLast4 === alert.last4) : [];
  if (byDigits.length === 1) return byDigits[0];
  const byBank = alert.bank ? live.filter((a) => accountBrand(a)?.id === alert.bank) : [];
  return byBank.length === 1 ? byBank[0] : undefined;
}
