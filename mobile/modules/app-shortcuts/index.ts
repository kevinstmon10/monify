import { requireOptionalNativeModule } from "expo";

interface AppShortcutsNative {
  setSummary(values: Record<"spent" | "balance" | "today", string>): void;
  setWidget(json: string): void;
  clearSummary(): void;
  takePending(): string | null;
  indexTransactions(ids: string[], titles: string[], details: string[]): Promise<void>;
  takeWatchExpenses(): WatchExpense[];
  ackWatchExpenses(ids: string[]): void;
  addListener(event: "onPending" | "onWatch", listener: () => void): { remove(): void };
}

/** Gasto anotado en el Apple Watch: monto con punto decimal ("123.45"), fecha en ms. */
export interface WatchExpense {
  id: string;
  amount: string;
  note: string;
  date: number;
  /** Solo desde Apple Pay (atajo "Registrar compra"): nombre de la tarjeta de Wallet. */
  card?: string;
  /** Solo desde "Leer aviso del banco": texto del SMS o correo, que la app interpreta. */
  alert?: string;
}

const native = requireOptionalNativeModule<AppShortcutsNative>("AppShortcuts");

/** Textos ya traducidos y formateados que Siri/Atajos leen sin abrir la app. */
export function setShortcutSummary(values: Record<"spent" | "balance" | "today", string>): void {
  native?.setSummary(values);
}

/** Textos de los widgets de inicio y pantalla bloqueada (ver targets/widget). */
export interface WidgetSummary {
  todayLabel: string;
  today: string;
  todayOver: boolean;
  balanceLabel: string;
  balance: string;
  spentLabel: string;
  spent: string;
  budgetLabel: string;
  budget: string;
  budgetRatio?: number;
  updated: string;
}

export function setWidgetSummary(summary: WidgetSummary): void {
  native?.setWidget(JSON.stringify(summary));
}

/** Movimientos buscables desde Spotlight (reemplaza los anteriores). */
export function indexSpotlight(items: { id: string; title: string; detail: string }[]): Promise<void> {
  return native?.indexTransactions(items.map((i) => i.id), items.map((i) => i.title), items.map((i) => i.detail)) ?? Promise.resolve();
}

/** Al cerrar sesión: que Siri y Spotlight no sigan mostrando datos de la cuenta anterior. */
export function clearShortcutSummary(): void {
  native?.clearSummary();
}

/** Ruta que dejó un atajo ("Anotar gasto"…), o null. Se borra al leerla. */
export function takePendingShortcut(): string | null {
  return native?.takePending() ?? null;
}

export function onPendingShortcut(listener: () => void): () => void {
  const sub = native?.addListener("onPending", listener);
  return () => sub?.remove();
}

export function takeWatchExpenses(): WatchExpense[] {
  return native?.takeWatchExpenses() ?? [];
}

export function ackWatchExpenses(ids: string[]): void {
  native?.ackWatchExpenses(ids);
}

export function onWatchExpense(listener: () => void): () => void {
  const sub = native?.addListener("onWatch", listener);
  return () => sub?.remove();
}
