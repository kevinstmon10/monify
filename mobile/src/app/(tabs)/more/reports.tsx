import { router, Stack, useLocalSearchParams } from "expo-router";
import { useMemo, useState } from "react";
import { Alert, Pressable, Text, View } from "react-native";
import { addMonths, startOfMonth } from "@core/utils/dates";
import { budgetRule, type BudgetRuleMonth } from "@core/utils/budgetRule";
import { monthEndProjection, monthReport, netWorthSeries, tagSummaries } from "@core/utils/reports";
import { HBars, LineChart, sliceColor } from "../../../charts";
import { useFinance } from "../../../finance";
import { shareReportPdf } from "../../../pdf";
import { colors } from "../../../theme";
import { cap, Big, Card, HeaderButton, Icon, KV, ListCard, Muted, Progress, Row, Screen } from "../../../ui";
import { WidgetCard } from "../../../widgets";

const pct = (r: number | null) => (r === null ? "—" : `${Math.round(r * 100)}%`);

/** Reportes del mes: comparación con el anterior, en qué gastaste, cierre estimado, patrimonio y etiquetas. */
export default function Reports() {
  const { transactions, accounts, recurring, categoryById, money, t, locale } = useFinance();
  // ?month=… al tocar la notificación del resumen mensual.
  const param = Number(useLocalSearchParams<{ month?: string }>().month);
  const [month, setMonth] = useState(() => startOfMonth(param > 0 && param < Date.now() ? param : Date.now()));
  const isCurrent = month === startOfMonth(Date.now());
  const r = useMemo(() => monthReport(transactions, month, categoryById), [transactions, month, categoryById]);
  const proj = useMemo(() => monthEndProjection(accounts, transactions, recurring), [accounts, transactions, recurring]);
  const nw = useMemo(() => netWorthSeries(accounts, transactions, 12), [accounts, transactions]);
  const tags = useMemo(() => tagSummaries(transactions), [transactions]);
  const delta = (cur: number, prev: number) => (prev ? `${cur >= prev ? "+" : ""}${Math.round(((cur - prev) / prev) * 100)}% ${t("reports.vsPrev")}` : t("reports.new"));
  const monthShort = (ms: number) => new Intl.DateTimeFormat(locale, { month: "short" }).format(ms).replace(".", "");
  const biggest = r.biggestExpense;

  function exportPdf() {
    const year = new Date(month).getFullYear();
    const run = (period: Parameters<typeof shareReportPdf>[0]["period"]) =>
      // expo-print es nativo: falla si la app instalada es anterior a esta versión.
      shareReportPdf({ period, transactions, categoryById, money, t, locale }).catch((e) => {
        console.warn("PDF", e);
        Alert.alert(t("pdf.error"));
      });
    Alert.alert(t("pdf.export"), undefined, [
      { text: cap(new Intl.DateTimeFormat(locale, { month: "long", year: "numeric" }).format(month)), onPress: () => void run({ kind: "month", month }) },
      { text: t("pdf.wholeYear", { year }), onPress: () => void run({ kind: "year", year }) },
      { text: t("common.cancel"), style: "cancel" },
    ]);
  }
  const rule = useMemo(() => budgetRule(transactions, month, categoryById), [transactions, month, categoryById]);

  return (
    <>
      <Stack.Screen options={{ title: t("nav.reports"), headerRight: () => <HeaderButton icon="picture-as-pdf" label={t("pdf.export")} onPress={exportPdf} /> }} />
      <Screen>
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
          <Pressable accessibilityLabel={t("common.previousMonth")} onPress={() => setMonth((m) => addMonths(m, -1))} hitSlop={10}>
            <Icon name="chevron-left" size={28} color={colors.primary} />
          </Pressable>
          <Text style={{ fontSize: 17, fontWeight: "600", color: colors.text }}>
            {cap(new Intl.DateTimeFormat(locale, { month: "long", year: "numeric" }).format(month))}
          </Text>
          <Pressable accessibilityLabel={t("common.nextMonth")} onPress={() => setMonth((m) => addMonths(m, 1))} hitSlop={10} disabled={isCurrent} style={{ opacity: isCurrent ? 0.3 : 1 }}>
            <Icon name="chevron-right" size={28} color={colors.primary} />
          </Pressable>
        </View>

        <View style={{ flexDirection: "row", gap: 12 }}>
          <Card style={{ flex: 1 }}>
            <Muted style={{ fontSize: 13 }}>{t("dashboard.income")}</Muted>
            <Text style={{ fontSize: 18, fontWeight: "700", color: colors.income }} adjustsFontSizeToFit numberOfLines={1}>
              {money(r.income)}
            </Text>
            <Muted style={{ fontSize: 12 }}>{delta(r.income, r.previous.income)}</Muted>
          </Card>
          <Card style={{ flex: 1 }}>
            <Muted style={{ fontSize: 13 }}>{t("dashboard.expenses")}</Muted>
            <Text style={{ fontSize: 18, fontWeight: "700", color: colors.expense }} adjustsFontSizeToFit numberOfLines={1}>
              {money(r.expense)}
            </Text>
            <Muted style={{ fontSize: 12 }}>{delta(r.expense, r.previous.expense)}</Muted>
          </Card>
        </View>
        <Card>
          <Muted>{t("reports.saved")}</Muted>
          <Big color={r.net < 0 ? colors.expense : colors.income}>{money(r.net)}</Big>
          <KV k={t("reports.savingsRate")} v={pct(r.savingsRate)} />
          <Muted style={{ fontSize: 12 }}>{t("reports.savingsRateHint", { prev: pct(r.previousSavingsRate) })}</Muted>
        </Card>

        {rule.ratio && <RuleCard rule={rule} ratio={rule.ratio} />}

        <WidgetCard title={t("reports.whatChanged")}>
          <Muted style={{ fontSize: 13 }}>{t("reports.whatChangedDesc")}</Muted>
          {r.expenseChanges.length === 0 ? (
            <Muted>{t("reports.noExpenses")}</Muted>
          ) : (
            <HBars
              money={money}
              items={r.expenseChanges
                .filter((c) => c.current > 0 || c.previous > 0)
                .slice(0, 10)
                .map((c, i) => {
                  const cat = categoryById.get(c.categoryId);
                  return {
                    key: c.categoryId || "none",
                    label: cat?.name ?? t("common.noCategory"),
                    value: c.current,
                    compare: c.previous,
                    color: sliceColor(i, cat?.color),
                    note: t("reports.prevMonth", { amount: money(c.previous) }),
                  };
                })}
            />
          )}
          {biggest && (
            <Muted style={{ fontSize: 13 }}>
              {t("reports.biggest", { amount: money(biggest.amount), what: biggest.note || categoryById.get(biggest.categoryId ?? "")?.name || t("common.noCategory") })}
            </Muted>
          )}
        </WidgetCard>

        {isCurrent && (
          <WidgetCard title={t("reports.projection")}>
            <Muted>{t("reports.projectedClose")}</Muted>
            <Big color={proj.projectedBalance < 0 ? colors.expense : colors.text}>{money(proj.projectedBalance)}</Big>
            <KV k={t("reports.balanceNow")} v={money(proj.balanceNow)} />
            <KV k={t("reports.recurringIncome")} v={`+${money(proj.recurringIncome)}`} color={colors.income} />
            <KV k={t("reports.recurringExpense")} v={`-${money(proj.recurringExpense)}`} color={colors.expense} />
            <KV k={t("reports.variableExpense", { days: proj.daysLeft })} v={`-${money(proj.variableExpense)}`} color={colors.expense} />
            <Muted style={{ fontSize: 13 }}>{t("reports.projectedExpense", { amount: money(proj.projectedExpense), soFar: money(proj.expenseSoFar) })}</Muted>
          </WidgetCard>
        )}

        <WidgetCard title={t("reports.netWorth")}>
          <Muted style={{ fontSize: 13 }}>{t("reports.netWorthDesc")}</Muted>
          <LineChart
            locale={locale}
            area
            labels={nw.map((p) => monthShort(p.month))}
            series={[
              { name: t("reports.netWorth"), color: colors.primary, values: nw.map((p) => p.total) },
              { name: t("reports.assets"), color: colors.income, values: nw.map((p) => p.assets), dashed: true },
              { name: t("reports.debts"), color: colors.expense, values: nw.map((p) => p.debts), dashed: true },
            ]}
          />
        </WidgetCard>

        <WidgetCard title={t("tags.title")} padded={false}>
          {tags.length === 0 ? (
            <View style={{ padding: 16 }}>
              <Muted>{t("tags.none")}</Muted>
            </View>
          ) : (
            <ListCard>
              {tags.map((g, i) => (
                <Row
                  key={g.tag}
                  last={i === tags.length - 1}
                  onPress={() => router.navigate({ pathname: "/movements", params: { tag: g.tag } })}
                  title={`#${g.tag}`}
                  subtitle={t("tags.count", { n: g.count })}
                  right={<Text style={{ fontWeight: "600", color: colors.expense }}>{money(g.expense)}</Text>}
                />
              ))}
            </ListCard>
          )}
        </WidgetCard>
      </Screen>
    </>
  );
}

/** Regla 50/30/20: cuánto del ingreso fue a necesidades, a gustos y cuánto quedó, con una sugerencia. */
function RuleCard({ rule, ratio }: { rule: BudgetRuleMonth; ratio: NonNullable<BudgetRuleMonth["ratio"]> }) {
  const { money, t } = useFinance();
  const rows = [
    { key: "needs" as const, label: t("rule503020.needs"), value: rule.needs, r: ratio.needs, goal: 0.5, over: ratio.needs > 0.5, color: colors.transfer },
    { key: "wants" as const, label: t("rule503020.wants"), value: rule.wants, r: ratio.wants, goal: 0.3, over: ratio.wants > 0.3, color: colors.warning },
    { key: "saved" as const, label: t("rule503020.saved"), value: rule.saved, r: ratio.saved, goal: 0.2, over: ratio.saved < 0.2, color: colors.income },
  ];
  // Sugerencia: el desvío más grande, en dinero, contra su meta.
  const gap = (x: (typeof rows)[number]) => Math.abs(x.r - x.goal) * rule.income;
  const worst = rows.filter((x) => x.over).sort((a, b) => gap(b) - gap(a))[0];
  return (
    <WidgetCard title={t("rule503020.title")}>
      <Muted style={{ fontSize: 13 }}>{t("rule503020.desc", { income: money(rule.income) })}</Muted>
      {rows.map((x) => (
        <View key={x.key} style={{ gap: 6 }} accessible accessibilityLabel={`${x.label}: ${Math.round(x.r * 100)}%, ${t("rule503020.goal", { pct: x.goal * 100 })}`}>
          <View style={{ flexDirection: "row", justifyContent: "space-between", gap: 8 }}>
            <Text style={{ fontSize: 15, color: colors.text }}>
              {x.label} <Text style={{ color: colors.muted }}>· {t("rule503020.goal", { pct: x.goal * 100 })}</Text>
            </Text>
            <Text style={{ fontSize: 15, fontWeight: "600", color: x.over ? colors.expense : colors.text, fontVariant: ["tabular-nums"] }}>
              {Math.round(x.r * 100)}% · {money(x.value)}
            </Text>
          </View>
          <Progress ratio={x.r} color={x.over ? colors.expense : x.color} />
        </View>
      ))}
      <Muted style={{ fontSize: 13 }}>
        {worst ? t(`rule503020.tip.${worst.key}`, { amount: money(Math.round(gap(worst))) }) : t("rule503020.tip.ok")}
      </Muted>
    </WidgetCard>
  );
}
