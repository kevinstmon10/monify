/**
 * Modelos de dominio de Monify.
 *
 * Los montos se guardan SIEMPRE como enteros en la unidad mínima de la moneda
 * (centavos) para evitar errores de punto flotante: $12.34 => 1234.
 */

import type { DashboardWidget } from "./dashboard";

export type CurrencyCode = string; // ISO 4217: "USD", "MXN", "COP", "EUR"...
export type Locale = "es" | "en";
export type ThemeMode = "light" | "dark" | "system";

export type TransactionType = "income" | "expense" | "transfer";
export type CategoryKind = Exclude<TransactionType, "transfer">;

export type AccountType = "cash" | "bank" | "credit_card" | "loan" | "savings" | "investment" | "other";

/** Marca de tiempo serializable (milisegundos epoch) usada en el dominio. */
export type Millis = number;

export interface UserSettings {
  defaultCurrency: CurrencyCode;
  locale: Locale;
  themeMode: ThemeMode;
}

export interface UserProfile extends UserSettings {
  uid: string;
  displayName: string | null;
  email: string | null;
  photoURL: string | null;
  /** Versión de los datos por defecto ya sembrados (para añadir nuevos a cuentas existentes). */
  seedVersion?: number;
  /** Panel personalizado (orden, tamaño y gráficas). Sin valor = panel por defecto. */
  dashboard?: DashboardWidget[];
  trips?: Trip[];
  /** Reglas de categoría por texto ("oxxo" → Tienda). */
  rules?: CategoryRule[];
  /** Movimientos frecuentes para anotar con un toque. */
  templates?: TxTemplate[];
}

/** Si la descripción contiene `match` (sin acentos ni mayúsculas), usa `categoryId`. */
export interface CategoryRule {
  id: string;
  match: string;
  categoryId: string;
}

export interface TxTemplate {
  id: string;
  name: string;
  type: TransactionType;
  amount: number;
  accountId: string;
  toAccountId?: string;
  categoryId?: string;
  note?: string;
}

export interface Account {
  id: string;
  name: string;
  type: AccountType;
  currency: CurrencyCode;
  /** Saldo inicial en centavos. En tarjetas y préstamos, lo que se debe va en negativo. */
  initialBalance: number;
  archived: boolean;
  /** Tarjetas de crédito: límite en centavos. */
  creditLimit?: number;
  /** Tarjetas: día del mes de corte (1-31). */
  statementDay?: number;
  /** Tarjetas y préstamos: día del mes límite de pago (1-31). */
  dueDay?: number;
  /** Tasa de interés anual en % (p. ej. 42.5). */
  interestRate?: number;
  /** Pago mínimo mensual en centavos. */
  minPayment?: number;
  /** Banco o emisor (id de `BANKS` en core/brands), para su icono. */
  bank?: string;
  /** Nombre de la tarjeta en Wallet: las compras con Apple Pay de esa tarjeta se anotan en esta cuenta. */
  walletCard?: string;
  /** Últimos 4 dígitos de la tarjeta o cuenta: los avisos del banco (SMS o correo) con esos dígitos se anotan aquí. */
  cardLast4?: string;
  /** Red de la tarjeta, para mostrarla en la lista de cuentas. */
  cardNetwork?: "visa" | "mastercard" | "amex";
  /** Solo en cuentas compartidas (no se guarda: viene de `shared/{id}`). */
  sharedId?: string;
  sharedOwnerName?: string;
  /** true si el usuario actual creó la cuenta compartida. */
  sharedIsOwner?: boolean;
  createdAt: Millis;
  updatedAt: Millis;
}

/**
 * Nombre de un icono de Material Symbols de Google (p. ej. "sports_esports").
 * En React Native se usa el mismo nombre con MaterialIcons/MaterialSymbols.
 * Las claves antiguas ("food", "games"...) se traducen con `iconSymbol()`.
 */
export type CategoryIcon = string;

export interface Category {
  id: string;
  name: string;
  kind: CategoryKind;
  icon: CategoryIcon;
  color: string;
  /** Categoría principal si esta es una subcategoría (un solo nivel). */
  parentId?: string;
  /** Regla 50/30/20: necesidad o gusto (solo gastos). Sin valor, se usa el de la categoría principal o el predeterminado. */
  bucket?: "needs" | "wants";
  createdAt: Millis;
  updatedAt: Millis;
}

/** Deducciones personales de la declaración anual (art. 151 LISR y decreto de colegiaturas). */
export const DEDUCTIBLE_KINDS = ["medical", "glasses", "insurance", "tuition", "schoolTransport", "mortgage", "donation", "funeral", "retirement"] as const;
export type DeductibleKind = (typeof DEDUCTIBLE_KINDS)[number];

export interface Transaction {
  id: string;
  type: TransactionType;
  /** Monto positivo en centavos; el signo lo da `type`. */
  amount: number;
  currency: CurrencyCode;
  accountId: string;
  /** Solo para transferencias. */
  toAccountId?: string;
  categoryId?: string;
  note?: string;
  /** Regla recurrente que generó este movimiento, si aplica. */
  recurringId?: string;
  /** No cuenta para hoy: en "Puedes gastar hoy" se reparte entre los días que quedan en vez de restarse todo hoy. */
  notDaily?: boolean;
  /** Presupuesto al que se carga, sin importar su categoría (si no hay, cuenta en el de su categoría). */
  budgetId?: string;
  /** Regla de ahorro automático que generó esta transferencia, si aplica. */
  savingsRuleId?: string;
  /** Depósito que disparó el ahorro automático. */
  sourceTxId?: string;
  /** Vino de un CSV: es historial, no dispara ahorros por depósito. */
  imported?: boolean;
  /** Etiquetas libres (sin "#"), p. ej. ["vacaciones", "boda"]. */
  tags?: string[];
  /** Tiene una foto de ticket en `receipts/{id}`. */
  hasReceipt?: boolean;
  /** Gasto deducible en la declaración anual (México), por tipo. */
  deductible?: DeductibleKind;
  /** Pagado en otra moneda: `amount` ya está convertido a `currency` con `rate` (1 `currency` = rate `original.currency`). */
  original?: { amount: number; currency: CurrencyCode; rate: number };
  /** Gasto dividido con otras personas: cuánto le toca a cada una y, si ya pagó, el ingreso que lo registró. */
  split?: SplitShare[];
  /** Cuenta compartida donde vive el movimiento (no se guarda: se añade al leerlo). */
  sharedId?: string;
  /** En cuentas compartidas: quién lo registró y copia de los nombres, para que la otra persona los vea. */
  createdBy?: string;
  createdByName?: string;
  accountName?: string;
  toAccountName?: string;
  categoryName?: string;
  categoryIcon?: string;
  categoryColor?: string;
  /** Fecha en que ocurrió el movimiento. */
  date: Millis;
  createdAt: Millis;
  updatedAt: Millis;
}

/** Límite de gasto mensual para una categoría. */
export interface Budget {
  id: string;
  categoryId: string;
  /** Límite mensual en centavos. */
  amount: number;
  /** Lo que sobra (o falta) de cada mes pasa al siguiente. */
  rollover?: boolean;
  /** Aparte del gasto diario: lo que le queda se aparta y sus gastos no restan de "Puedes gastar hoy". */
  separate?: boolean;
  createdAt: Millis;
  updatedAt: Millis;
}

export interface SplitShare {
  name: string;
  /** Centavos que le tocan a esa persona. */
  amount: number;
  /** Ingreso creado al cobrarle. */
  paidTxId?: string;
}

/** Viaje: lo que se anota entre `start` y `end` lleva la etiqueta `tag`. */
export interface Trip {
  id: string;
  name: string;
  tag: string;
  start: Millis;
  end: Millis;
  /** Presupuesto en la moneda principal (centavos). */
  budget?: number;
  /** Moneda que se propone al anotar durante el viaje. */
  currency?: CurrencyCode;
}

export type Frequency = "weekly" | "monthly" | "yearly";

/** Plantilla de movimiento que se registra sola cada periodo. */
export interface RecurringRule {
  id: string;
  type: TransactionType;
  amount: number;
  accountId: string;
  toAccountId?: string;
  categoryId?: string;
  note?: string;
  frequency: Frequency;
  /** Próxima fecha en la que debe registrarse. */
  nextRun: Millis;
  /** Día del mes elegido (1-31). Sin él, un cargo del 31 se queda en 28 tras febrero. */
  anchorDay?: number;
  /** Compra a meses: cuántas mensualidades hay y cuántas ya se registraron. Al completarse, la regla se apaga. */
  installments?: { total: number; paid: number };
  /** Cobro en otra moneda: monto original y tipo fijado por el usuario (`amount` ya va en la principal). */
  original?: { amount: number; currency: CurrencyCode; rate: number };
  active: boolean;
  createdAt: Millis;
  updatedAt: Millis;
}

export type SavingsMode = "fixed" | "incremental";
/**
 * deposit: con cada ingreso de una categoría. schedule: por calendario.
 * roundup: cada gasto de `fromAccountId` se redondea al múltiplo de `amount` y se aparta la diferencia.
 */
export type SavingsTrigger = "deposit" | "schedule" | "roundup";
/** Quincenal = días 15 y último de cada mes. */
export type SavingsFrequency = "weekly" | "semimonthly" | "monthly";

/**
 * Ahorro automático: cada ingreso de `categoryId` (o sus subcategorías) registrado
 * después de crear la regla genera una transferencia hacia `accountId`.
 * - fixed: siempre `amount`.
 * - incremental: `amount` la primera vez y `step` más en cada depósito siguiente.
 */
/** Apartado esperando confirmación en el Resumen. Fechas en millis (no Timestamp). */
export interface PendingSaving {
  id: string;
  amount: number;
  date: Millis;
  fromAccountId: string;
  sourceTxId?: string;
  /** Pospuesto: no se muestra hasta esta fecha. */
  snoozedUntil?: Millis;
}

export interface SavingsRule {
  id: string;
  name: string;
  /** Sin valor = "deposit" (reglas creadas antes de existir el calendario). */
  trigger?: SavingsTrigger;
  /** Categoría de ingreso que dispara el ahorro ("" en reglas por calendario). */
  categoryId: string;
  /** Solo calendario: cuenta de la que sale el dinero. */
  fromAccountId?: string;
  /** Solo calendario. */
  frequency?: SavingsFrequency;
  /** Solo calendario: próxima fecha en que se aparta. */
  nextRun?: Millis;
  /** Día del mes del calendario mensual (1-31); sin él, el 31 se queda en 28 tras febrero. */
  anchorDay?: number;
  /** Cuenta destino del ahorro. */
  accountId: string;
  mode: SavingsMode;
  /** Monto fijo, o monto inicial si es incremental (centavos). */
  amount: number;
  /** Incremento por depósito (solo incremental, centavos). */
  step?: number;
  /** Cuántas veces se ha apartado de verdad. */
  appliedCount: number;
  /** Apartados generados (aceptados + pendientes + omitidos); marca el escalón del incremental. Sin valor = appliedCount. */
  seq?: number;
  /** Si es true, cada apartado espera confirmación en el Resumen en lugar de hacerse solo. */
  confirm?: boolean;
  pending?: PendingSaving[];
  /** Apartados omitidos por el usuario. */
  skippedCount?: number;
  /** Total apartado por la regla (centavos). */
  totalSaved: number;
  /** Solo se procesan depósitos creados después de esta marca (millis). */
  cursor: Millis;
  /** Último día en que aplica (inicio del día, millis). Sin valor = sin fin. */
  endDate?: Millis;
  /** Meta: cuánto se espera tener ahorrado al llegar a `endDate` (centavos). */
  goal?: number;
  active: boolean;
  createdAt: Millis;
  updatedAt: Millis;
}

/** Datos para crear una entidad: sin id ni timestamps (los pone el servicio). */
export type NewEntity<T> = Omit<T, "id" | "createdAt" | "updatedAt">;

/** Cuenta compartida entre varias personas: vive en `shared/{id}` (fuera de users/{uid}). */
export interface SharedAccount {
  id: string;
  name: string;
  type: AccountType;
  currency: CurrencyCode;
  initialBalance: number;
  ownerUid: string;
  ownerName: string;
  /** uids con acceso. */
  members: string[];
  memberNames: Record<string, string>;
  /** Correos invitados que aún no aceptan (en minúsculas). */
  invites: string[];
  createdAt: Millis;
  updatedAt: Millis;
}
