import { router } from "expo-router";
import { useMemo, useState, type ReactNode } from "react";
import { Alert, Pressable, Text, View, type ColorValue } from "react-native";
import { acceptPendingSaving, skipPendingSaving, snoozePendingSaving } from "@core/services/finance";
import { acceptInvite, declineInvite } from "@core/services/shared";
import type { DashboardWidget } from "@core/types/dashboard";
import { computeAlerts } from "@core/utils/alerts";
import { categoryWithChildren, rootCategoryId } from "@core/utils/categories";
import { computeCustomChart, cumulativeDaily } from "@core/utils/charts";
import { addMonths, startOfMonth } from "@core/utils/dates";
import { accountBalances, budgetProgress, expenseByCategory, inMonth, monthlyTotals, summarize } from "@core/utils/money";
import { monthEndProjection, netWorthSeries } from "@core/utils/reports";
import { upcomingSavings, visiblePending } from "@core/utils/savings";
import { BarChart, Donut, HBars, LineChart, sliceColor, type Slice } from "./charts";
import { useFinance } from "./finance";
import { db } from "./lib/firebase";
import { TxRow } from "./rows";
import { colors, lines } from "./theme";
import { actionSheet, Big, Button, Card, CatIcon, Empty, Icon, KV, ListCard, Muted, Progress, Row, showSaveError } from "./ui";

export function WidgetCard({ title, action, children, padded = true }: { title: string; action?: { label: string; onPress: () => void }; children: ReactNode; padded?: boolean }) {
  return (
    <View style={{ backgroundColor: colors.card, borderRadius: 16, borderCurve: "continuous", overflow: "hidden" }}>
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 16, paddingTop: 14, paddingBottom: padded ? 4 : 8 }}>
        <Text style={{ fontSize: 16, fontWeight: "700", color: colors.text, flex: 1 }}>{title}</Text>
        {action && (
          <Pressable onPress={action.onPress} hitSlop={8} accessibilityRole="link">
            <Text style={{ color: colors.primary, fontWeight: "600" }}>{action.label}</Text>
          </Pressable>
        )}
      </View>
      <View style={padded ? { padding: 16, paddingTop: 8, gap: 8 } : undefined}>{children}</View>
    </View>
  );
}

const useMonthTxs = () => {
  const { transactions } = useFinance();
  return useMemo(() => inMonth(transactions, Date.now()), [transactions]);
};

const monthShort = (locale: string, ms: number) => new Intl.DateTimeFormat(locale, { month: "short" }).format(ms).replace(".", "");

function Summary() {
  const { money, t, locale } = useFinance();
  const s = summarize(useMonthTxs());
  const month = new Intl.DateTimeFormat(locale, { month: "long" }).format(Date.now());
  return (
    <Card>
      <Muted>{t("dashboard.balanceOf", { month })}</Muted>
      <Big color={s.net < 0 ? colors.expense : colors.text}>{money(s.net)}</Big>
      <View style={{ flexDirection: "row", gap: 12, marginTop: 4 }}>
        <Stat icon="south-west" label={t("dashboard.income")} value={money(s.income)} color={colors.income} />
        <Stat icon="north-east" label={t("dashboard.expenses")} value={money(s.expense)} color={colors.expense} />
      </View>
    </Card>
  );
}

function Stat({ icon, label, value, color }: { icon: "south-west" | "north-east"; label: string; value: string; color: ColorValue }) {
  return (
    <View style={{ flex: 1, backgroundColor: colors.soft, borderRadius: 12, padding: 12, gap: 2 }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
        <Icon name={icon} size={16} color={color} />
        <Muted style={{ fontSize: 13 }}>{label}</Muted>
      </View>
      <Text style={{ fontSize: 17, fontWeight: "700", color }} numberOfLines={1} adjustsFontSizeToFit>
        {value}
      </Text>
    </View>
  );
}

function ByCategory() {
  const { money, t, categoryById } = useFinance();
  const txs = useMonthTxs();
  const slices = useMemo<Slice[]>(() => {
    const rows = expenseByCategory(txs, (id) => rootCategoryId(id, categoryById));
    const top = rows.slice(0, 6).map((r, i) => {
      const c = categoryById.get(r.categoryId);
      return { key: r.categoryId || "none", label: c?.name ?? t("common.noCategory"), value: r.amount, color: sliceColor(i, c?.color) };
    });
    const rest = rows.slice(6).reduce((s, r) => s + r.amount, 0);
    return rest ? [...top, { key: "others", label: t("dashboard.others"), value: rest, color: colors.faint }] : top;
  }, [txs, categoryById, t]);
  return (
    <WidgetCard title={t("dashboard.byCategory")}>
      {slices.length ? <Donut slices={slices} money={money} centerLabel={t("dashboard.expenses")} /> : <Muted>{t("dashboard.noExpenses")}</Muted>}
    </WidgetCard>
  );
}

function Trend() {
  const { transactions, t, locale } = useFinance();
  const data = useMemo(() => monthlyTotals(transactions, 6), [transactions]);
  return (
    <WidgetCard title={t("dashboard.trend")}>
      <BarChart
        locale={locale}
        labels={data.map((d) => monthShort(locale, d.month))}
        series={[
          { name: t("dashboard.income"), color: colors.income, values: data.map((d) => d.income) },
          { name: t("dashboard.expenses"), color: colors.expense, values: data.map((d) => d.expense) },
        ]}
      />
    </WidgetCard>
  );
}

function Recent() {
  const { transactions, t } = useFinance();
  const items = transactions.slice(0, 5);
  return (
    <WidgetCard title={t("dashboard.recent")} action={{ label: t("dashboard.seeAll"), onPress: () => router.navigate("/movements") }} padded={false}>
      {items.length ? items.map((tx, i) => <TxRow key={tx.id} tx={tx} last={i === items.length - 1} />) : <Empty title={t("dashboard.emptyTitle")} desc={t("dashboard.emptyDesc")} />}
    </WidgetCard>
  );
}

function Balances() {
  const { accounts, transactions, money, t } = useFinance();
  const active = accounts.filter((a) => !a.archived);
  const bal = useMemo(() => accountBalances(active, transactions), [active, transactions]);
  const total = active.reduce((s, a) => s + (bal[a.id] ?? 0), 0);
  return (
    <WidgetCard title={t("widgets.balances")} action={{ label: t("dashboard.seeAll"), onPress: () => router.navigate("/accounts") }}>
      {active.map((a) => (
        <KV key={a.id} k={a.name} v={money(bal[a.id] ?? 0)} color={(bal[a.id] ?? 0) < 0 ? colors.expense : undefined} />
      ))}
      <View style={{ height: 1, backgroundColor: colors.border, marginVertical: 4 }} />
      <KV k={t("accounts.total")} v={money(total)} />
    </WidgetCard>
  );
}

function Budgets() {
  const { budgets, transactions, categories, categoryById, money, t } = useFinance();
  return (
    <WidgetCard title={t("nav.budgets")} action={{ label: t("dashboard.seeAll"), onPress: () => router.navigate("/more/budgets") }}>
      {budgets.length === 0 ? (
        <Muted>{t("budgets.emptyDesc")}</Muted>
      ) : (
        budgets.map((b) => {
          const p = budgetProgress(b, transactions, Date.now(), categoryWithChildren(b.categoryId, categories));
          const color = p.status === "over" ? colors.expense : p.status === "warning" ? colors.warning : colors.primary;
          return (
            <View key={b.id} style={{ gap: 4 }}>
              <KV k={categoryById.get(b.categoryId)?.name ?? "—"} v={t("budgets.spentOf", { spent: money(p.spent), limit: money(p.limit) })} />
              <Progress ratio={p.ratio} color={color} />
            </View>
          );
        })
      )}
    </WidgetCard>
  );
}

function Upcoming() {
  const { recurring, categoryById, money, t, locale } = useFinance();
  const items = recurring.filter((r) => r.active).slice(0, 5);
  const fmt = new Intl.DateTimeFormat(locale, { day: "numeric", month: "short" });
  return (
    <WidgetCard title={t("widgets.upcoming")} action={{ label: t("dashboard.seeAll"), onPress: () => router.navigate("/more/recurring") }}>
      {items.length === 0 ? (
        <Muted>{t("widgets.noUpcoming")}</Muted>
      ) : (
        items.map((r) => (
          <KV
            key={r.id}
            k={`${fmt.format(r.nextRun)} · ${r.note || (r.type === "transfer" ? t("type.transfer") : (categoryById.get(r.categoryId ?? "")?.name ?? t(`type.${r.type}`)))}`}
            v={`${r.type === "expense" ? "-" : r.type === "income" ? "+" : ""}${money(r.amount)}`}
            color={r.type === "expense" ? colors.expense : r.type === "income" ? colors.income : undefined}
          />
        ))
      )}
    </WidgetCard>
  );
}

function TopExpenses() {
  const { t } = useFinance();
  const txs = useMonthTxs();
  const top = useMemo(() => txs.filter((x) => x.type === "expense").sort((a, b) => b.amount - a.amount).slice(0, 5), [txs]);
  return (
    <WidgetCard title={t("widgets.topExpenses")} padded={false}>
      {top.length ? top.map((tx, i) => <TxRow key={tx.id} tx={tx} last={i === top.length - 1} />) : <Empty title={t("dashboard.noExpenses")} />}
    </WidgetCard>
  );
}

function DailySpending() {
  const { transactions, t, locale } = useFinance();
  const month = startOfMonth(Date.now());
  const current = cumulativeDaily(transactions, month).slice(0, new Date().getDate());
  const previous = cumulativeDaily(transactions, addMonths(month, -1));
  return (
    <WidgetCard title={t("widgets.dailySpending")}>
      <LineChart
        locale={locale}
        labels={previous.map((_, i) => String(i + 1))}
        series={[
          { name: monthShort(locale, month), color: colors.expense, values: current },
          { name: t("common.previousMonth"), color: colors.faint, values: previous, dashed: true },
        ]}
      />
    </WidgetCard>
  );
}

function UpcomingSavings() {
  const { savings, categoryById, money, t, locale } = useFinance();
  const items = useMemo(() => upcomingSavings(savings, Date.now(), 2).slice(0, 6), [savings]);
  const fmt = new Intl.DateTimeFormat(locale, { day: "numeric", month: "short" });
  return (
    <WidgetCard title={t("widgets.upcomingSavings")} action={{ label: t("dashboard.seeAll"), onPress: () => router.navigate("/savings") }}>
      {items.length === 0 ? (
        <Muted>{t("widgets.noUpcomingSavings")}</Muted>
      ) : (
        items.map((u, i) => (
          <KV
            key={`${u.rule.id}-${i}`}
            k={`${u.date !== undefined ? fmt.format(u.date) : t("widgets.onNextDeposit", { category: categoryById.get(u.rule.categoryId)?.name ?? "—" })} · ${u.rule.name}`}
            v={money(u.amount)}
            color={colors.income}
          />
        ))
      )}
    </WidgetCard>
  );
}

function NetWorth() {
  const { accounts, transactions, money, t, locale } = useFinance();
  const series = useMemo(() => netWorthSeries(accounts, transactions, 12), [accounts, transactions]);
  const last = series[series.length - 1];
  return (
    <WidgetCard title={t("dashboard.netWorth")}>
      <Big>{money(last?.total ?? 0)}</Big>
      <LineChart area locale={locale} labels={series.map((p) => monthShort(locale, p.month))} series={[{ name: t("dashboard.netWorth"), color: colors.primary, values: series.map((p) => p.total) }]} />
    </WidgetCard>
  );
}

function Projection() {
  const { accounts, transactions, recurring, money, t } = useFinance();
  const p = useMemo(() => monthEndProjection(accounts, transactions, recurring), [accounts, transactions, recurring]);
  return (
    <WidgetCard title={t("reports.projection")}>
      <Muted>{t("reports.projectedClose")}</Muted>
      <Big color={p.projectedBalance < 0 ? colors.expense : colors.text}>{money(p.projectedBalance)}</Big>
      <Muted>{t("reports.projectedExpense", { amount: money(p.projectedExpense), soFar: money(p.expenseSoFar) })}</Muted>
    </WidgetCard>
  );
}

function Custom({ w }: { w: DashboardWidget }) {
  const { transactions, categories, categoryById, accountById, money, t, locale } = useFinance();
  const cfg = w.custom!;
  const points = useMemo(
    () => computeCustomChart(cfg, transactions, { categories, categoryById, accountById, uncategorized: t("common.noCategory") }),
    [cfg, transactions, categories, categoryById, accountById, t],
  );
  const temporal = cfg.groupBy === "month" || cfg.groupBy === "day" || cfg.groupBy === "weekday";
  const weekdays = Array.from({ length: 7 }, (_, i) => new Intl.DateTimeFormat(locale, { weekday: "short" }).format(new Date(2024, 0, 1 + i)));
  const label = (p: (typeof points)[number]) =>
    cfg.groupBy === "month" ? monthShort(locale, p.time!) : cfg.groupBy === "day" ? String(new Date(p.time!).getDate()) : cfg.groupBy === "weekday" ? weekdays[p.time!] : (p.label ?? "—");
  const color = cfg.metric === "income" ? colors.income : cfg.metric === "expense" ? colors.expense : colors.primary;
  const empty = !points.some((p) => p.value !== 0);
  let body: ReactNode;
  if (empty) body = <Muted>{t("charts.noData")}</Muted>;
  else if (temporal) {
    const series = [{ name: cfg.title, color, values: points.map((p) => p.value) }];
    body = cfg.chart === "line" || cfg.chart === "area" ? <LineChart locale={locale} area={cfg.chart === "area"} labels={points.map(label)} series={series} /> : <BarChart locale={locale} labels={points.map(label)} series={series} />;
  } else if (cfg.chart === "pie" || cfg.chart === "treemap") {
    body = <Donut money={money} slices={points.map((p, i) => ({ key: p.key, label: label(p), value: p.value, color: sliceColor(i, p.color) }))} />;
  } else {
    body = <HBars money={money} items={points.map((p, i) => ({ key: p.key, label: label(p), value: p.value, color: p.value < 0 ? colors.expense : sliceColor(i, p.color) }))} />;
  }
  return <WidgetCard title={cfg.title || t("charts.autoTitle", { metric: t(`charts.metric.${cfg.metric}`), group: t(`charts.groupBy.${cfg.groupBy}`) })}>{body}</WidgetCard>;
}

/** Un widget del panel del usuario (mismo orden y tipos que la web). */
export function Widget({ w }: { w: DashboardWidget }) {
  switch (w.type) {
    case "summary":
      return <Summary />;
    case "byCategory":
      return <ByCategory />;
    case "trend":
      return <Trend />;
    case "recent":
      return <Recent />;
    case "balances":
      return <Balances />;
    case "budgets":
      return <Budgets />;
    case "upcoming":
      return <Upcoming />;
    case "topExpenses":
      return <TopExpenses />;
    case "dailySpending":
      return <DailySpending />;
    case "upcomingSavings":
      return <UpcomingSavings />;
    case "netWorth":
      return <NetWorth />;
    case "projection":
      return <Projection />;
    case "custom":
      return w.custom ? <Custom w={w} /> : null;
  }
}

/** Invitaciones a cuentas compartidas. */
export function Invites() {
  const { invites, me, t } = useFinance();
  if (!invites.length) return null;
  return (
    <>
      {invites.map((inv) => (
        <Card key={inv.id} style={{ borderWidth: 1, borderColor: lines.primary }}>
          <Text style={{ color: colors.text, fontSize: 15 }}>{t("shared.invited", { owner: inv.ownerName, name: inv.name })}</Text>
          <View style={{ flexDirection: "row", gap: 8 }}>
            <Button small label={t("shared.accept")} onPress={() => acceptInvite(db, inv.id, me).catch((e) => showSaveError(e, t))} />
            <Button small kind="secondary" label={t("shared.decline")} onPress={() => declineInvite(db, inv.id, me.email).catch((e) => showSaveError(e, t))} />
          </View>
        </Card>
      ))}
    </>
  );
}

/** Ahorros por confirmar: guardar, posponer u omitir (como SavingsAlerts de la web). */
export function PendingSavings() {
  const { savings, accountById, uid, currency, money, t, locale } = useFinance();
  const [busy, setBusy] = useState<string | null>(null);
  const [expanded, setExpanded] = useState(false);
  const entries = savings.flatMap((rule) => visiblePending(rule).map((item) => ({ rule, item })));
  if (!entries.length) return null;
  const total = entries.reduce((s, e) => s + e.item.amount, 0);
  const fmt = new Intl.DateTimeFormat(locale, { day: "numeric", month: "short" });
  const shown = expanded ? entries : entries.slice(0, 3);
  const run = async (id: string, fn: () => Promise<unknown>) => {
    setBusy(id);
    try {
      await fn();
    } catch (e) {
      showSaveError(e, t);
    } finally {
      setBusy(null);
    }
  };
  const acceptAll = () =>
    run("all", async () => {
      for (const e of entries) await acceptPendingSaving(db, uid, e.rule.id, e.item.id, currency, t("savings.autoNote", { name: e.rule.name }));
      Alert.alert(t("alerts.acceptedAll", { amount: money(total) }));
    });
  const snooze = (ruleId: string, itemId: string) =>
    actionSheet(t("alerts.snoozeTitle"), [
      [1, "alerts.snooze1"],
      [3, "alerts.snooze3"],
      [7, "alerts.snooze7"],
    ].map(([days, key]) => ({
      label: t(key as "alerts.snooze1"),
      onPress: () => void run(itemId, () => snoozePendingSaving(db, uid, ruleId, itemId, Date.now() + (days as number) * 86_400_000)),
    })), t("common.cancel"));
  return (
    <WidgetCard title={t("alerts.heading", { count: entries.length })} padded={false}>
      <View style={{ paddingHorizontal: 16, flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingBottom: 8 }}>
        <Muted>{t("alerts.subheading", { amount: money(total) })}</Muted>
        {entries.length > 1 && <Button small label={t("alerts.acceptAll")} onPress={acceptAll} disabled={busy !== null} />}
      </View>
      <ListCard>
        {shown.map(({ rule, item }, i) => (
          <Row
            key={item.id}
            last={i === shown.length - 1}
            dim={busy === item.id}
            left={<CatIcon icon="savings" color={colors.primary} />}
            title={`${money(item.amount)} · ${rule.name}`}
            subtitle={`${accountById.get(item.fromAccountId)?.name ?? "—"} → ${accountById.get(rule.accountId)?.name ?? "—"} · ${
              item.date < Date.now() - 86_400_000 ? t("alerts.late", { date: fmt.format(item.date) }) : fmt.format(item.date)
            }`}
            right={
              <View style={{ flexDirection: "row", gap: 6 }}>
                <Pressable
                  accessibilityLabel={t("alerts.accept")}
                  onPress={() => run(item.id, () => acceptPendingSaving(db, uid, rule.id, item.id, currency, t("savings.autoNote", { name: rule.name })))}
                  style={{ backgroundColor: colors.primary, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 8 }}
                >
                  <Text style={{ color: colors.onPrimary, fontWeight: "600" }}>{t("alerts.accept")}</Text>
                </Pressable>
                <Pressable
                  accessibilityLabel={t("alerts.more")}
                  hitSlop={6}
                  onPress={() =>
                    actionSheet(rule.name, [
                      { label: t("alerts.snooze"), onPress: () => snooze(rule.id, item.id) },
                      { label: t("alerts.skipThis"), destructive: true, onPress: () => void run(item.id, () => skipPendingSaving(db, uid, rule.id, item.id)) },
                    ], t("common.cancel"))
                  }
                  style={{ justifyContent: "center" }}
                >
                  <Icon name="more-horiz" color={colors.muted} />
                </Pressable>
              </View>
            }
          />
        ))}
      </ListCard>
      {entries.length > 3 && (
        <Pressable onPress={() => setExpanded((x) => !x)} style={{ padding: 12, alignItems: "center" }}>
          <Text style={{ color: colors.primary, fontWeight: "600" }}>{expanded ? t("alerts.showLess") : t("alerts.showAll", { count: entries.length })}</Text>
        </Pressable>
      )}
    </WidgetCard>
  );
}

/** Avisos: recurrentes próximos, presupuestos al límite y tarjetas por pagar. */
export function Notices() {
  const { recurring, budgets, accounts, transactions, categories, categoryById, money, t, locale } = useFinance();
  const alerts = useMemo(() => {
    const balances = accountBalances(accounts, transactions);
    return computeAlerts({ savings: [], recurring, budgets, accounts, balances, transactions, categories }).filter((a) => a.kind !== "savingsPending" && a.kind !== "invite");
  }, [recurring, budgets, accounts, transactions, categories]);
  if (!alerts.length) return null;
  const fmt = new Intl.DateTimeFormat(locale, { day: "numeric", month: "short" });
  return (
    <WidgetCard title={t("notify.title")} padded={false}>
      {alerts.map((a, i) => {
        let title = "";
        let body = "";
        let icon = "notifications";
        let color: ColorValue = colors.warning;
        if (a.kind === "recurringSoon") {
          const name = a.rule.note || categoryById.get(a.rule.categoryId ?? "")?.name || t(`type.${a.rule.type}`);
          title = t("notify.recurringTitle", { name });
          body = t("notify.recurringBody", { amount: money(a.rule.amount), date: fmt.format(a.date) });
          icon = "event_repeat";
          color = colors.transfer;
        } else if (a.kind === "budget") {
          const name = categoryById.get(a.budget.categoryId)?.name ?? "—";
          title = a.ratio > 1 ? t("notify.budgetOverTitle", { name }) : t("notify.budgetTitle", { name, pct: Math.round(a.ratio * 100) });
          body = t("notify.budgetBody", { spent: money(a.spent), limit: money(a.limit) });
          icon = "pie_chart";
          color = a.ratio > 1 ? colors.expense : colors.warning;
        } else if (a.kind === "cardDue") {
          title = t("notify.cardTitle", { name: a.account.name });
          body = t("notify.cardBody", { amount: money(a.owed), date: fmt.format(a.date) });
          icon = "credit_card";
          color = colors.expense;
        }
        return <Row key={a.id} last={i === alerts.length - 1} left={<CatIcon icon={icon} color={color} />} title={title} subtitle={body} />;
      })}
    </WidgetCard>
  );
}

