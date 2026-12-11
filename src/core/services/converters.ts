import {
  Timestamp,
  type DocumentData,
  type FirestoreDataConverter,
  type QueryDocumentSnapshot,
} from "firebase/firestore";

/** Campos que en Firestore son Timestamp y en el dominio son milisegundos. */
const TIME_FIELDS = ["date", "createdAt", "updatedAt", "cursor", "endDate", "nextRun"] as const;

/**
 * Convierte Timestamp <-> millis automáticamente y añade el `id` del documento.
 * Así el dominio queda libre de tipos de Firebase.
 */
export function makeConverter<T extends { id: string }>(): FirestoreDataConverter<T> {
  return {
    toFirestore(model) {
      const { id: _id, ...rest } = model as Record<string, unknown>;
      const data: DocumentData = {};
      for (const [k, v] of Object.entries(rest)) {
        if (v === undefined) continue; // Firestore no acepta undefined
        data[k] =
          (TIME_FIELDS as readonly string[]).includes(k) && typeof v === "number"
            ? Timestamp.fromMillis(v)
            : v;
      }
      return data;
    },
    fromFirestore(snap: QueryDocumentSnapshot) {
      const raw = snap.data();
      const out: Record<string, unknown> = { id: snap.id };
      for (const [k, v] of Object.entries(raw)) {
        out[k] = v instanceof Timestamp ? v.toMillis() : v;
      }
      return out as T;
    },
  };
}
