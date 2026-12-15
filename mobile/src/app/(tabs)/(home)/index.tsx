import { router, Stack } from "expo-router";
import { ActivityIndicator } from "react-native";
import { DEFAULT_DASHBOARD } from "@core/utils/charts";
import { useFinance } from "../../../finance";
import { HeaderButton, Screen } from "../../../ui";
import { Invites, Notices, PendingSavings, Widget } from "../../../widgets";

export default function Home() {
  const { profile, loading, me, t } = useFinance();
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
        <Invites />
        <PendingSavings />
        <Notices />
        {loading ? <ActivityIndicator style={{ marginTop: 32 }} /> : widgets.map((w) => <Widget key={w.id} w={w} />)}
      </Screen>
    </>
  );
}
