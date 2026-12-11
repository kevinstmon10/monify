import type { Locale } from "../types/finance";
import { en } from "./en";
import { es, type MessageKey } from "./es";

export type { MessageKey };

const dictionaries: Record<Locale, Record<MessageKey, string>> = { es, en };

export const LOCALES: { value: Locale; label: string }[] = [
  { value: "es", label: "Español" },
  { value: "en", label: "English" },
];

/** Traduce una clave e interpola {variables}. */
export function translate(locale: Locale, key: MessageKey, vars?: Record<string, string | number>): string {
  const text = dictionaries[locale]?.[key] ?? es[key] ?? key;
  return vars ? text.replace(/\{(\w+)\}/g, (_, k) => String(vars[k] ?? `{${k}}`)) : text;
}

export type Translator = (key: MessageKey, vars?: Record<string, string | number>) => string;
