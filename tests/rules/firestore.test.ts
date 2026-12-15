import { assertFails, assertSucceeds, initializeTestEnvironment, type RulesTestEnvironment } from "@firebase/rules-unit-testing";
import { arrayRemove, arrayUnion, collection, deleteDoc, doc, getDoc, getDocs, query, setDoc, Timestamp, updateDoc, where } from "firebase/firestore";
import { readFileSync } from "node:fs";
import { afterAll, beforeAll, beforeEach, describe, it } from "vitest";

let env: RulesTestEnvironment;

const ANA = { uid: "ana", email: "ana@example.com" };
const BETO = { uid: "beto", email: "beto@example.com" };
const CARLA = { uid: "carla", email: "carla@example.com" };
const as = (u: { uid: string; email: string }, verified = true) =>
  env.authenticatedContext(u.uid, { email: u.email, email_verified: verified }).firestore();

const sharedDoc = {
  id: "s1",
  name: "Casa",
  type: "bank",
  currency: "MXN",
  initialBalance: 0,
  ownerUid: ANA.uid,
  ownerName: "Ana",
  members: [ANA.uid],
  memberNames: { [ANA.uid]: "Ana" },
  invites: [BETO.email],
  createdAt: Timestamp.now(),
  updatedAt: Timestamp.now(),
};
const txData = (by: string) => ({ type: "expense", amount: 100, accountId: "s1", date: Timestamp.now(), currency: "MXN", createdBy: by });

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: "demo-monify",
    firestore: { rules: readFileSync("firestore.rules", "utf8"), host: "127.0.0.1", port: 8080 },
  });
});
afterAll(() => env.cleanup());
beforeEach(async () => {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async (ctx) => {
    await setDoc(doc(ctx.firestore(), "shared/s1"), sharedDoc);
  });
});

describe("datos personales", () => {
  it("cada quien solo ve lo suyo", async () => {
    await assertSucceeds(setDoc(doc(as(ANA), "users/ana/transactions/t1"), { type: "expense", amount: 5, accountId: "a", date: Timestamp.now() }));
    await assertFails(getDoc(doc(as(BETO), "users/ana/transactions/t1")));
  });
  it("fotos de ticket: solo string y de tamaño razonable", async () => {
    await assertSucceeds(setDoc(doc(as(ANA), "users/ana/receipts/t1"), { data: "data:image/jpeg;base64,AAAA", createdAt: Timestamp.now() }));
    await assertFails(setDoc(doc(as(ANA), "users/ana/receipts/t2"), { data: "x".repeat(950000), createdAt: Timestamp.now() }));
    await assertFails(setDoc(doc(as(ANA), "users/ana/receipts/t3"), { data: "x", extra: 1 }));
    await assertFails(getDoc(doc(as(BETO), "users/ana/receipts/t1")));
  });
});

describe("cuentas compartidas", () => {
  it("crear: solo como dueño y único miembro", async () => {
    await assertSucceeds(setDoc(doc(as(BETO), "shared/s2"), { ...sharedDoc, ownerUid: BETO.uid, members: [BETO.uid], invites: [] }));
    await assertFails(setDoc(doc(as(BETO), "shared/s3"), { ...sharedDoc, ownerUid: BETO.uid, members: [BETO.uid, ANA.uid] }));
    await assertFails(setDoc(doc(as(BETO), "shared/s4"), sharedDoc));
  });

  it("ve la cuenta el miembro y el invitado (con correo verificado); nadie más", async () => {
    await assertSucceeds(getDoc(doc(as(ANA), "shared/s1")));
    await assertSucceeds(getDoc(doc(as(BETO), "shared/s1")));
    await assertFails(getDoc(doc(as(BETO, false), "shared/s1")));
    await assertFails(getDoc(doc(as(CARLA), "shared/s1")));
  });

  it("las consultas de la app funcionan: mis cuentas e invitaciones a mi correo", async () => {
    await assertSucceeds(getDocs(query(collection(as(ANA), "shared"), where("members", "array-contains", ANA.uid))));
    await assertSucceeds(getDocs(query(collection(as(BETO), "shared"), where("invites", "array-contains", BETO.email))));
    await assertFails(getDocs(query(collection(as(CARLA), "shared"), where("invites", "array-contains", BETO.email))));
    await assertFails(getDocs(collection(as(CARLA), "shared")));
  });

  it("el invitado acepta o rechaza, pero no puede meter a otros", async () => {
    const ref = doc(as(BETO), "shared/s1");
    await assertFails(updateDoc(ref, { members: arrayUnion(BETO.uid, CARLA.uid), invites: arrayRemove(BETO.email), "memberNames.beto": "Beto" }));
    await assertFails(updateDoc(ref, { members: arrayUnion(BETO.uid), invites: arrayRemove(BETO.email), "memberNames.ana": "Hack" }));
    await assertSucceeds(updateDoc(ref, { members: arrayUnion(BETO.uid), invites: arrayRemove(BETO.email), "memberNames.beto": "Beto" }));
  });

  it("un desconocido no puede aceptar una invitación ajena", async () => {
    await assertFails(updateDoc(doc(as(CARLA), "shared/s1"), { members: arrayUnion(CARLA.uid), invites: arrayRemove(BETO.email) }));
  });

  describe("con Beto ya como miembro", () => {
    beforeEach(async () => {
      await env.withSecurityRulesDisabled(async (ctx) => {
        await updateDoc(doc(ctx.firestore(), "shared/s1"), { members: [ANA.uid, BETO.uid], invites: [], "memberNames.beto": "Beto" });
      });
    });

    it("ambos registran movimientos; un extraño no", async () => {
      await assertSucceeds(setDoc(doc(as(BETO), "shared/s1/transactions/t1"), txData(BETO.uid)));
      await assertSucceeds(updateDoc(doc(as(ANA), "shared/s1/transactions/t1"), { amount: 200 }));
      await assertFails(setDoc(doc(as(BETO), "shared/s1/transactions/t2"), txData(ANA.uid)));
      await assertFails(getDoc(doc(as(CARLA), "shared/s1/transactions/t1")));
      await assertFails(setDoc(doc(as(CARLA), "shared/s1/transactions/t3"), txData(CARLA.uid)));
    });

    it("nadie puede cambiar quién registró un movimiento", async () => {
      await assertSucceeds(setDoc(doc(as(BETO), "shared/s1/transactions/t1"), { ...txData(BETO.uid), createdByName: "Beto" }));
      await assertFails(updateDoc(doc(as(BETO), "shared/s1/transactions/t1"), { createdBy: ANA.uid }));
      await assertFails(updateDoc(doc(as(BETO), "shared/s1/transactions/t1"), { createdByName: "Ana" }));
      await assertSucceeds(updateDoc(doc(as(ANA), "shared/s1/transactions/t1"), { amount: 300 }));
    });

    it("un movimiento viejo sin autor solo puede quedar a tu nombre", async () => {
      await env.withSecurityRulesDisabled(async (ctx) => {
        await setDoc(doc(ctx.firestore(), "shared/s1/transactions/old"), { type: "expense", amount: 1, accountId: "s1", date: Timestamp.now() });
      });
      await assertFails(updateDoc(doc(as(BETO), "shared/s1/transactions/old"), { createdBy: ANA.uid }));
      await assertSucceeds(updateDoc(doc(as(BETO), "shared/s1/transactions/old"), { createdBy: BETO.uid }));
    });

    it("un miembro puede invitar y salirse, pero no echar a otros ni volverse dueño", async () => {
      const ref = doc(as(BETO), "shared/s1");
      await assertSucceeds(updateDoc(ref, { invites: arrayUnion(CARLA.email) }));
      await assertFails(updateDoc(ref, { members: [BETO.uid] }));
      await assertFails(updateDoc(ref, { ownerUid: BETO.uid }));
      await assertFails(deleteDoc(ref));
      await assertSucceeds(updateDoc(ref, { members: arrayRemove(BETO.uid) }));
    });

    it("el dueño puede quitar miembros y borrar la cuenta", async () => {
      await assertSucceeds(updateDoc(doc(as(ANA), "shared/s1"), { members: arrayRemove(BETO.uid) }));
      await assertSucceeds(deleteDoc(doc(as(ANA), "shared/s1")));
    });
  });
});
