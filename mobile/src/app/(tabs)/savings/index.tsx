import { router, Stack } from "expo-router";
import { useMemo } from "react";
import { Text, View } from "react-native";
import type { SavingsRule } from "@core/types/finance";
import { addMonths, startOfMonth } from "@core/utils/dates";
import { compoundGrowth, emergencyFund } from "@core/utils/cushion";
import { accountBalances } from "@core/utils/money";
import { isScheduled, nextSavingsAmount, upcomingSavings } from "@core/utils/savings";
import { LineChart } from "../../../charts";
import { useFinance } from "../../../finance";
import { setPref, useEmergencyMonths } from "../../../prefs";
import { isEnded, useSavingsText } from "../../../savingsUi";
import { colors } from "../../../theme";
import { Big, Button, Card, CatIcon, Chips, Empty, HeaderButton, Icon, ListCard, Muted, Progress, Row, Screen, SectionHeader, Stat } from "../../../ui";
import { PendingSavings } from "../../../widgets";

const MONTHS = 6;

export default function Savings() {
  const { savings, categoryTree, accounts, accountById, categoryById, money, t, locale } = useFinance();
  const text = useSavingsText();
  const total = savings.reduce((s, r) => s + r.totalSaved, 0);
  const canCreate = categoryTree.some((n) => n.category.kind === "income") && accounts.filter((a) => !a.archived).length > 1;
  const short = new Intl.DateTimeFormat(locale, { day: "numeric", month: "short" });
  const monthFmt = new Intl.DateTimeFormat(locale, { month: "short" });

  // Activos primero; los pausados y terminados abajo para no mezclar lo que sí está apartando.
  const running = savings.filter((r) => r.active && !isEnded(r));
  const stopped = savings.filter((r) => !r.active || isEnded(r));
  const groups = [
    { title: t("savings.groupActive"), list: running },
    { title: t("savings.groupStopped"), list: stopped },
  ].filter((g) => g.list.length);

  // Lo ahorrado hoy más lo que el calendario apartará al cierre de cada uno de los próximos meses.
  const growth = useMemo(() => {
    const now = Date.now();
    const first = startOfMonth(now);
    const dated = upcomingSavings(savings, now, 400).filter((u) => u.date !== undefined);
    const ends = Array.from({ length: MONTHS + 1 }, (_, i) => addMonths(first, i + 1));
    const values = ends.map((end) => total + dated.filter((u) => u.date! < end).reduce((s, u) => s + u.amount, 0));
    return { labels: ends.map((e) => monthFmt.format(addMonths(e, -1))), values, next: dated[0] };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [savings, total, locale]);
  const onlyScheduled = running.some((r) => !isScheduled(r));
  // Con rendimientos: la tasa promedio de las cuentas donde se aparta (si alguna tiene tasa).
  const rates = [...new Set(running.map((r) => r.accountId))].map((id) => accountById.get(id)?.interestRate ?? 0).filter((x) => x > 0);
  const rate = rates.length ? rates.reduce((s, x) => s + x, 0) / rates.length : 0;
  const withYield = rate ? compoundGrowth(total, growth.values.map((v, i) => v - (i ? growth.values[i - 1] : total)), rate) : null;

  const row = (r: SavingsRule, i: number, list: SavingsRule[]) => {
    const ended = isEnded(r);
    const cat = categoryById.get(r.categoryId);
    const sched = isScheduled(r);
    const round = r.trigger === "roundup";
    // Estado con texto e icono (no solo atenuado): pausado, terminado o cuándo toca el siguiente.
    const state = ended ? { icon: "flag" as const, label: t("savings.ended"), color: colors.muted } : !r.active ? { icon: "pause" as const, label: t("savings.paused"), color: colors.warning } : null;
    return (
      <Row
        key={r.id}
        last={i === list.length - 1}
        onPress={() => router.push({ pathname: "/savings/[id]", params: { id: r.id } })}
        left={<CatIcon icon={sched ? "event_repeat" : round ? "savings" : cat?.icon} color={state ? colors.faint : sched || round ? colors.primary : cat?.color} />}
        title={r.name}
        subtitle={
          <View style={{ gap: 2 }}>
            <Text style={{ fontSize: 13, color: colors.muted }} numberOfLines={1}>
              {text.how(r)} → {accountById.get(r.accountId)?.name ?? "—"}
            </Text>
            {state && (
              <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
                <Icon name={state.icon} size={14} color={state.color} />
                <Text style={{ fontSize: 13, fontWeight: "600", color: state.color }}>{state.label}</Text>
              </View>
            )}
          </View>
        }
        right={
          <View style={{ alignItems: "flex-end", gap: 2 }}>
            <Text style={{ fontSize: 16, fontWeight: "700", color: colors.income, fontVariant: ["tabular-nums"] }}>{money(r.totalSaved)}</Text>
            {!state && (
              <Text style={{ fontSize: 12, color: colors.muted, fontVariant: ["tabular-nums"] }}>
                +{money(nextSavingsAmount(r))}
                {sched && r.nextRun !== undefined ? ` · ${short.format(r.nextRun)}` : ""}
              </Text>
            )}
          </View>
        }
      />
    );
  };

  return (
    <>
      <Stack.Screen
        options={{
          title: t("nav.savings"),
          headerRight: () => (canCreate ? <HeaderButton icon="add" label={t("savings.new")} onPress={() => router.push("/savings-form")} /> : null),
        }}
      />
      <Screen>
        {savings.length > 0 && (
          <Card>
            <Muted>{t("savings.totalAll")}</Muted>
            <Big color={colors.income}>{money(total)}</Big>
            <View style={{ flexDirection: "row", gap: 12, marginTop: 4 }}>
              <Stat
                icon="event"
                label={growth.next ? t("savings.nextShort", { date: short.format(growth.next.date!) }) : t("savings.next")}
                value={growth.next ? money(growth.next.amount) : "—"}
                color={colors.text}
              />
              <Stat icon="trending-up" label={t("savings.in6")} value={money(growth.values[MONTHS])} color={colors.primary} />
            </View>
            {growth.values[growth.values.length - 1] > total && (
              <View style={{ gap: 6, marginTop: 8 }}>
                <Text style={{ fontSize: 15, fontWeight: "600", color: colors.text }}>{t("savings.growth")}</Text>
                <LineChart
                  labels={growth.labels}
                  series={[
                    { name: t("savings.total"), color: colors.primary, values: growth.values },
                    ...(withYield ? [{ name: t("savings.withYield", { rate: Math.round(rate * 10) / 10 }), color: colors.income, values: withYield, dashed: true }] : []),
                  ]}
                  area
                  height={150}
                  locale={locale}
                />
                {onlyScheduled && <Muted style={{ fontSize: 12 }}>{t("savings.onlyScheduled")}</Muted>}
              </View>
            )}
          </Card>
        )}
        <EmergencyCard />
        <PendingSavings />
        {savings.length === 0 ? (
          <Card>
            <Empty
              icon="savings"
              title={t("savings.emptyTitle")}
              desc={t("savings.emptyDesc")}
              action={
                canCreate ? (
                  <Button label={t("savings.new")} icon="add" onPress={() => router.push("/savings-form")} />
                ) : (
                  <View style={{ alignItems: "center", gap: 8 }}>
                    <Text style={{ color: colors.warning, fontWeight: "600", textAlign: "center" }}>
                      {categoryTree.some((n) => n.category.kind === "income") ? t("savings.needTwoAccounts") : t("savings.noIncomeCategories")}
                    </Text>
                    <Button kind="secondary" label={t("savings.goAccounts")} onPress={() => router.push("/account-form")} />
                  </View>
                )
              }
            />
          </Card>
        ) : (
          groups.map((g) => (
            <View key={g.title} style={{ gap: 8 }}>
              <SectionHeader title={g.title} />
              <ListCard>{g.list.map(row)}</ListCard>
            </View>
          ))
        )}
      </Screen>
    </>
  );
}

/** Fondo de emergencia: cuántos meses de gastos cubre lo que tienes disponible, contra una meta de 3 o 6. */
function EmergencyCard() {
  const { accounts, transactions, money, t } = useFinance();
  const target = useEmergencyMonths();
  const f = useMemo(() => emergencyFund(accounts, accountBalances(accounts, transactions), transactions), [accounts, transactions]);
  if (f.months === null) return null;
  const goal = f.monthly * target;
  const missing = Math.max(0, goal - f.liquid);
  const color = f.months >= target ? colors.income : f.months >= 1 ? colors.warning : colors.expense;
  return (
    <Card>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
        <Icon name="health-and-safety" size={22} color={color} />
        <Text style={{ flex: 1, fontSize: 17, fontWeight: "600", color: colors.text }}>{t("emergency.title")}</Text>
      </View>
      <Text style={{ fontSize: 15, color: colors.text }}>
        {t("emergency.covers", { months: (Math.floor(f.months * 10) / 10).toString() })}
      </Text>
      <Progress ratio={f.liquid / goal} color={color} />
      <Muted style={{ fontSize: 13 }}>
        {missing > 0 ? t("emergency.missing", { amount: money(missing), months: target }) : t("emergency.done", { months: target })}
      </Muted>
      <Muted style={{ fontSize: 12 }}>{t("emergency.basis", { liquid: money(f.liquid), monthly: money(f.monthly) })}</Muted>
      <Chips items={[{ value: "3", label: t("emergency.goal", { months: 3 }) }, { value: "6", label: t("emergency.goal", { months: 6 }) }]} value={String(target)} onChange={(v) => void setPref("emergency", Number(v))} />
    </Card>
  );
}
