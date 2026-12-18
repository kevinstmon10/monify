import { hiddenMoney } from "./hiddenText";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { GoogleSignin, isSuccessResponse } from "@react-native-google-signin/google-signin";
import { GoogleAuthProvider, onAuthStateChanged, signInWithCredential, signOut, type User } from "firebase/auth";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { translate, type Translator } from "@core/i18n";
import {
  accountsRepo,
  applySavingsPlan,
  budgetsRepo,
  byDateDesc,
  categoriesRepo,
  recurringRepo,
  runRecurring,
  savingsRepo,
  seedDefaults,
  transactionsRepo,
  upgradeDefaults,
} from "@core/services/finance";
import { sharedToAccount, sharedTxRepo, subscribeInvites, subscribeSharedAccounts } from "@core/services/shared";
import { ensureUserProfile, subscribeProfile } from "@core/services/users";
import type {
  Account,
  Budget,
  Category,
  CurrencyCode,
  Locale,
  RecurringRule,
  SavingsRule,
  SharedAccount,
  Transaction,
  UserProfile,
} from "@core/types/finance";
import { categoryTree, categoryWithChildren, localizeCategory, type CategoryNode } from "@core/utils/categories";
import { formatMoney, numberLocale } from "@core/utils/money";
import { planSavings } from "@core/utils/savings";
import { clearShortcutSummary } from "../modules/app-shortcuts";
import { auth, db, defaultCurrency } from "./lib/firebase";
import { usePref } from "./prefs";

export async function signInWithGoogle(): Promise<void> {
  // Aquí y no al cargar el módulo: sin client ID falla solo el botón, no el arranque de la app.
  GoogleSignin.configure({
    iosClientId: process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID,
    webClientId: process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID,
  });
  const res = await GoogleSignin.signIn();
  if (!isSuccessResponse(res) || !res.data.idToken) return; // cancelado
  await signInWithCredential(auth, GoogleAuthProvider.credential(res.data.idToken));
}

export async function logOut(): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (uid) {
    const keys = (await AsyncStorage.getAllKeys()).filter((k) => k.startsWith(cachePrefix(uid)));
    await AsyncStorage.multiRemove(keys).catch(() => {});
  }
  clearShortcutSummary();
  await GoogleSignin.signOut().catch(() => {});
  await signOut(auth);
}

export function useAuthUser(): { user: User | null; loading: boolean } {
  const [state, setState] = useState<{ user: User | null; loading: boolean }>({ user: auth.currentUser, loading: true });
  useEffect(() => onAuthStateChanged(auth, (user) => setState({ user, loading: false })), []);
  return state;
}

export interface FinanceData {
  uid: string;
  profile: UserProfile | null;
  locale: Locale;
  t: Translator;
  currency: CurrencyCode;
  /** Cuentas propias (incluidas archivadas) + compartidas. */
  accounts: Account[];
  categories: Category[];
  categoryTree: CategoryNode[];
  transactions: Transaction[];
  budgets: Budget[];
  recurring: RecurringRule[];
  savings: SavingsRule[];
  accountById: Map<string, Account>;
  categoryById: Map<string, Category>;
  loading: boolean;
  error: boolean;
  money: (minor: number) => string;
  numLocale: string;
  sharedAccounts: SharedAccount[];
  invites: SharedAccount[];
  me: { uid: string; name: string; email: string };
  /** Sin conexión: se ven los últimos datos guardados en el teléfono. */
  offline: boolean;
  /** Modo discreto: `money` devuelve "•••••" marcado; en pantalla se ve un monto difuminado (ver hiddenText). */
  hidden: boolean;
}

const Ctx = createContext<FinanceData | null>(null);

const cachePrefix = (uid: string) => `monify.cache.${uid}.`;

/** Copia local + cambios hechos sin conexión (estos ganan). shortcut: lo borrado sin conexión reaparece hasta reconectar. */
function overlay<T extends { id: string }>(stored: T[], local: T[]): T[] {
  if (!local.length) return stored;
  const byId = new Map(stored.map((x) => [x.id, x]));
  for (const x of local) byId.set(x.id, x);
  return [...byId.values()];
}

/**
 * Suscripción en tiempo real. Con `cacheKey`, la última copia del servidor se guarda en el teléfono
 * y se muestra al abrir sin conexión (`cached`). `ready` solo llega con datos del servidor: las tareas
 * automáticas (recurrentes, ahorro) nunca corren sobre una copia vieja.
 */
function useCollection<T extends { id: string }>(
  subscribe: (onData: (items: T[], fromCache: boolean) => void, onError: (e: Error) => void) => () => void,
  deps: unknown[],
  cacheKey?: string,
) {
  const [state, setState] = useState<{ items: T[]; ready: boolean; error: boolean; cached: boolean }>({ items: [], ready: false, error: false, cached: false });
  useEffect(() => {
    let alive = true;
    let fromServer = false;
    let stored: T[] = [];
    let local: T[] = [];
    const showCopy = () => setState({ items: overlay(stored, local), ready: false, error: false, cached: true });
    setState((s) => ({ ...s, ready: false }));
    if (cacheKey)
      AsyncStorage.getItem(cacheKey)
        .then((raw) => {
          if (!alive || fromServer || !raw) return;
          stored = JSON.parse(raw) as T[];
          showCopy();
        })
        .catch(() => {});
    const unsub = subscribe(
      (items, fromCache) => {
        if (cacheKey && fromCache && !fromServer) {
          local = items;
          showCopy();
          return;
        }
        if (!fromCache) fromServer = true;
        if (cacheKey && !fromCache) AsyncStorage.setItem(cacheKey, JSON.stringify(items)).catch(() => {});
        setState({ items, ready: true, error: false, cached: false });
      },
      (e) => {
        console.error(e);
        setState((s) => ({ ...s, ready: true, error: true }));
      },
    );
    return () => {
      alive = false;
      unsub();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  return state;
}

/**
 * Port de src/features/data/FinanceDataProvider.tsx (web): todos los datos del usuario en
 * tiempo real, datos iniciales, recurrentes y ahorro automático. El idioma sale del perfil.
 */
export function FinanceProvider({ user, children }: { user: User; children: React.ReactNode }) {
  const uid = user.uid;
  const email = user.email ?? "";

  const [profile, setProfile] = useState<UserProfile | null>(null);
  useEffect(() => {
    const key = cachePrefix(uid) + "profile";
    let live = false;
    AsyncStorage.getItem(key)
      .then((raw) => raw && !live && setProfile(JSON.parse(raw)))
      .catch(() => {});
    return subscribeProfile(
      db,
      uid,
      (p) => {
        live = true;
        setProfile(p);
        if (p) AsyncStorage.setItem(key, JSON.stringify(p)).catch(() => {});
      },
      (e) => console.error(e),
    );
  }, [uid]);
  const locale: Locale = profile?.locale ?? "es";
  const t = useCallback<Translator>((k, v) => translate(locale, k, v), [locale]);

  const accounts = useCollection<Account>((ok, ko) => accountsRepo.subscribe(db, uid, ok, ko), [uid], cachePrefix(uid) + "accounts");
  const categories = useCollection<Category>((ok, ko) => categoriesRepo.subscribe(db, uid, ok, ko), [uid], cachePrefix(uid) + "categories");
  const transactions = useCollection<Transaction>((ok, ko) => transactionsRepo.subscribe(db, uid, ok, ko, byDateDesc()), [uid], cachePrefix(uid) + "transactions");
  const budgets = useCollection<Budget>((ok, ko) => budgetsRepo.subscribe(db, uid, ok, ko), [uid], cachePrefix(uid) + "budgets");
  const recurring = useCollection<RecurringRule>((ok, ko) => recurringRepo.subscribe(db, uid, ok, ko), [uid], cachePrefix(uid) + "recurring");
  const savings = useCollection<SavingsRule>((ok, ko) => savingsRepo.subscribe(db, uid, ok, ko), [uid], cachePrefix(uid) + "savings");
  const shared = useCollection<SharedAccount>((ok, ko) => subscribeSharedAccounts(db, uid, ok, ko), [uid], cachePrefix(uid) + "shared");
  const invites = useCollection<SharedAccount>((ok, ko) => (email ? subscribeInvites(db, email, (x) => ok(x, false), ko) : (ok([], false), () => {})), [email]);

  // Movimientos de cada cuenta compartida (con reintentos: la membresía recién aceptada tarda en llegar).
  const sharedIds = shared.items.map((s) => s.id).sort().join(",");
  const [sharedTxs, setSharedTxs] = useState<Record<string, Transaction[]>>({});
  useEffect(() => {
    const ids = sharedIds ? sharedIds.split(",") : [];
    setSharedTxs((prev) => Object.fromEntries(Object.entries(prev).filter(([k]) => ids.includes(k))));
    const unsubs = new Map<string, () => void>();
    const timers: ReturnType<typeof setTimeout>[] = [];
    const listen = (id: string, attempt: number) => {
      unsubs.set(
        id,
        sharedTxRepo.subscribe(
          db,
          id,
          (items) => setSharedTxs((prev) => ({ ...prev, [id]: items.map((tx) => ({ ...tx, sharedId: id })) })),
          (e) => {
            if (attempt < 5) timers.push(setTimeout(() => listen(id, attempt + 1), 1000 * 2 ** attempt));
            else console.error("Cuenta compartida", id, e);
          },
          byDateDesc(),
        ),
      );
    };
    ids.forEach((id) => listen(id, 0));
    return () => {
      timers.forEach(clearTimeout);
      unsubs.forEach((u) => u());
    };
  }, [sharedIds]);

  const currency = profile?.defaultCurrency ?? defaultCurrency;

  // Perfil + datos iniciales (una vez por sesión, idempotente).
  const seeded = useRef(false);
  useEffect(() => {
    if (seeded.current) return;
    seeded.current = true;
    (async () => {
      await ensureUserProfile(db, user, { currency: defaultCurrency, locale });
      await seedDefaults(db, uid, defaultCurrency, locale, t("accounts.defaultName"));
      await upgradeDefaults(db, uid, locale);
    })().catch((e) => console.error("No se pudo preparar la cuenta", e));
  }, [uid, user, locale, t]);

  // Recurrentes vencidos.
  const runningRecurring = useRef(false);
  useEffect(() => {
    if (!recurring.ready || runningRecurring.current) return;
    const due = recurring.items.filter((r) => r.active && r.nextRun <= Date.now());
    if (!due.length) return;
    runningRecurring.current = true;
    runRecurring(db, uid, due, currency)
      .catch((e) => console.error("No se pudieron registrar los recurrentes", e))
      .finally(() => {
        runningRecurring.current = false;
      });
  }, [uid, recurring.ready, recurring.items, currency]);

  // Ahorro automático.
  const runningSavings = useRef(false);
  const [savingsTick, setSavingsTick] = useState(0);
  useEffect(() => {
    if (!savings.ready || !transactions.ready || !categories.ready || runningSavings.current) return;
    const plans = planSavings(savings.items, transactions.items, (r) => categoryWithChildren(r.categoryId, categories.items), currency);
    if (!plans.length) return;
    runningSavings.current = true;
    (async () => {
      let applied = false;
      for (const plan of plans) {
        if ((await applySavingsPlan(db, uid, plan, t("savings.autoNote", { name: plan.rule.name }))) !== null) applied = true;
      }
      return applied;
    })()
      .then((applied) => {
        runningSavings.current = false;
        if (applied) setSavingsTick((n) => n + 1);
      })
      .catch((e) => {
        runningSavings.current = false;
        console.error("No se pudo aplicar el ahorro automático", e);
      });
  }, [savingsTick, uid, savings.ready, savings.items, transactions.ready, transactions.items, categories.ready, categories.items, currency, t]);

  const hidden = usePref("hidden") === true;
  const money = useCallback((minor: number) => (hidden ? hiddenMoney : formatMoney(minor, currency, locale)), [currency, locale, hidden]);

  const value = useMemo<FinanceData>(() => {
    const cats = categories.items.map((c) => localizeCategory(c, locale)).sort((a, b) => a.name.localeCompare(b.name, locale));
    const accs = [
      ...[...accounts.items].sort((a, b) => a.createdAt - b.createdAt),
      ...[...shared.items].sort((a, b) => a.createdAt - b.createdAt).map((s) => sharedToAccount(s, uid)),
    ];
    const extra = Object.values(sharedTxs).flat();
    const txs = extra.length || transactions.cached ? [...transactions.items, ...extra].sort((a, b) => b.date - a.date) : transactions.items;
    return {
      uid,
      profile,
      locale,
      t,
      currency,
      accounts: accs,
      categories: cats,
      categoryTree: categoryTree(cats, locale),
      transactions: txs,
      budgets: budgets.items,
      recurring: [...recurring.items].sort((a, b) => a.nextRun - b.nextRun),
      savings: [...savings.items].sort((a, b) => a.createdAt - b.createdAt),
      accountById: new Map(accs.map((a) => [a.id, a])),
      categoryById: new Map(cats.map((c) => [c.id, c])),
      // Cuentas y movimientos llegan por separado; los formularios toman de ambos sus valores iniciales.
      loading: (!transactions.ready && !transactions.cached) || (!accounts.ready && !accounts.cached),
      error: transactions.error,
      money,
      numLocale: numberLocale(locale, currency),
      sharedAccounts: shared.items,
      invites: invites.items,
      me: { uid, name: user.displayName || email.split("@")[0] || "", email },
      offline: transactions.cached,
      hidden,
    };
  }, [uid, profile, locale, t, currency, accounts.items, accounts.ready, accounts.cached, categories.items, transactions, budgets.items, recurring.items, savings.items, money, shared.items, sharedTxs, invites.items, user, email, hidden]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useFinance(): FinanceData {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useFinance debe usarse dentro de <FinanceProvider>");
  return ctx;
}
