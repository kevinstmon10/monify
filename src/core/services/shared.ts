import {
  arrayRemove,
  arrayUnion,
  collection,
  deleteField,
  doc,
  getDocs,
  onSnapshot,
  query,
  serverTimestamp,
  updateDoc,
  where,
  writeBatch,
  type Firestore,
  type Unsubscribe,
} from "firebase/firestore";
import type { Account, SharedAccount, Transaction } from "../types/finance";
import { makeConverter } from "./converters";
import { paths } from "./paths";
import { createRepository } from "./repository";

/** Movimientos de una cuenta compartida (el "uid" del repositorio es el id de la cuenta compartida). */
export const sharedTxRepo = createRepository<Transaction>(paths.sharedTransactions);

const conv = makeConverter<SharedAccount>();
const sharedCol = (db: Firestore) => collection(db, paths.shared()).withConverter(conv);

export const normalizeEmail = (e: string) => e.trim().toLowerCase();

/** Cuenta compartida vista como una cuenta más de la app. */
export function sharedToAccount(s: SharedAccount, uid: string): Account {
  return {
    id: s.id,
    name: s.name,
    type: s.type,
    currency: s.currency,
    initialBalance: s.initialBalance,
    archived: false,
    createdAt: s.createdAt,
    updatedAt: s.updatedAt,
    sharedId: s.id,
    sharedOwnerName: s.ownerName,
    sharedIsOwner: s.ownerUid === uid,
  };
}

export function subscribeSharedAccounts(db: Firestore, uid: string, onData: (s: SharedAccount[], fromCache: boolean) => void, onError: (e: Error) => void): Unsubscribe {
  return onSnapshot(query(sharedCol(db), where("members", "array-contains", uid)), (snap) => onData(snap.docs.map((d) => d.data()), snap.metadata.fromCache), onError);
}

export function subscribeInvites(db: Firestore, email: string, onData: (s: SharedAccount[]) => void, onError: (e: Error) => void): Unsubscribe {
  return onSnapshot(
    query(sharedCol(db), where("invites", "array-contains", normalizeEmail(email))),
    (snap) => onData(snap.docs.map((d) => d.data())),
    onError,
  );
}

export async function createSharedAccount(
  db: Firestore,
  owner: { uid: string; name: string },
  data: Pick<SharedAccount, "name" | "type" | "currency" | "initialBalance">,
  invites: string[],
): Promise<string> {
  const ref = doc(sharedCol(db));
  const now = Date.now();
  const batch = writeBatch(db);
  batch.set(ref, {
    ...data,
    id: ref.id,
    ownerUid: owner.uid,
    ownerName: owner.name,
    members: [owner.uid],
    memberNames: { [owner.uid]: owner.name },
    invites: [...new Set(invites.map(normalizeEmail).filter(Boolean))],
    createdAt: now,
    updatedAt: now,
  });
  await batch.commit();
  return ref.id;
}

export async function updateSharedAccount(db: Firestore, id: string, data: Partial<Pick<SharedAccount, "name" | "type" | "initialBalance">>) {
  await updateDoc(doc(db, paths.shared(), id), { ...data, updatedAt: serverTimestamp() });
}

export async function inviteToShared(db: Firestore, id: string, email: string) {
  await updateDoc(doc(db, paths.shared(), id), { invites: arrayUnion(normalizeEmail(email)), updatedAt: serverTimestamp() });
}

export async function cancelInvite(db: Firestore, id: string, email: string) {
  await updateDoc(doc(db, paths.shared(), id), { invites: arrayRemove(normalizeEmail(email)), updatedAt: serverTimestamp() });
}

/** El invitado acepta: entra a `members` y sale de `invites`. */
export async function acceptInvite(db: Firestore, id: string, me: { uid: string; name: string; email: string }) {
  await updateDoc(doc(db, paths.shared(), id), {
    members: arrayUnion(me.uid),
    invites: arrayRemove(normalizeEmail(me.email)),
    [`memberNames.${me.uid}`]: me.name,
    updatedAt: serverTimestamp(),
  });
}

export async function declineInvite(db: Firestore, id: string, email: string) {
  await cancelInvite(db, id, email);
}

/** Un miembro sale (o el dueño quita a alguien). */
export async function removeMember(db: Firestore, id: string, uid: string) {
  await updateDoc(doc(db, paths.shared(), id), {
    members: arrayRemove(uid),
    [`memberNames.${uid}`]: deleteField(),
    updatedAt: serverTimestamp(),
  });
}

/** Borra la cuenta compartida y todos sus movimientos (solo el dueño). */
export async function deleteSharedAccount(db: Firestore, id: string) {
  for (const path of [paths.sharedTransactions(id), paths.sharedReceipts(id)]) {
    const docs = (await getDocs(collection(db, path))).docs;
    for (let i = 0; i < docs.length; i += 450) {
      const batch = writeBatch(db);
      for (const d of docs.slice(i, i + 450)) batch.delete(d.ref);
      await batch.commit();
    }
  }
  const batch = writeBatch(db);
  batch.delete(doc(db, paths.shared(), id));
  await batch.commit();
}
