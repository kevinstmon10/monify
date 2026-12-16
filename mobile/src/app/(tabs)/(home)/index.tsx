import { router, Stack } from "expo-router";
import { useMemo, useState } from "react";
import { ActivityIndicator, Alert, Pressable, Text, View } from "react-native";
import { colors } from "../../../theme";
import { DEFAULT_DASHBOARD } from "@core/utils/charts";
import { addMonths, startOfMonth } from "@core/utils/dates";
import { monthReport } from "@core/utils/reports";
import { safeToSpend } from "@core/utils/spending";
import { useFinance } from "../../../finance";
import { InsightsCard } from "../../../insights";
import { setPref, useRecapClosed } from "../../../prefs";
import { Button, Card, cap, HeaderButton, Icon, Muted, Screen, Stat } from "../../../ui";
import { Invites, Notices, PendingSavings, Widget } from "../../../widgets";

export default function Home() {
  const { profile, loading, me, t, offline, hidden } = useFinance();
  const widgets = profile?.dashboard ?? DEFAULT_DASHBOARD;
  return (
    <>
      <Stack.Screen
        options={{
          title: t("dashboard.hello", { name: me.name.split(" ")[0] }),
          headerLeft: () => <HeaderButton icon={hidden ? "visibility-off" : "visibility"} label={t(hidden ? "device.showAmounts" : "device.hideAmounts")} onPress={() => void setPref("hidden", !hidden)} />,
          headerRight: () => (
            <View style={{ flexDirection: "row", gap: 16 }}>
              <HeaderButton icon="tune" label={t("dashboard.edit")} onPress={() => router.push("/dashboard-edit")} />
              <HeaderButton icon="add" label={t("tx.new")} onPress={() => router.push("/tx")} />
            </View>
          ),
        }}
      />
      <Screen>
        {offline && (
          <View accessibilityRole="alert" style={{ flexDirection: "row", alignItems: "center", gap: 8, alignSelf: "center", paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999, backgroundColor: colors.soft }}>
            <Icon name="cloud-off" size={16} color={colors.warning} />
            <Text style={{ color: colors.warning, fontSize: 13, fontWeight: "500" }}>{t("device.offline")}</Text>
          </View>
        )}
        {!loading && <SafeToSpendCard />}
        {!loading && <InsightsCard />}
        {!loading && <MonthRecap />}
        <Invites />
        <PendingSavings />
        <Notices />
        {loading ? (
          <ActivityIndicator style={{ marginTop: 32 }} />
        ) : (
          // "Mitad" va de dos en dos; el resto ocupa toda la fila.
          <View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", rowGap: 12 }}>
            {widgets.map((w) => (
              <View key={w.id} style={{ width: w.size === "small" ? "48.4%" : "100%" }}>
                <Widget w={w} />
              </View>
            ))}
          </View>
        )}
        {!loading && <Button kind="secondary" icon="tune" label={t("dashboard.edit")} onPress={() => router.push("/dashboard-edit")} />}
      </Screen>
    </>
  );
}

/** "Puedes gastar hoy": lo libre del mes repartido entre los días que faltan. Al tocarlo explica el cálculo. */
function SafeToSpendCard() {
  const { accounts, transactions, recurring, savings, money, t } = useFinance();
  const r = useMemo(() => safeToSpend(accounts, transactions, recurring, savings), [accounts, transactions, recurring, savings]);
  const over = r.leftToday < 0;
  return (
    <Card
      onPress={() =>
        Alert.alert(
          t("today.how"),
          t("today.explain", { cash: money(r.cash), incoming: money(r.incoming), committed: money(r.committed), days: r.daysLeft, perDay: money(r.perDay), spent: money(r.spentToday) }),
        )
      }
    >
      <Muted style={{ fontSize: 13 }}>{over ? t("today.overTitle") : t("today.title")}</Muted>
      <Text style={{ fontSize: 30, fontWeight: "700", color: over ? colors.expense : colors.income }} adjustsFontSizeToFit numberOfLines={1}>
        {over ? "−" : ""}
        {money(Math.abs(r.leftToday))}
      </Text>
      <Muted style={{ fontSize: 13 }}>
        {over ? t("today.overHelp", { perDay: money(r.perDay) }) : r.spentToday ? t("today.spent", { spent: money(r.spentToday), perDay: money(r.perDay) }) : t("today.perDay", { days: r.daysLeft })}
      </Muted>
      <Text style={{ fontSize: 13, color: colors.primary, fontWeight: "500" }}>{t("today.how")}</Text>
    </Card>
  );
}

/** "Tu mes en resumen": la primera semana de cada mes, cómo te fue en el anterior (se puede cerrar). */
function MonthRecap() {
  const { transactions, categoryById, money, t, locale } = useFinance();
  const closed = useRecapClosed();
  const [now] = useState(() => new Date());
  const month = addMonths(startOfMonth(now.getTime()), -1);
  const r = useMemo(() => monthReport(transactions, month, categoryById), [transactions, month, categoryById]);
  if (now.getDate() > 7 || closed === undefined || closed === month || r.count === 0) return null;
  const name = cap(new Intl.DateTimeFormat(locale, { month: "long" }).format(month));
  const change = r.previous.expense ? Math.round(((r.expense - r.previous.expense) / r.previous.expense) * 100) : null;
  const top = [...r.expenseChanges].sort((a, b) => b.current - a.current)[0];
  const topName = top && top.current > 0 ? (categoryById.get(top.categoryId)?.name ?? t("common.noCategory")) : null;
  return (
    <Card>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
        <Icon name="insights" size={22} color={colors.primary} />
        <Text accessibilityRole="header" style={{ flex: 1, fontSize: 17, fontWeight: "600", color: colors.text }}>
          {t("recap.title", { month: name })}
        </Text>
        <Pressable accessibilityRole="button" accessibilityLabel={t("recap.close")} onPress={() => void setPref("recap", month)} hitSlop={8} style={{ width: 44, height: 44, alignItems: "center", justifyContent: "center", marginRight: -10 }}>
          <Icon name="close" size={20} color={colors.muted} />
        </Pressable>
      </View>
      <View style={{ flexDirection: "row", gap: 12 }}>
        <Stat icon={r.net >= 0 ? "savings" : "trending-down"} label={r.net >= 0 ? t("recap.saved") : t("recap.overspent")} value={money(Math.abs(r.net))} color={r.net >= 0 ? colors.income : colors.expense} />
        <Stat icon="shopping-cart" label={t("recap.spent")} value={money(r.expense)} color={colors.expense} />
      </View>
      {change !== null && change !== 0 && (
        <Muted style={{ fontSize: 14 }}>{t(change > 0 ? "recap.more" : "recap.less", { pct: Math.abs(change) })}</Muted>
      )}
      {topName && <Muted style={{ fontSize: 14 }}>{t("recap.top", { name: topName, amount: money(top.current) })}</Muted>}
      <Button kind="secondary" icon="bar-chart" label={t("recap.open")} onPress={() => router.push({ pathname: "/more/reports", params: { month: String(month) } })} />
    </Card>
  );
}
