import { router, Stack } from "expo-router";
import { ActivityIndicator } from "react-native";
import { colors } from "../../../theme";
import { DEFAULT_DASHBOARD } from "@core/utils/charts";
import { useFinance } from "../../../finance";
import { HeaderButton, Muted, Screen } from "../../../ui";
import { Invites, Notices, PendingSavings, Widget } from "../../../widgets";

export default function Home() {
  const { profile, loading, me, t, offline } = useFinance();
  const widgets = profile?.dashboard ?? DEFAULT_DASHBOARD;
  return (
    <>
      <Stack.Screen
        options={{
          title: t("dashboard.hello", { name: me.name.split(" ")[0] }),
          headerRight: () => <HeaderButton icon="add" label={t("tx.new")} onPress={() => router.push("/tx")} />,
        }}
      />
      <Screen>
        {offline && <Muted style={{ color: colors.warning, textAlign: "center" }}>{t("device.offline")}</Muted>}
        <Invites />
        <PendingSavings />
        <Notices />
        {loading ? <ActivityIndicator style={{ marginTop: 32 }} /> : widgets.map((w) => <Widget key={w.id} w={w} />)}
      </Screen>
    </>
  );
}
