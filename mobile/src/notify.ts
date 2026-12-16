import { computeInsights, insightText } from "./insights";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Notifications from "expo-notifications";
import { router } from "expo-router";
import { useEffect } from "react";
import { computeAlerts } from "@core/utils/alerts";
import { isDebtAccount, nextMonthDay } from "@core/utils/debts";
import { addMonths, startOfDay, startOfMonth } from "@core/utils/dates";
import { accountBalances } from "@core/utils/money";
import { monthReport } from "@core/utils/reports";
import { detectSubscriptions } from "@core/utils/subscriptions";
import { upcomingSavings } from "@core/utils/savings";
import { useFinance, type FinanceData } from "./finance";
import { usePref, useReminderHour } from "./prefs";

const DAY = 24 * 3600 * 1000;
/** iOS guarda como mucho 64 notificaciones programadas por app. */
const MAX_SCHEDULED = 60;
const SENT_KEY = "monify.notified";

Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false }),
});

/** Pide permiso si aún se puede; `false` si el usuario lo bloqueó. */
export async function requestNotifyPermission(): Promise<boolean> {
  const cur = await Notifications.getPermissionsAsync();
  if (cur.granted) return true;
  if (!cur.canAskAgain) return false;
  return (await Notifications.requestPermissionsAsync()).granted;
}

export interface PlannedNotification {
  id: string;
  title: string;
  body: string;
  /** `undefined` = mostrar ya. */
  at?: number;
  url: string;
}

/** A las 9:00 del día de `ms`. */
const at9 = (ms: number) => new Date(ms).setHours(9, 0, 0, 0);

/** Qué avisar y cuándo, con los datos actuales. Se recalcula entero cada vez que cambian. */
export function planNotifications(
  d: Pick<FinanceData, "recurring" | "budgets" | "accounts" | "transactions" | "categories" | "savings" | "categoryById" | "money" | "t" | "locale" | "uid">,
  now = Date.now(),
  reminderHour: number | null = null,
): PlannedNotification[] {
  const { t, money } = d;
  const fmt = new Intl.DateTimeFormat(d.locale, { day: "numeric", month: "short" });
  const out: PlannedNotification[] = [];

  // Recurrentes: el día anterior.
  for (const r of d.recurring) {
    const at = at9(r.nextRun - DAY);
    if (!r.active || at <= now) continue;
    const name = r.note || d.categoryById.get(r.categoryId ?? "")?.name || t(`type.${r.type}`);
    out.push({ id: `rec_${r.id}_${r.nextRun}`, at, url: "/more/recurring", title: t("notify.recurringTitle", { name }), body: t("notify.recurringBody", { amount: money(r.amount), date: fmt.format(r.nextRun) }) });
  }

  // Tarjetas y préstamos: dos días antes de la fecha de pago.
  const balances = accountBalances(d.accounts, d.transactions);
  for (const a of d.accounts) {
    const owed = -(balances[a.id] ?? 0);
    if (a.archived || !isDebtAccount(a) || !a.dueDay || owed <= 0) continue;
    const due = nextMonthDay(a.dueDay, now);
    const at = at9(due - 2 * DAY);
    if (at > now) out.push({ id: `card_${a.id}_${due}`, at, url: "/more/debts", title: t("notify.cardTitle", { name: a.name }), body: t("notify.cardBody", { amount: money(owed), date: fmt.format(due) }) });
  }

  // Ahorros por calendario: el mismo día.
  for (const u of upcomingSavings(d.savings, now, 2)) {
    if (u.date === undefined || at9(u.date) <= now) continue;
    out.push({ id: `sav_${u.rule.id}_${u.date}`, at: at9(u.date), url: "/savings", title: t("notify.savingTitle", { name: u.rule.name }), body: t("notify.savingBody", { amount: money(u.amount) }) });
  }

  // Presupuestos al 90 % o pasados: en el momento (una sola vez por umbral y mes, ver `id`).
  for (const a of computeAlerts({ savings: [], recurring: [], budgets: d.budgets, accounts: [], balances, transactions: d.transactions, categories: d.categories, now })) {
    if (a.kind !== "budget") continue;
    const name = d.categoryById.get(a.budget.categoryId)?.name ?? "—";
    out.push({
      id: a.id,
      url: "/more/budgets",
      title: a.ratio > 1 ? t("notify.budgetOverTitle", { name }) : t("notify.budgetTitle", { name, pct: Math.round(a.ratio * 100) }),
      body: t("notify.budgetBody", { spent: money(a.spent), limit: money(a.limit) }),
    });
  }

  // Avisos inteligentes (gasto arriba de lo normal, cargo raro): en el momento, una vez cada uno.
  for (const i of computeInsights(d, now).slice(0, 3)) out.push({ id: i.key, url: i.kind === "unusual" ? `/tx?id=${i.txId}` : "/more/reports", ...insightText(i, d) });

  // Suscripciones que subieron de precio: en el momento, una vez por cargo.
  for (const s of detectSubscriptions(d.transactions, d.recurring, now)) {
    if (!s.increased) continue;
    out.push({ id: `subup_${s.key}_${s.lastDate}`, url: "/more/subscriptions", title: t("notify.subUpTitle", { name: s.note }), body: t("notify.subUpBody", { amount: money(s.amount), prev: money(s.previousAmount) }) });
  }

  // Resumen del mes: el día 1 a las 9:00, con lo registrado hasta la última vez que se abrió la app.
  const month = startOfMonth(now);
  const r = monthReport(d.transactions, month, d.categoryById);
  if (r.expense > 0) {
    const name = new Intl.DateTimeFormat(d.locale, { month: "long" }).format(month);
    const change = r.previous.expense ? Math.round(((r.expense - r.previous.expense) / r.previous.expense) * 100) : null;
    const top = r.expenseChanges.find((c) => c.delta > 0 && c.categoryId);
    const parts = [
      change === null || change === 0
        ? t("notify.monthBody", { amount: money(r.expense) })
        : t(change > 0 ? "notify.monthMore" : "notify.monthLess", { amount: money(r.expense), pct: Math.abs(change) }),
    ];
    if (top) parts.push(t("notify.monthTop", { name: d.categoryById.get(top.categoryId)?.name ?? "—", amount: money(top.delta) }));
    const first = addMonths(month, 1, 1);
    out.push({ id: `month_${month}`, at: at9(first), url: `/more/reports?month=${month}`, title: t("notify.monthTitle", { month: name }), body: parts.join(" ") });
  }

  // Recordatorio diario: los próximos 7 días, menos hoy si ya anotaste algo.
  if (reminderHour !== null) {
    const today = startOfDay(now);
    const wroteToday = d.transactions.some((x) => x.createdAt >= today && !x.recurringId && !x.savingsRuleId && (!x.createdBy || x.createdBy === d.uid));
    for (let i = wroteToday ? 1 : 0; i < 7; i++) {
      const at = new Date(today + i * DAY + 12 * 3600 * 1000).setHours(reminderHour, 0, 0, 0);
      if (at > now) out.push({ id: `rem_${at}`, at, url: "/tx", title: t("notify.reminderTitle"), body: t("notify.reminderBody") });
    }
  }

  return out.sort((x, y) => (x.at ?? 0) - (y.at ?? 0));
}

async function sync(plan: PlannedNotification[]): Promise<void> {
  await Notifications.cancelAllScheduledNotificationsAsync();
  const sent = new Set<string>(JSON.parse((await AsyncStorage.getItem(SENT_KEY)) ?? "[]"));
  let scheduled = 0;
  for (const n of plan) {
    const content = { title: n.title, body: n.body, data: { url: n.url } };
    if (n.at === undefined) {
      if (sent.has(n.id)) continue;
      sent.add(n.id);
      await Notifications.scheduleNotificationAsync({ content, trigger: null });
    } else if (scheduled < MAX_SCHEDULED) {
      scheduled++;
      await Notifications.scheduleNotificationAsync({ content, trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: n.at } });
    }
  }
  await AsyncStorage.setItem(SENT_KEY, JSON.stringify([...sent].slice(-100)));
}

/** Mantiene las notificaciones al día con los datos y abre la pantalla al tocarlas. */
export function useNotifications() {
  const data = useFinance();
  const enabled = usePref("notify");
  const reminderHour = useReminderHour();
  const { loading, recurring, budgets, accounts, transactions, categories, savings, locale, hidden } = data;

  useEffect(() => {
    if (enabled === undefined || reminderHour === undefined || loading) return;
    if (!enabled) {
      void Notifications.cancelAllScheduledNotificationsAsync();
      return;
    }
    // Espera a que los datos se asienten (llegan varias colecciones seguidas).
    const timer = setTimeout(() => {
      sync(planNotifications(data, Date.now(), reminderHour)).catch((e) => console.warn("No se pudieron programar las notificaciones", e));
    }, 2000);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, reminderHour, loading, recurring, budgets, accounts, transactions, categories, savings, locale, hidden]);

  const response = Notifications.useLastNotificationResponse();
  useEffect(() => {
    const url = response?.notification.request.content.data?.url;
    if (typeof url === "string") router.push(url as never);
  }, [response]);
}
