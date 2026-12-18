import { router } from "expo-router";
import { useEffect, useRef } from "react";
import { accountForCard } from "@core/brands";
import { accountForAlert, parseBankAlert } from "@core/utils/bankAlert";
import { DEFAULT_ACCOUNT_ID } from "@core/defaults";
import { transactionsRepo } from "@core/services/finance";
import { trainCategoryModel } from "@core/utils/classify";
import { suggestCategory } from "@core/utils/rules";
import { startOfMonth } from "@core/utils/dates";
import { categoryWithChildren } from "@core/utils/categories";
import { accountBalances, budgetProgress, formatMoney, inMonth, summarize } from "@core/utils/money";
import { safeToSpend } from "@core/utils/spending";
import { ackWatchExpenses, indexSpotlight, onPendingShortcut, onWatchExpense, takeWatchExpenses, setShortcutSummary, setWidgetSummary, takePendingShortcut } from "../modules/app-shortcuts";
import { rememberWalletCards, usePref } from "./prefs";
import { useFinance } from "./finance";
import { db } from "./lib/firebase";

/**
 * Deja listos los textos de "Gasto del mes" y "Saldo total" para Siri y la app Atajos.
 * Se actualizan cada vez que cambian los datos con la app abierta.
 */
export function useShortcutSummary() {
  const { transactions, accounts, recurring, savings, budgets, categories, currency, locale, loading, t } = useFinance();
  const lock = usePref("lock");
  const hidden = usePref("hidden");
  useEffect(() => {
    if (loading || lock === undefined || hidden === undefined) return;
    const now = Date.now();
    // Con el código de moneda: "$" solo no distingue MXN de USD.
    const money = (minor: number) => {
      const s = formatMoney(minor, currency, locale);
      return s.includes(currency) ? s : `${s} ${currency}`;
    };
    const month = new Intl.DateTimeFormat(locale, { month: "long" }).format(now);
    const spent = summarize(inMonth(transactions, startOfMonth(now))).expense;
    const balances = accountBalances(accounts, transactions);
    const total = accounts.filter((a) => !a.archived).reduce((sum, a) => sum + (balances[a.id] ?? 0), 0);
    const asOf = t("shortcut.asOf", { date: new Intl.DateTimeFormat(locale, { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }).format(now) });
    const today = safeToSpend(accounts, transactions, recurring, savings, now, { budgets, categories });
    setShortcutSummary({
      spent: `${t("shortcut.spent", { amount: money(spent), month })} ${asOf}`,
      balance: `${t("shortcut.balance", { amount: money(total) })} ${asOf}`,
      today: `${today.leftToday < 0 ? t("shortcut.todayOver", { amount: money(-today.leftToday) }) : t("shortcut.today", { amount: money(today.leftToday) })} ${asOf}`,
    });

    // Widgets: se ven sin Face ID (pantalla bloqueada), así que con bloqueo o modo discreto no llevan montos.
    const masked = lock || hidden;
    const show = (minor: number) => (masked ? "•••" : formatMoney(minor, currency, locale));
    let bSpent = 0;
    let bLimit = 0;
    for (const b of budgets) {
      const p = budgetProgress(b, transactions, now, categoryWithChildren(b.categoryId, categories));
      bSpent += p.spent;
      bLimit += p.limit;
    }
    setWidgetSummary({
      todayLabel: t("widget.today"),
      today: show(today.leftToday),
      todayOver: today.leftToday < 0,
      balanceLabel: t("widget.balance"),
      balance: show(total),
      spentLabel: t("widget.spent", { month }),
      spent: show(spent),
      budgetLabel: t("nav.budgets"),
      budget: budgets.length ? (masked ? "•••" : t("budgets.spentOf", { spent: show(bSpent), limit: show(bLimit) })) : t("widget.noBudgets"),
      budgetRatio: budgets.length && bLimit > 0 ? bSpent / bLimit : undefined,
      updated: new Intl.DateTimeFormat(locale, { hour: "numeric", minute: "2-digit" }).format(now),
    });
  }, [transactions, accounts, recurring, savings, budgets, categories, currency, locale, loading, lock, hidden, t]);
}

/** Abre la pantalla que pidió un atajo de iOS (al arrancar la app o con la app ya abierta). */
export function useShortcutRouting() {
  useEffect(() => {
    const go = () => {
      const href = takePendingShortcut();
      // Solo rutas del formulario de movimiento: nada de lo guardado decide otra navegación.
      if (href?.startsWith("/tx?") || href === "/tx") router.push(href as never);
    };
    go();
    return onPendingShortcut(go);
  }, []);
}

/** Cuántos movimientos recientes se pueden buscar desde Spotlight. */
const SPOTLIGHT_MAX = 500;

/**
 * Deja los movimientos recientes buscables desde Spotlight ("Oxxo" → tus compras en Oxxo).
 * Con el bloqueo o el modo discreto activos no se indexan montos: Spotlight no pide Face ID.
 */
export function useSpotlight() {
  const { transactions, accountById, categoryById, currency, locale, loading, t } = useFinance();
  const lock = usePref("lock");
  const hidden = usePref("hidden");
  useEffect(() => {
    if (loading || lock === undefined || hidden === undefined) return;
    const timer = setTimeout(() => {
      const fmt = new Intl.DateTimeFormat(locale, { day: "numeric", month: "short", year: "numeric" });
      const items = transactions.slice(0, SPOTLIGHT_MAX).map((tx) => {
        const cat = tx.categoryId ? categoryById.get(tx.categoryId)?.name : undefined;
        const sign = tx.type === "expense" ? "-" : tx.type === "income" ? "+" : "";
        const amount = lock || hidden ? undefined : `${sign}${formatMoney(tx.amount, tx.currency ?? currency, locale)}`;
        return {
          id: tx.id,
          title: tx.note || cat || t(`type.${tx.type}`),
          detail: [amount, fmt.format(tx.date), cat, accountById.get(tx.accountId)?.name].filter(Boolean).join(" · "),
        };
      });
      indexSpotlight(items).catch((e) => console.warn("No se pudo actualizar Spotlight", e));
    }, 3000);
    return () => clearTimeout(timer);
  }, [transactions, accountById, categoryById, currency, locale, loading, lock, hidden, t]);
}

/**
 * Guarda los gastos anotados en el Apple Watch: en la cuenta predeterminada, con la categoría
 * que sugieren tus reglas o tu historial. Se quitan de la cola solo después de guardarse.
 */
export function useWatchInbox() {
  const { uid, accounts, transactions, categoryById, profile, currency, loading } = useFinance();
  const latest = useRef({ accounts, transactions, categoryById, profile, currency });
  useEffect(() => {
    latest.current = { accounts, transactions, categoryById, profile, currency };
  });
  useEffect(() => {
    if (loading || !uid) return;
    let draining = false;
    const drain = async () => {
      if (draining) return;
      draining = true;
      try {
        const items = takeWatchExpenses();
        if (!items.length) return;
        // Para ofrecer esos nombres al ligar una cuenta con su tarjeta de Apple Pay.
        void rememberWalletCards(items.map((it) => it.card ?? "")).catch(() => undefined);
        const d = latest.current;
        const fallback = d.accounts.find((a) => a.id === DEFAULT_ACCOUNT_ID && !a.archived) ?? d.accounts.find((a) => !a.archived && !a.sharedId);
        if (!fallback) return;
        const models = { expense: trainCategoryModel(d.transactions, "expense"), income: trainCategoryModel(d.transactions, "income") };
        // Movimientos ya guardados (o de esta tanda) para no anotar dos veces el aviso de una compra hecha con Apple Pay.
        const seen = d.transactions.map((x) => ({ type: x.type, amount: x.amount, date: x.date }));
        for (const it of items) {
          // Avisos del banco (SMS o correo): monto, tipo y cuenta salen del texto; si no es un movimiento claro, se descarta.
          const alert = it.alert ? parseBankAlert(it.alert) : null;
          const type = alert?.type ?? "expense";
          const amount = alert ? alert.amount : it.alert ? 0 : Math.round(Number(it.amount) * 100);
          if (!(amount > 0)) {
            ackWatchExpenses([it.id]);
            continue;
          }
          const date = Math.min(it.date, Date.now());
          // Solo avisos y Apple Pay (que siempre trae "card"): lo anotado a mano en el reloj nunca se descarta.
          if ((alert || it.card !== undefined) && seen.some((x) => x.type === type && x.amount === amount && Math.abs(x.date - date) < 15 * 60_000)) {
            ackWatchExpenses([it.id]);
            continue;
          }
          seen.push({ type, amount, date });
          const note = (alert ? (alert.merchant ?? "") : it.note).trim();
          // Compras de Apple Pay y avisos: la cuenta de esa tarjeta si se reconoce; si no, la predeterminada.
          const account = (alert ? accountForAlert(d.accounts, alert) : accountForCard(d.accounts, it.card)) ?? fallback;
          const categoryId = suggestCategory(d.profile?.rules, models[type], type, note, d.categoryById);
          await transactionsRepo.create(db, uid, {
            type,
            amount,
            currency: d.currency,
            accountId: account.id,
            date,
            ...(categoryId ? { categoryId } : {}),
            ...(note ? { note } : {}),
          });
          ackWatchExpenses([it.id]);
        }
      } catch (e) {
        console.warn("No se pudieron guardar los gastos del reloj", e);
      } finally {
        draining = false;
      }
    };
    void drain();
    return onWatchExpense(() => void drain());
  }, [uid, loading]);
}
