import {
  addDoc,
  collection,
  deleteDoc,
  deleteField,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  setDoc,
  updateDoc,
  type Firestore,
  type QueryConstraint,
  type Unsubscribe,
} from "firebase/firestore";
import type { NewEntity } from "../types/finance";
import { makeConverter } from "./converters";

type Timestamped = { id: string; createdAt: number; updatedAt: number };

/**
 * Repositorio CRUD genérico para una sub-colección de un usuario.
 * Recibe `db` por parámetro para no depender de cómo se inicializó Firebase
 * (web, React Native, emuladores, tests).
 */
export function createRepository<T extends Timestamped>(collectionPath: (uid: string) => string) {
  const converter = makeConverter<T>();
  const col = (db: Firestore, uid: string) =>
    collection(db, collectionPath(uid)).withConverter(converter);

  return {
    async create(db: Firestore, uid: string, data: NewEntity<T>): Promise<string> {
      const now = Date.now();
      const ref = await addDoc(col(db, uid), {
        ...data,
        id: "",
        createdAt: now,
        updatedAt: now,
      } as unknown as T);
      return ref.id;
    },

    /** Crea (o reemplaza) con un id conocido. Útil para datos idempotentes. */
    async set(db: Firestore, uid: string, id: string, data: NewEntity<T>): Promise<void> {
      const now = Date.now();
      await setDoc(doc(col(db, uid), id), { ...data, id, createdAt: now, updatedAt: now } as unknown as T);
    },

    async get(db: Firestore, uid: string, id: string): Promise<T | null> {
      const snap = await getDoc(doc(col(db, uid), id));
      return snap.exists() ? snap.data() : null;
    },

    async list(db: Firestore, uid: string, ...constraints: QueryConstraint[]): Promise<T[]> {
      const snap = await getDocs(query(col(db, uid), ...constraints));
      return snap.docs.map((d) => d.data());
    },

    /** Escucha cambios en tiempo real. Devuelve la función para dejar de escuchar. */
    subscribe(
      db: Firestore,
      uid: string,
      onData: (items: T[], fromCache: boolean) => void,
      onError: (e: Error) => void,
      ...constraints: QueryConstraint[]
    ): Unsubscribe {
      return onSnapshot(
        query(col(db, uid), ...constraints),
        (snap) => onData(snap.docs.map((d) => d.data()), snap.metadata.fromCache),
        onError,
      );
    },

    /** Actualiza campos. Un valor `null` borra el campo del documento. */
    async update(
      db: Firestore,
      uid: string,
      id: string,
      patch: { [K in keyof NewEntity<T>]?: NewEntity<T>[K] | null },
    ): Promise<void> {
      const data = converter.toFirestore({ ...patch, updatedAt: Date.now() } as unknown as T);
      for (const [k, v] of Object.entries(data)) if (v === null) data[k] = deleteField();
      await updateDoc(doc(db, collectionPath(uid), id), data);
    },

    async remove(db: Firestore, uid: string, id: string): Promise<void> {
      await deleteDoc(doc(db, collectionPath(uid), id));
    },
  };
}
