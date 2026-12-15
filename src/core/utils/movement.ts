import type { Translator } from "../i18n";
import type { TransactionType } from "../types/finance";
import { amountInput, toMinorUnits } from "./money";

/** Formulario de movimiento compartido por la web y la app móvil. */
export interface MovementDraft {
  type: TransactionType;
  amount: string;
  accountId: string;
  toAccountId: string;
  categoryId: string;
  note: string;
}

export type MovementErrors = Partial<Record<"amount" | "accountId" | "toAccountId", string>>;

export function emptyDraft(defaultAccountId = "", type: TransactionType = "expense"): MovementDraft {
  return { type, amount: "", accountId: defaultAccountId, toAccountId: "", categoryId: "", note: "" };
}

export function draftFrom(src: {
  type: TransactionType;
  amount: number;
  accountId: string;
  toAccountId?: string;
  categoryId?: string;
  note?: string;
}, numLocale?: string): MovementDraft {
  return {
    type: src.type,
    amount: amountInput(src.amount, numLocale),
    accountId: src.accountId,
    toAccountId: src.toAccountId ?? "",
    categoryId: src.categoryId ?? "",
    note: src.note ?? "",
  };
}

/** Valida el borrador. Devuelve los errores o el monto en centavos. */
export function validateDraft(
  d: MovementDraft,
  t: Translator,
  numLocale?: string,
): { errors: MovementErrors; minor?: number } {
  const errors: MovementErrors = {};
  let minor: number | undefined;
  if (!d.amount.trim()) errors.amount = t("common.required");
  else try {
    minor = toMinorUnits(d.amount, numLocale);
    if (minor <= 0) errors.amount = t("tx.positiveAmount");
  } catch {
    errors.amount = t("tx.invalidAmount");
  }
  if (!d.accountId) errors.accountId = t("common.required");
  if (d.type === "transfer" && (!d.toAccountId || d.toAccountId === d.accountId)) {
    errors.toAccountId = t("tx.sameAccount");
  }
  return { errors, minor };
}

/** Convierte el borrador en los campos que se guardan en Firestore. */
export function draftToData(d: MovementDraft, minor: number) {
  const isTransfer = d.type === "transfer";
  return {
    type: d.type,
    amount: minor,
    accountId: d.accountId,
    toAccountId: isTransfer ? d.toAccountId : undefined,
    categoryId: !isTransfer && d.categoryId ? d.categoryId : undefined,
    note: d.note.trim() || undefined,
  };
}
