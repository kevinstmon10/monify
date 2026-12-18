import { router, Stack } from "expo-router";
import { useMemo } from "react";
import { Pressable, View } from "react-native";
import { Text } from "../../../hiddenText";
import { findBrand, SUBSCRIPTIONS } from "@core/brands";
import { detectSubscriptions } from "@core/utils/subscriptions";
import { useFinance } from "../../../finance";
import { colors } from "../../../theme";
import { BrandIcon, Card, CatIcon, Empty, ListCard, Muted, Row, Screen, Title } from "../../../ui";

/** Cargos que se repiten cada mes en tu historial; los que aún no son recurrentes se pueden convertir. */
export default function Subscriptions() {
  const { transactions, recurring, categoryById, money, t, locale } = useFinance();
  const subs = useMemo(() => detectSubscriptions(transactions, recurring), [transactions, recurring]);
  const fmt = new Intl.DateTimeFormat(locale, { day: "numeric", month: "short" });
  const monthly = subs.reduce((sum, s) => sum + s.amount, 0);
  // Las que ya tienes como recurrente se ven atenuadas en el catálogo.
  const tracked = useMemo(() => new Set(recurring.filter((r) => r.active).map((r) => findBrand(SUBSCRIPTIONS, r.note)?.id).filter(Boolean)), [recurring]);

  return (
    <>
      <Stack.Screen options={{ title: t("subs.title") }} />
      <Screen>
        <Muted>{t("subs.desc")}</Muted>
        {subs.length === 0 ? (
          <Empty icon="subscriptions" title={t("subs.empty")} />
        ) : (
          <>
            <Muted>{t("subs.total", { amount: money(monthly), n: subs.length })}</Muted>
            <ListCard>
              {subs.map((s, i) => {
                const cat = s.categoryId ? categoryById.get(s.categoryId) : undefined;
                const brand = findBrand(SUBSCRIPTIONS, s.note);
                const lines = [t("subs.next", { date: fmt.format(s.nextDate), n: s.count })];
                if (s.increased) lines.unshift(t("subs.increased", { prev: money(s.previousAmount) }));
                lines.push(s.tracked ? t("subs.tracked") : t("subs.track"));
                return (
                  <Row
                    key={s.key}
                    last={i === subs.length - 1}
                    left={brand ? <BrandIcon brand={brand} size={36} /> : <CatIcon icon={cat?.icon ?? "subscriptions"} color={cat?.color ?? "#D6336C"} size={36} />}
                    title={s.note}
                    subtitle={<Text style={{ fontSize: 13, color: s.increased ? colors.expense : colors.muted }}>{lines.join("\n")}</Text>}
                    right={<Text style={{ fontSize: 16, fontWeight: "600", color: s.increased ? colors.expense : colors.text }}>{money(s.amount)}</Text>}
                    onPress={
                      s.tracked
                        ? undefined
                        : () =>
                            router.push({
                              pathname: "/recurring-form",
                              params: { amount: String(s.amount), note: s.note, categoryId: s.categoryId ?? "", accountId: s.accountId, nextRun: String(s.nextDate) },
                            })
                    }
                  />
                );
              })}
            </ListCard>
          </>
        )}

        <Title>{t("subs.addTitle")}</Title>
        <Muted style={{ fontSize: 13 }}>{t("subs.addDesc")}</Muted>
        <Card>
          <View style={{ flexDirection: "row", flexWrap: "wrap", rowGap: 14 }}>
            {SUBSCRIPTIONS.map((b) => {
              const have = tracked.has(b.id);
              return (
                <Pressable
                  key={b.id}
                  accessibilityRole="button"
                  accessibilityLabel={have ? `${b.name}, ${t("subs.tracked")}` : b.name}
                  onPress={() =>
                    router.push({
                      pathname: "/recurring-form",
                      params: { note: b.name, categoryId: categoryById.has("def_subscriptions") ? "def_subscriptions" : "", ...(b.currency ? { currency: b.currency } : {}) },
                    })
                  }
                  style={({ pressed }) => ({ width: "25%", alignItems: "center", gap: 6, opacity: pressed ? 0.6 : have ? 0.45 : 1 })}
                >
                  <BrandIcon brand={b} size={46} />
                  <Text style={{ fontSize: 12, color: colors.text, textAlign: "center" }} numberOfLines={2}>
                    {b.name}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </Card>
      </Screen>
    </>
  );
}
