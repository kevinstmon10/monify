import { Stack } from "expo-router";
import { useMemo, useState } from "react";
import { Pressable, View } from "react-native";
import { Text } from "../../../hiddenText";
import { deductibleSummary } from "@core/utils/deductibles";
import { useFinance } from "../../../finance";
import { TxRow } from "../../../rows";
import { colors } from "../../../theme";
import { Big, Card, Empty, Help, Icon, ListCard, Muted, Row, Screen, SectionHeader } from "../../../ui";

/** Deducibles para la declaración anual: lo marcado en cada gasto, sumado por tipo y año. */
export default function Deductibles() {
  const { transactions, accountById, money, t } = useFinance();
  const thisYear = new Date().getFullYear();
  // En enero-abril lo útil es el año anterior: es el que se declara.
  const [year, setYear] = useState(() => (new Date().getMonth() < 4 ? thisYear - 1 : thisYear));
  const s = useMemo(() => deductibleSummary(transactions, year, accountById), [transactions, year, accountById]);

  return (
    <>
      <Stack.Screen options={{ title: t("deduct.title") }} />
      <Screen>
        <Card>
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
            <Pressable accessibilityRole="button" accessibilityLabel={t("deduct.prevYear")} onPress={() => setYear((y) => y - 1)} hitSlop={8} style={{ width: 44, height: 44, alignItems: "center", justifyContent: "center" }}>
              <Icon name="chevron-left" size={28} color={colors.primary} />
            </Pressable>
            <Text style={{ fontSize: 17, fontWeight: "600", color: colors.text }}>{t("deduct.year", { year })}</Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t("deduct.nextYear")}
              onPress={() => setYear((y) => y + 1)}
              disabled={year >= thisYear}
              hitSlop={8}
              style={{ width: 44, height: 44, alignItems: "center", justifyContent: "center", opacity: year >= thisYear ? 0.3 : 1 }}
            >
              <Icon name="chevron-right" size={28} color={colors.primary} />
            </Pressable>
          </View>
          <Muted>{t("deduct.total")}</Muted>
          <Big>{money(s.total)}</Big>
          <Muted style={{ fontSize: 13 }}>{t("deduct.count", { n: s.txs.length })}</Muted>
        </Card>

        {s.txs.length === 0 ? (
          <Empty icon="receipt-long" title={t("deduct.empty")} desc={t("deduct.emptyHelp")} />
        ) : (
          <>
            <SectionHeader title={t("deduct.byKind")} />
            <ListCard>
              {s.byKind.map((k, i) => (
                <Row
                  key={k.kind}
                  last={i === s.byKind.length - 1}
                  title={t(`deduct.kind.${k.kind}`)}
                  subtitle={t("deduct.count", { n: k.count })}
                  right={<Text style={{ fontSize: 16, fontWeight: "600", color: colors.text, fontVariant: ["tabular-nums"] }}>{money(k.amount)}</Text>}
                />
              ))}
            </ListCard>
            {s.cash.length > 0 && (
              <Card style={{ flexDirection: "row", gap: 10, alignItems: "flex-start" }}>
                <Icon name="warning-amber" size={22} color={colors.warning} />
                <Text style={{ flex: 1, fontSize: 14, color: colors.text }}>{t("deduct.cashWarning", { n: s.cash.length })}</Text>
              </Card>
            )}
            <SectionHeader title={t("deduct.movements")} />
            <ListCard>
              {s.txs.map((tx, i) => (
                <TxRow key={tx.id} tx={tx} last={i === s.txs.length - 1} />
              ))}
            </ListCard>
          </>
        )}
        <Help>{t("deduct.help")}</Help>
      </Screen>
    </>
  );
}
