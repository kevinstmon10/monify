import { Stack } from "expo-router";
import { Linking, Text, View } from "react-native";
import { useFinance } from "../../../finance";
import { colors } from "../../../theme";
import { Button, Card, Help, Muted, Screen } from "../../../ui";

const STEPS = ["applepay.step1", "applepay.step2", "applepay.step3", "applepay.step4", "applepay.step5"] as const;

/** Cómo armar la automatización de Atajos: iOS no deja que una app la cree sola. */
export default function ApplePayGuide() {
  const { t } = useFinance();
  return (
    <>
      <Stack.Screen options={{ title: t("applepay.title") }} />
      <Screen>
        <Card>
          <Text style={{ fontSize: 17, fontWeight: "600", color: colors.text }}>{t("applepay.headline")}</Text>
          <Muted>{t("applepay.desc")}</Muted>
        </Card>
        <Card>
          {STEPS.map((k, i) => (
            <View key={k} style={{ flexDirection: "row", gap: 12, alignItems: "flex-start" }}>
              <View style={{ width: 28, height: 28, borderRadius: 14, backgroundColor: colors.primarySoft, alignItems: "center", justifyContent: "center" }}>
                <Text style={{ color: colors.primary, fontWeight: "700" }}>{i + 1}</Text>
              </View>
              <Text style={{ flex: 1, fontSize: 16, color: colors.text, lineHeight: 22 }}>{t(k)}</Text>
            </View>
          ))}
          <Button icon="open-in-new" label={t("applepay.open")} onPress={() => void Linking.openURL("shortcuts://")} />
        </Card>
        <Help>{t("applepay.note")}</Help>
      </Screen>
    </>
  );
}
