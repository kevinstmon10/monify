import { router, Stack } from "expo-router";
import { useMemo } from "react";
import { ActivityIndicator, Alert, Text, View } from "react-native";
import { colors } from "../../../theme";
import { DEFAULT_DASHBOARD } from "@core/utils/charts";
import { safeToSpend } from "@core/utils/spending";
import { useFinance } from "../../../finance";
import { InsightsCard } from "../../../insights";
import { setPref } from "../../../prefs";
import { Card, HeaderButton, Icon, Muted, Screen } from "../../../ui";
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
          headerRight: () => <HeaderButton icon="add" label={t("tx.new")} onPress={() => router.push("/tx")} />,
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
        <Invites />
        <PendingSavings />
        <Notices />
        {loading ? <ActivityIndicator style={{ marginTop: 32 }} /> : widgets.map((w) => <Widget key={w.id} w={w} />)}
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
