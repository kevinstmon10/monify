import { collection, deleteField, doc, getDoc, orderBy, runTransaction, Timestamp, updateDoc, writeBatch, type Firestore } from "firebase/firestore";
import { DEFAULT_ACCOUNT_ID, DEFAULT_CATEGORIES, DEFAULT_SUBCATEGORIES, DEFAULTS_VERSION } from "../defaults";
import type {
  Account,
  Budget,
  Category,
  CurrencyCode,
  Locale,
  PendingSaving,
  RecurringRule,
  SavingsRule,
  Transaction,
} from "../types/finance";
import type { SavingsPlan } from "../utils/savings";
import { anchorDay, dueOccurrences, installmentNote, occurrenceId } from "../utils/recurrence";
import { makeConverter } from "./converters";
import { paths } from "./paths";
import { createRepository } from "./repository";

export const accountsRepo = createRepository<Account>(paths.accounts);
export const categoriesRepo = createRepository<Category>(paths.categories);
export const transactionsRepo = createRepository<Transaction>(paths.transactions);
export const budgetsRepo = createRepository<Budget>(paths.budgets);
export const recurringRepo = createRepository<RecurringRule>(paths.recurring);
export const savingsRepo = createRepository<SavingsRule>(paths.savings);

/** Orden por defecto de los movimientos: más recientes primero. */
export const byDateDesc = () => orderBy("date", "desc");

/**
 * Crea la cuenta "Efectivo" y las categorías por defecto la primera vez.
 * Usa ids fijos, así que repetirlo (otra pestaña, otro dispositivo) no duplica nada.
 */
export async function seedDefaults(
  db: Firestore,
  uid: string,
  currency: CurrencyCode,
  locale: Locale,
  cashName: string,
): Promise<void> {
  const marker = doc(db, paths.accounts(uid), DEFAULT_ACCOUNT_ID);
  if ((await getDoc(marker)).exists()) return;

  const now = Date.now();
  const batch = writeBatch(db);
  const accConv = makeConverter<Account>();
  const catConv = makeConverter<Category>();
  batch.set(
    marker,
    accConv.toFirestore({
      id: DEFAULT_ACCOUNT_ID,
      name: cashName,
      type: "cash",
      currency,
      initialBalance: 0,
      archived: false,
      createdAt: now,
      updatedAt: now,
    }),
  );
  for (const c of DEFAULT_CATEGORIES) {
    batch.set(
      doc(db, paths.categories(uid), c.id),
      catConv.toFirestore({
        id: c.id,
        name: c.name[locale],
        kind: c.kind,
        icon: c.icon,
        color: c.color,
        parentId: c.parentId,
        createdAt: now,
        updatedAt: now,
      }),
    );
  }
  await batch.commit();
}

/**
 * Añade a cuentas ya existentes los datos por defecto de versiones nuevas
 * (por ahora, las subcategorías). Solo se ejecuta una vez por usuario: guarda
 * `seedVersion` en el perfil, así que si el usuario borra una subcategoría no reaparece.
 */
export async function upgradeDefaults(db: Firestore, uid: string, locale: Locale): Promise<void> {
  const userRef = doc(db, paths.user(uid));
  const snap = await getDoc(userRef);
  if (!snap.exists() || ((snap.data().seedVersion as number | undefined) ?? 1) >= DEFAULTS_VERSION) return;

  const now = Date.now();
  const batch = writeBatch(db);
  const catConv = makeConverter<Category>();
  for (const c of DEFAULT_SUBCATEGORIES) {
    batch.set(
      doc(db, paths.categories(uid), c.id),
      catConv.toFirestore({
        id: c.id,
        name: c.name[locale],
        kind: c.kind,
        icon: c.icon,
        color: c.color,
        parentId: c.parentId,
        createdAt: now,
        updatedAt: now,
      }),
    );
  }
  batch.update(userRef, { seedVersion: DEFAULTS_VERSION });
  await batch.commit();
}

/**
 * Registra los movimientos pendientes de las reglas recurrentes y avanza su próxima fecha.
 * Ids deterministas + escritura en lote => idempotente aunque se ejecute en paralelo.
 */
export async function runRecurring(
  db: Firestore,
  uid: string,
  rules: RecurringRule[],
  currency: CurrencyCode,
  now = Date.now(),
): Promise<number> {
  const txConv = makeConverter<Transaction>();
  let created = 0;
  for (const rule of rules) {
    const due = dueOccurrences(rule, now);
    // Compras a meses: no pasar de la última mensualidad.
    const left = rule.installments ? Math.max(0, rule.installments.total - rule.installments.paid) : Infinity;
    const dates = due.dates.slice(0, left);
    const nextRun = dates.length < due.dates.length ? dates.length ? due.dates[dates.length] : rule.nextRun : due.nextRun;
    if (!dates.length) {
      if (left === 0 && rule.active) await updateDoc(doc(db, paths.recurring(uid), rule.id), { active: false, updatedAt: new Date(now) });
      continue;
    }
    const batch = writeBatch(db);
    for (const [i, date] of dates.entries()) {
      const id = occurrenceId(rule.id, date);
      const k = rule.installments ? rule.installments.paid + i + 1 : 0;
      batch.set(
        doc(db, paths.transactions(uid), id),
        txConv.toFirestore({
          id,
          type: rule.type,
          amount: rule.amount,
          currency,
          accountId: rule.accountId,
          toAccountId: rule.type === "transfer" ? rule.toAccountId : undefined,
          categoryId: rule.type === "transfer" ? undefined : rule.categoryId,
          note: k ? installmentNote(rule.note, k, rule.installments!.total) : rule.note,
          recurringId: rule.id,
          ...(rule.original && !rule.installments ? { original: rule.original } : {}),
          date,
          createdAt: now,
          updatedAt: now,
        }),
      );
    }
    // Fija el ancla antes de avanzar: si no, se perdería al pasar por un mes corto.
    const paid = rule.installments ? rule.installments.paid + dates.length : undefined;
    batch.update(doc(db, paths.recurring(uid), rule.id), {
      nextRun: new Date(nextRun),
      anchorDay: anchorDay(rule),
      updatedAt: new Date(now),
      ...(rule.installments ? { installments: { total: rule.installments.total, paid }, active: paid! < rule.installments.total } : {}),
    });
    await batch.commit();
    created += dates.length;
  }
  return created;
}

/**
 * Aplica un plan de ahorro automático: crea las transferencias y avanza el cursor de la regla.
 * Va en una transacción que comprueba el cursor, así dos pestañas no aplican lo mismo dos veces.
 * Devuelve cuántas transferencias creó, o `null` si otra pestaña se adelantó.
 */
export async function applySavingsPlan(
  db: Firestore,
  uid: string,
  plan: SavingsPlan,
  savingsNote: string,
  now = Date.now(),
): Promise<number | null> {
  const txConv = makeConverter<Transaction>();
  const ruleRef = doc(db, paths.savings(uid), plan.rule.id);
  const { field, from, to } = plan.advance;
  return runTransaction(db, async (trx) => {
    const snap = await trx.get(ruleRef);
    if (!snap.exists()) return null;
    const current = snap.data()[field] as Timestamp | undefined;
    if ((current?.toMillis() ?? 0) !== from) return null;
    for (const t of plan.transfers) {
      trx.set(
        doc(db, paths.transactions(uid), t.id),
        txConv.toFirestore({
          id: t.id,
          type: "transfer",
          amount: t.amount,
          currency: t.currency,
          accountId: t.fromAccountId,
          toAccountId: plan.rule.accountId,
          note: savingsNote,
          savingsRuleId: plan.rule.id,
          sourceTxId: t.sourceTxId,
          date: t.date,
          createdAt: now,
          updatedAt: now,
        }),
      );
    }
    const currentPending = (snap.data().pending as PendingSaving[] | undefined) ?? [];
    const known = new Set(currentPending.map((p) => p.id));
    trx.update(ruleRef, {
      appliedCount: plan.appliedCount,
      totalSaved: plan.totalSaved,
      seq: plan.seq,
      ...(plan.pending.length ? { pending: [...currentPending, ...plan.pending.filter((p) => !known.has(p.id))] } : {}),
      [field]: Timestamp.fromMillis(to),
      // Fija el ancla del calendario antes de avanzar (si no, se perdería tras un mes corto).
      ...(field === "nextRun" && plan.rule.anchorDay === undefined ? { anchorDay: new Date(from).getDate() } : {}),
      updatedAt: Timestamp.fromMillis(now),
    });
    return plan.transfers.length + plan.pending.length;
  });
}

/** Quita `undefined` (Firestore no lo acepta dentro de arreglos). */
function cleanPending(items: PendingSaving[]): PendingSaving[] {
  return items.map((p) => JSON.parse(JSON.stringify(p)) as PendingSaving);
}

/**
 * Acepta un apartado pendiente: crea la transferencia y lo suma a lo ahorrado.
 * Devuelve false si ya no estaba pendiente (p. ej. se aceptó en otro dispositivo).
 */
export async function acceptPendingSaving(
  db: Firestore,
  uid: string,
  ruleId: string,
  pendingId: string,
  currency: CurrencyCode,
  note: string,
  now = Date.now(),
): Promise<boolean> {
  const txConv = makeConverter<Transaction>();
  const ruleRef = doc(db, paths.savings(uid), ruleId);
  return runTransaction(db, async (trx) => {
    const snap = await trx.get(ruleRef);
    if (!snap.exists()) return false;
    const data = snap.data();
    const pending = (data.pending as PendingSaving[] | undefined) ?? [];
    const item = pending.find((p) => p.id === pendingId);
    if (!item) return false;
    trx.set(
      doc(db, paths.transactions(uid), item.id),
      txConv.toFirestore({
        id: item.id,
        type: "transfer",
        amount: item.amount,
        currency,
        accountId: item.fromAccountId,
        toAccountId: data.accountId as string,
        note,
        savingsRuleId: ruleId,
        sourceTxId: item.sourceTxId,
        date: item.date,
        createdAt: now,
        updatedAt: now,
      }),
    );
    trx.update(ruleRef, {
      pending: cleanPending(pending.filter((p) => p.id !== pendingId)),
      appliedCount: ((data.appliedCount as number) ?? 0) + 1,
      totalSaved: ((data.totalSaved as number) ?? 0) + item.amount,
      updatedAt: Timestamp.fromMillis(now),
    });
    return true;
  });
}

/** Pospone un apartado pendiente hasta `until` (vuelve a aparecer en el Resumen ese día). */
export async function snoozePendingSaving(db: Firestore, uid: string, ruleId: string, pendingId: string, until: number) {
  const ruleRef = doc(db, paths.savings(uid), ruleId);
  await runTransaction(db, async (trx) => {
    const snap = await trx.get(ruleRef);
    if (!snap.exists()) return;
    const pending = (snap.data().pending as PendingSaving[] | undefined) ?? [];
    trx.update(ruleRef, {
      pending: cleanPending(pending.map((p) => (p.id === pendingId ? { ...p, snoozedUntil: until } : p))),
      updatedAt: Timestamp.fromMillis(Date.now()),
    });
  });
}

/** Omite un apartado: no se guarda y queda contado como omitido. */
export async function skipPendingSaving(db: Firestore, uid: string, ruleId: string, pendingId: string) {
  const ruleRef = doc(db, paths.savings(uid), ruleId);
  await runTransaction(db, async (trx) => {
    const snap = await trx.get(ruleRef);
    if (!snap.exists()) return;
    const data = snap.data();
    const pending = (data.pending as PendingSaving[] | undefined) ?? [];
    if (!pending.some((p) => p.id === pendingId)) return;
    trx.update(ruleRef, {
      pending: cleanPending(pending.filter((p) => p.id !== pendingId)),
      skippedCount: ((data.skippedCount as number) ?? 0) + 1,
      updatedAt: Timestamp.fromMillis(Date.now()),
    });
  });
}

/** Deshace "omitir": vuelve a poner el apartado como pendiente. */
export async function restorePendingSaving(db: Firestore, uid: string, ruleId: string, item: PendingSaving) {
  const ruleRef = doc(db, paths.savings(uid), ruleId);
  await runTransaction(db, async (trx) => {
    const snap = await trx.get(ruleRef);
    if (!snap.exists()) return;
    const data = snap.data();
    const pending = (data.pending as PendingSaving[] | undefined) ?? [];
    if (pending.some((p) => p.id === item.id)) return;
    const { snoozedUntil: _s, ...clean } = item;
    trx.update(ruleRef, {
      pending: cleanPending([...pending, clean]),
      skippedCount: Math.max(0, ((data.skippedCount as number) ?? 0) - 1),
      updatedAt: Timestamp.fromMillis(Date.now()),
    });
  });
}

/** Importa movimientos en lotes de 400 (límite de escritura por lote de Firestore). Devuelve cuántos se crearon. */
export async function importTransactions(
  db: Firestore,
  uid: string,
  items: Omit<Transaction, "id" | "createdAt" | "updatedAt">[],
  onProgress?: (done: number) => void,
): Promise<number> {
  const conv = makeConverter<Transaction>();
  const col = collection(db, paths.transactions(uid));
  let done = 0;
  for (let i = 0; i < items.length; i += 400) {
    const batch = writeBatch(db);
    const now = Date.now();
    for (const it of items.slice(i, i + 400)) {
      const ref = doc(col);
      batch.set(ref, conv.toFirestore({ ...it, imported: true, id: ref.id, createdAt: now, updatedAt: now }));
    }
    await batch.commit();
    done += Math.min(400, items.length - i);
    onProgress?.(done);
  }
  return done;
}

/** Dónde vive un movimiento: en los datos del usuario o en una cuenta compartida. */
export function txCollections(uid: string, sharedId?: string) {
  return sharedId
    ? { tx: paths.sharedTransactions(sharedId), receipts: paths.sharedReceipts(sharedId) }
    : { tx: paths.transactions(uid), receipts: paths.receipts(uid) };
}

/**
 * Foto de ticket de un movimiento: va en su propio documento (`receipts/{txId}`) para que
 * la lista de movimientos no descargue imágenes. Se guarda como data URL JPEG comprimida.
 */
export async function saveReceipt(db: Firestore, uid: string, txId: string, dataUrl: string, sharedId?: string): Promise<void> {
  const c = txCollections(uid, sharedId);
  const batch = writeBatch(db);
  batch.set(doc(db, c.receipts, txId), { data: dataUrl, createdAt: Timestamp.now() });
  batch.update(doc(db, c.tx, txId), { hasReceipt: true });
  await batch.commit();
}

export async function getReceipt(db: Firestore, uid: string, txId: string, sharedId?: string): Promise<string | null> {
  const snap = await getDoc(doc(db, txCollections(uid, sharedId).receipts, txId));
  return snap.exists() ? ((snap.data().data as string) ?? null) : null;
}

/** Quita la foto. `keepTx` = false cuando el movimiento también se borra. */
export async function deleteReceipt(db: Firestore, uid: string, txId: string, sharedId?: string, keepTx = true): Promise<void> {
  const c = txCollections(uid, sharedId);
  const batch = writeBatch(db);
  batch.delete(doc(db, c.receipts, txId));
  if (keepTx) batch.update(doc(db, c.tx, txId), { hasReceipt: deleteField() });
  await batch.commit();
}

/** Borra un movimiento (y su foto, si tiene). */
export async function deleteTransaction(db: Firestore, uid: string, tx: Pick<Transaction, "id" | "sharedId" | "hasReceipt">): Promise<void> {
  const c = txCollections(uid, tx.sharedId);
  const batch = writeBatch(db);
  batch.delete(doc(db, c.tx, tx.id));
  if (tx.hasReceipt) batch.delete(doc(db, c.receipts, tx.id));
  await batch.commit();
}
