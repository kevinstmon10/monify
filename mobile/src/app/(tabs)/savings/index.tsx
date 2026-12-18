import { router, Stack } from "expo-router";
import { useMemo, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { Text } from "../../../hiddenText";
import type { SavingsRule } from "@core/types/finance";
import { addMonths, startOfMonth } from "@core/utils/dates";
import { emergencyFund } from "@core/utils/cushion";
import { accountBalances } from "@core/utils/money";
import { isScheduled, nextSavingsAmount, upcomingSavings } from "@core/utils/savings";
import { Ring } from "../../../charts";
import { Appear, CountUp } from "../../../motion";
import { ListSkeleton } from "../../../skeleton";
import { useFinance } from "../../../finance";
import { setPref, useEmergencyMonths } from "../../../prefs";
import { isEnded, useSavingsText } from "../../../savingsUi";
import { colors } from "../../../theme";
import { Button, Card, Chips, Empty, Icon, Muted, Progress, Screen, SectionHeader, HeaderButton } from "../../../ui";
import { PendingSavings } from "../../../widgets";

const MONTHS = 6;

export default function Savings() {
  const { savings, categoryTree, accounts, money, t, locale, loading } = useFinance();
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
    // Lo que cada ahorro apartará en el horizonte: es la meta de su barra cuando no tiene una propia.
    const ahead = new Map<string, number>();
    for (const u of dated) if (u.date! < ends[MONTHS]) ahead.set(u.rule.id, (ahead.get(u.rule.id) ?? 0) + u.amount);
    return { labels: ends.map((e) => monthFmt.format(addMonths(e, -1))), values, next: dated[0], ahead };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [savings, total, locale]);
  const onlyScheduled = running.some((r) => !isScheduled(r));

  // Meta del anillo: lo que habrá en 6 meses con lo programado; cada ahorro sin meta propia usa la suya igual.
  const target = growth.values[MONTHS];
  const ringRatio = target > 0 ? total / target : 0;
  const { ahead } = growth;

  const row = (r: SavingsRule, i: number, list: SavingsRule[]) => {
    const ended = isEnded(r);
    const sched = isScheduled(r);
    // Estado con texto e icono (no solo atenuado): pausado o terminado.
    const state = ended ? { icon: "flag" as const, label: t("savings.ended"), color: colors.muted } : !r.active ? { icon: "pause" as const, label: t("savings.paused"), color: colors.warning } : null;
    const goal = r.goal ?? r.totalSaved + (ahead.get(r.id) ?? 0);
    const ratio = goal > 0 ? r.totalSaved / goal : 0;
    return (
      <Pressable
        key={r.id}
        accessibilityRole="button"
        onPress={() => router.push({ pathname: "/savings/[id]", params: { id: r.id } })}
        style={({ pressed }) => ({ paddingVertical: 12, gap: 6, borderBottomWidth: i === list.length - 1 ? 0 : StyleSheet.hairlineWidth, borderBottomColor: colors.border, opacity: pressed ? 0.6 : 1 })}
      >
        <View style={{ flexDirection: "row", alignItems: "baseline", gap: 8 }}>
          <Text style={{ flex: 1, fontSize: 16, fontWeight: "600", color: state ? colors.muted : colors.text }} numberOfLines={1}>
            {r.name}
          </Text>
          <Text style={{ fontSize: 14, color: colors.muted, fontVariant: ["tabular-nums"] }}>{t("savings.ofGoal", { saved: money(r.totalSaved), goal: money(goal) })}</Text>
        </View>
        <Progress ratio={ratio} color={state ? colors.faint : colors.income} height={6} />
        {state ? (
          <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
            <Icon name={state.icon} size={14} color={state.color} />
            <Text style={{ fontSize: 13, fontWeight: "600", color: state.color }}>{state.label}</Text>
          </View>
        ) : (
          <Text style={{ fontSize: 13, color: colors.muted }} numberOfLines={1}>
            {r.goal ? t("savings.goalLabel", { amount: money(r.goal) }) : text.how(r)}
            {sched && r.nextRun !== undefined ? ` · +${money(nextSavingsAmount(r))} ${short.format(r.nextRun)}` : ""}
          </Text>
        )}
      </Pressable>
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
      <Screen refreshable>
        {loading ? <ListSkeleton label={t("common.loading")} /> : <>
        {savings.length > 0 && (
          <Appear>
            {/* Lo ahorrado contra lo que habrá en 6 meses: el anillo y, además, el porcentaje en texto. */}
            <Card style={{ alignItems: "center", gap: 10, paddingVertical: 20 }}>
              <Ring ratio={ringRatio} color={colors.income} size={180} stroke={14}>
                <CountUp value={total} format={money} style={{ fontSize: 28, fontWeight: "800", letterSpacing: -0.5, color: colors.text, fontVariant: ["tabular-nums"], maxWidth: 140 }} numberOfLines={1} adjustsFontSizeToFit />
                <Text style={{ fontSize: 13, color: colors.muted, fontVariant: ["tabular-nums"] }}>{t("savings.ringOf", { amount: money(target) })}</Text>
              </Ring>
              <Muted style={{ fontSize: 14 }}>{t("savings.ringGoal", { pct: Math.round(ringRatio * 100) })}</Muted>
              {growth.next && (
                <View style={{ flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999, backgroundColor: colors.primarySoft }}>
                  <Icon name="event" size={14} color={colors.primary} />
                  <Text style={{ fontSize: 13, fontWeight: "600", color: colors.primary, fontVariant: ["tabular-nums"] }}>
                    +{money(growth.next.amount)} · {short.format(growth.next.date!)}
                  </Text>
                </View>
              )}
              {onlyScheduled && <Muted style={{ fontSize: 12, textAlign: "center" }}>{t("savings.onlyScheduled")}</Muted>}
            </Card>
          </Appear>
        )}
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
          groups.map((g, gi) => (
            <Appear key={g.title} index={gi + 1} style={{ gap: 8 }}>
              <SectionHeader title={g.title} />
              <Card style={{ paddingVertical: 4 }}>{g.list.map(row)}</Card>
            </Appear>
          ))
        )}
        <EmergencyCard />
        </>}
      </Screen>
    </>
  );
}

/** Fondo de emergencia: cuántos meses de gastos cubre lo que tienes disponible, contra una meta de 3 o 6. */
function EmergencyCard() {
  const { accounts, transactions, money, t } = useFinance();
  const target = useEmergencyMonths();
  const [open, setOpen] = useState(false);
  const f = useMemo(() => emergencyFund(accounts, accountBalances(accounts, transactions), transactions), [accounts, transactions]);
  if (f.months === null) return null;
  const goal = f.monthly * target;
  const missing = Math.max(0, goal - f.liquid);
  const color = f.months >= target ? colors.income : f.months >= 1 ? colors.warning : colors.expense;
  const months = Math.floor(f.months * 10) / 10;
  return (
    <Card style={{ gap: 12 }}>
      {/* Compacta: icono, nombre y meses cubiertos; al tocarla muestra el detalle. */}
      <Pressable accessibilityRole="button" accessibilityState={{ expanded: open }} onPress={() => setOpen((o) => !o)} style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 10, minHeight: 44, opacity: pressed ? 0.6 : 1 })}>
        <Icon name="health-and-safety" size={22} color={color} />
        <Text style={{ flex: 1, fontSize: 16, fontWeight: "600", color: colors.text }}>{t("emergency.title")}</Text>
        <Text style={{ fontSize: 14, color: colors.muted, fontVariant: ["tabular-nums"] }}>{t("emergency.short", { months: months.toString(), target })}</Text>
        <Icon name={open ? "expand-less" : "expand-more"} size={22} color={colors.muted} />
      </Pressable>
      <Progress ratio={f.liquid / goal} color={color} height={6} />
      {open && (
        <>
          <Text style={{ fontSize: 15, color: colors.text }}>{t("emergency.covers", { months: months.toString() })}</Text>
          <Muted style={{ fontSize: 13 }}>
            {missing > 0 ? t("emergency.missing", { amount: money(missing), months: target }) : t("emergency.done", { months: target })}
          </Muted>
          <Muted style={{ fontSize: 12 }}>{t("emergency.basis", { liquid: money(f.liquid), monthly: money(f.monthly) })}</Muted>
          <Chips items={[{ value: "3", label: t("emergency.goal", { months: 3 }) }, { value: "6", label: t("emergency.goal", { months: 6 }) }]} value={String(target)} onChange={(v) => void setPref("emergency", Number(v))} />
        </>
      )}
    </Card>
  );
}
