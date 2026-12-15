"use client";

import { useColorScheme } from "@mui/material/styles";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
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
  RecurringRule,
  SavingsRule,
  SharedAccount,
  Transaction,
  UserProfile,
} from "@core/types/finance";
import { categoryTree, categoryWithChildren, localizeCategory, type CategoryNode } from "@core/utils/categories";
import { planSavings } from "@core/utils/savings";
import { formatMoney, numberLocale } from "@core/utils/money";
import { useAuth } from "@/features/auth/AuthProvider";
import { usePreferences } from "@/features/preferences/PreferencesProvider";
import { env } from "@/lib/env";
import { firestore } from "@/lib/firebase/client";

interface FinanceData {
  uid: string;
  profile: UserProfile | null;
  currency: CurrencyCode;
  accounts: Account[];
  categories: Category[];
  /** Categorías agrupadas: principales con sus subcategorías, ordenadas por nombre. */
  categoryTree: CategoryNode[];
  transactions: Transaction[];
  budgets: Budget[];
  recurring: RecurringRule[];
  savings: SavingsRule[];
  accountById: Map<string, Account>;
  categoryById: Map<string, Category>;
  /** true hasta que llegan los movimientos por primera vez. */
  loading: boolean;
  error: boolean;
  /** Formatea centavos con la moneda e idioma del usuario. */
  money: (minor: number) => string;
  /** Locale de números (idioma + país de la moneda), p. ej. "es-MX". */
  numLocale: string;
  /** Cuentas compartidas donde soy miembro (también aparecen dentro de `accounts`). */
  sharedAccounts: SharedAccount[];
  /** Invitaciones pendientes a cuentas compartidas de otras personas. */
  invites: SharedAccount[];
  /** Nombre y correo para mostrar a los demás miembros. */
  me: { uid: string; name: string; email: string };
}

const Ctx = createContext<FinanceData | null>(null);

function useCollection<T>(
  subscribe: (onData: (items: T[]) => void, onError: (e: Error) => void) => () => void,
  deps: unknown[],
) {
  const [items, setItems] = useState<T[]>([]);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState(false);
  useEffect(() => {
    setReady(false);
    return subscribe(
      (data) => {
        setItems(data);
        setReady(true);
        setError(false);
      },
      (e) => {
        console.error(e);
        setError(true);
        setReady(true);
      },
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  return { items, ready, error };
}

/**
 * Carga en tiempo real todos los datos del usuario una sola vez y los comparte
 * con todas las pantallas. También siembra los datos iniciales y procesa los recurrentes.
 */
export function FinanceDataProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const uid = user!.uid; // se monta solo dentro de RequireAuth
  const db = firestore();
  const { locale, setLocale, t } = usePreferences();
  const { setMode } = useColorScheme();

  const [profile, setProfile] = useState<UserProfile | null>(null);
  useEffect(() => subscribeProfile(db, uid, setProfile, (e) => console.error(e)), [db, uid]);

  const accounts = useCollection<Account>((ok, ko) => accountsRepo.subscribe(db, uid, ok, ko), [db, uid]);
  const categories = useCollection<Category>((ok, ko) => categoriesRepo.subscribe(db, uid, ok, ko), [db, uid]);
  const transactions = useCollection<Transaction>(
    (ok, ko) => transactionsRepo.subscribe(db, uid, ok, ko, byDateDesc()),
    [db, uid],
  );
  const budgets = useCollection<Budget>((ok, ko) => budgetsRepo.subscribe(db, uid, ok, ko), [db, uid]);
  const recurring = useCollection<RecurringRule>((ok, ko) => recurringRepo.subscribe(db, uid, ok, ko), [db, uid]);

  const savings = useCollection<SavingsRule>((ok, ko) => savingsRepo.subscribe(db, uid, ok, ko), [db, uid]);

  // Cuentas compartidas: las mías, las invitaciones y los movimientos de cada una.
  const email = user?.email ?? "";
  const shared = useCollection<SharedAccount>((ok, ko) => subscribeSharedAccounts(db, uid, ok, ko), [db, uid]);
  const invites = useCollection<SharedAccount>(
    (ok, ko) => (email ? subscribeInvites(db, email, ok, ko) : (ok([]), () => {})),
    [db, email],
  );
  const sharedIds = shared.items.map((s) => s.id).sort().join(",");
  const [sharedTxs, setSharedTxs] = useState<Record<string, Transaction[]>>({});
  useEffect(() => {
    const ids = sharedIds ? sharedIds.split(",") : [];
    setSharedTxs((prev) => Object.fromEntries(Object.entries(prev).filter(([k]) => ids.includes(k))));
    // Recién creada o aceptada, la membresía puede no haber llegado aún al servidor y las reglas
    // rechazan la escucha: se reintenta unas veces con espera creciente.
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
  }, [db, sharedIds]);

  const currency = profile?.defaultCurrency ?? env.defaultCurrency;

  // Perfil + datos iniciales (una vez por sesión).
  const seeded = useRef(false);
  useEffect(() => {
    if (!user || seeded.current) return;
    seeded.current = true;
    (async () => {
      try {
        await ensureUserProfile(db, user, { currency: env.defaultCurrency, locale });
        await seedDefaults(db, uid, env.defaultCurrency, locale, t("accounts.defaultName"));
        await upgradeDefaults(db, uid, locale);
      } catch (e) {
        console.error("No se pudo preparar la cuenta", e);
      }
    })();
  }, [db, uid, user, locale, t]);

  // El perfil de Firestore manda sobre idioma y tema (así se sincroniza entre dispositivos).
  useEffect(() => {
    if (profile?.locale && profile.locale !== locale) setLocale(profile.locale);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profile?.locale]);
  useEffect(() => {
    if (profile?.themeMode) setMode(profile.themeMode);
  }, [profile?.themeMode, setMode]);

  // Movimientos recurrentes pendientes.
  const runningRecurring = useRef(false);
  useEffect(() => {
    if (!recurring.ready || runningRecurring.current) return;
    const now = Date.now();
    const due = recurring.items.filter((r) => r.active && r.nextRun <= now);
    if (!due.length) return;
    runningRecurring.current = true;
    runRecurring(db, uid, due, currency)
      .catch((e) => console.error("No se pudieron registrar los recurrentes", e))
      .finally(() => {
        runningRecurring.current = false;
      });
  }, [db, uid, recurring.ready, recurring.items, currency]);

  // Ahorro automático: cada depósito nuevo de la categoría elegida aparta su monto.
  const runningSavings = useRef(false);
  const [savingsTick, setSavingsTick] = useState(0);
  useEffect(() => {
    if (!savings.ready || !transactions.ready || !categories.ready || runningSavings.current) return;
    const plans = planSavings(
      savings.items,
      transactions.items,
      (r) => categoryWithChildren(r.categoryId, categories.items),
      currency,
    );
    if (!plans.length) return;
    runningSavings.current = true;
    (async () => {
      let applied = false;
      for (const plan of plans) {
        const res = await applySavingsPlan(db, uid, plan, t("savings.autoNote", { name: plan.rule.name }));
        if (res !== null) applied = true;
      }
      return applied;
    })()
      .then((applied) => {
        runningSavings.current = false;
        // Por si llegaron depósitos mientras se aplicaba: vuelve a revisar.
        if (applied) setSavingsTick((n) => n + 1);
      })
      .catch((e) => {
        runningSavings.current = false;
        console.error("No se pudo aplicar el ahorro automático", e);
      });
  }, [savingsTick, db, uid, savings.ready, savings.items, transactions.ready, transactions.items, categories.ready, categories.items, currency, t]);

  const money = useCallback((minor: number) => formatMoney(minor, currency, locale), [currency, locale]);

  const value = useMemo<FinanceData>(() => {
    // Las categorías por defecto se muestran en el idioma actual.
    const sortedCategories = categories.items
      .map((c) => localizeCategory(c, locale))
      .sort((a, b) => a.name.localeCompare(b.name, locale));
    const sortedAccounts = [
      ...[...accounts.items].sort((a, b) => a.createdAt - b.createdAt),
      ...[...shared.items].sort((a, b) => a.createdAt - b.createdAt).map((s) => sharedToAccount(s, uid)),
    ];
    const extra = Object.values(sharedTxs).flat();
    const allTxs = extra.length ? [...transactions.items, ...extra].sort((a, b) => b.date - a.date) : transactions.items;
    return {
      uid,
      profile,
      currency,
      accounts: sortedAccounts,
      categories: sortedCategories,
      categoryTree: categoryTree(sortedCategories, locale),
      transactions: allTxs,
      budgets: budgets.items,
      recurring: [...recurring.items].sort((a, b) => a.nextRun - b.nextRun),
      savings: [...savings.items].sort((a, b) => a.createdAt - b.createdAt),
      accountById: new Map(sortedAccounts.map((a) => [a.id, a])),
      categoryById: new Map(sortedCategories.map((c) => [c.id, c])),
      loading: !transactions.ready,
      error: transactions.error,
      money,
      numLocale: numberLocale(locale, currency),
      sharedAccounts: shared.items,
      invites: invites.items,
      me: { uid, name: user?.displayName || email.split("@")[0] || "", email },
    };
  }, [uid, profile, currency, accounts.items, categories.items, transactions.items, transactions.ready, transactions.error, budgets.items, recurring.items, savings.items, money, locale, shared.items, sharedTxs, invites.items, user, email]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useFinance(): FinanceData {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useFinance debe usarse dentro de <FinanceDataProvider>");
  return ctx;
}
