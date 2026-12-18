import AsyncStorage from "@react-native-async-storage/async-storage";
import { router } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import { Pressable, View } from "react-native";
import { Text } from "./hiddenText";
import { rootCategoryId } from "@core/utils/categories";
import { spendingInsights, type Insight } from "@core/utils/insights";
import { useFinance, type FinanceData } from "./finance";
import { colors } from "./theme";
import { Card, CatIcon, Icon, Muted } from "./ui";

const HIDDEN_KEY = "monify.insights.hidden";

/** Título y texto de un aviso (lo usan la tarjeta y la notificación). */
export function insightText(i: Insight, d: Pick<FinanceData, "categoryById" | "money" | "t">): { title: string; body: string } {
  const name = d.categoryById.get(i.categoryId ?? "")?.name ?? "—";
  if (i.kind === "categoryUp")
    return { title: d.t("insight.upTitle", { name, pct: i.pct }), body: d.t("insight.upBody", { current: d.money(i.current), usual: d.money(i.usual) }) };
  return { title: d.t("insight.oddTitle", { amount: d.money(i.amount), what: i.note || name }), body: d.t("insight.oddBody", { name, usual: d.money(i.usual) }) };
}

export function computeInsights(d: Pick<FinanceData, "transactions" | "categoryById">, now = Date.now()): Insight[] {
  return spendingInsights(d.transactions, (id) => rootCategoryId(id, d.categoryById), now);
}

/** Avisos del mes en el Resumen; se pueden ocultar uno por uno. */
export function InsightsCard() {
  const d = useFinance();
  const [hidden, setHidden] = useState<string[] | null>(null);
  useEffect(() => {
    AsyncStorage.getItem(HIDDEN_KEY)
      .then((raw) => setHidden(raw ? JSON.parse(raw) : []))
      .catch(() => setHidden([]));
  }, []);
  const [now] = useState(() => Date.now());
  const items = useMemo(() => computeInsights(d, now), [d, now]);
  const shown = hidden ? items.filter((i) => !hidden.includes(i.key)).slice(0, 3) : [];
  if (!shown.length) return null;

  const hide = (key: string) => {
    const next = [...(hidden ?? []), key].slice(-200);
    setHidden(next);
    void AsyncStorage.setItem(HIDDEN_KEY, JSON.stringify(next));
  };

  return (
    <Card>
      <Muted style={{ fontSize: 13 }}>{d.t("insight.title")}</Muted>
      {shown.map((i) => {
        const { title, body } = insightText(i, d);
        const c = d.categoryById.get(i.categoryId ?? "");
        return (
          <Pressable
            key={i.key}
            accessibilityRole="button"
            onPress={() => (i.kind === "unusual" ? router.push({ pathname: "/tx", params: { id: i.txId } }) : router.push("/more/reports"))}
            style={{ flexDirection: "row", gap: 12, alignItems: "center" }}
          >
            <CatIcon icon={i.kind === "unusual" ? "priority_high" : c?.icon} color={i.kind === "unusual" ? colors.warning : c?.color} size={36} />
            <View style={{ flex: 1 }}>
              <Text style={{ color: colors.text, fontWeight: "600" }}>{title}</Text>
              <Muted style={{ fontSize: 13 }}>{body}</Muted>
            </View>
            <Pressable accessibilityRole="button" accessibilityLabel={d.t("insight.hide")} hitSlop={10} onPress={() => hide(i.key)}>
              <Icon name="close" size={18} />
            </Pressable>
          </Pressable>
        );
      })}
    </Card>
  );
}
