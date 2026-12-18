import { router, Stack } from "expo-router";
import { useMemo, useState } from "react";
import { View } from "react-native";
import { Text } from "../../../hiddenText";
import type { Trip } from "@core/types/finance";
import { useFinance } from "../../../finance";
import { colors } from "../../../theme";
import { Button, Card, CatIcon, Empty, KV, Muted, Progress, Screen, Title, HeaderButton } from "../../../ui";

const DAY = 24 * 3600 * 1000;

/** Viajes: lo anotado en sus fechas lleva su etiqueta; aquí se ve cuánto costó cada uno. */
export default function Trips() {
  const { profile, transactions, categoryById, money, t, locale } = useFinance();
  const trips = useMemo(() => [...(profile?.trips ?? [])].sort((a, b) => b.start - a.start), [profile?.trips]);
  const fmt = new Intl.DateTimeFormat(locale, { day: "numeric", month: "short", year: "numeric" });
  const [now] = useState(() => Date.now());

  const stats = (trip: Trip) => {
    const txs = transactions.filter((x) => x.type === "expense" && x.tags?.includes(trip.tag));
    const spent = txs.reduce((s, x) => s + x.amount, 0);
    const byCat = new Map<string, number>();
    for (const x of txs) byCat.set(x.categoryId ?? "", (byCat.get(x.categoryId ?? "") ?? 0) + x.amount);
    const top = [...byCat.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3);
    const days = Math.max(1, Math.round((Math.min(now, trip.end) - trip.start) / DAY) + 1);
    return { spent, count: txs.length, top, perDay: Math.round(spent / days) };
  };

  return (
    <>
      <Stack.Screen options={{ title: t("trips.title"), headerRight: () => <HeaderButton icon="add" label={t("trips.new")} onPress={() => router.push("/trip-form")} /> }} />
      <Screen>
        <Muted>{t("trips.desc")}</Muted>
        {trips.length === 0 ? (
          <Card>
            <Empty icon="luggage" title={t("trips.empty")} action={<Button label={t("trips.new")} icon="add" onPress={() => router.push("/trip-form")} />} />
          </Card>
        ) : (
          trips.map((trip) => {
            const st = stats(trip);
            const active = trip.start <= now && now <= trip.end;
            return (
              <Card key={trip.id} onPress={() => router.push({ pathname: "/trip-form", params: { id: trip.id } })}>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
                  <CatIcon icon="flight" color={active ? colors.primary : colors.faint} size={40} />
                  <View style={{ flex: 1 }}>
                    <Title>{trip.name}</Title>
                    <Muted style={{ fontSize: 13 }}>
                      {fmt.format(trip.start)} – {fmt.format(trip.end)}
                      {active ? ` · ${t("trips.active")}` : ""}
                    </Muted>
                  </View>
                  <Text style={{ fontSize: 17, fontWeight: "700", color: colors.text }}>{money(st.spent)}</Text>
                </View>
                {trip.budget ? (
                  <>
                    <Progress ratio={st.spent / trip.budget} color={st.spent > trip.budget ? colors.expense : colors.primary} />
                    <Muted style={{ fontSize: 13 }}>{t("trips.ofBudget", { budget: money(trip.budget), left: money(trip.budget - st.spent) })}</Muted>
                  </>
                ) : null}
                <KV k={t("trips.perDay")} v={money(st.perDay)} />
                <KV k={t("trips.count")} v={String(st.count)} />
                {st.top.map(([id, amount]) => (
                  <KV key={id || "none"} k={categoryById.get(id)?.name ?? t("common.noCategory")} v={money(amount)} />
                ))}
                <Muted style={{ fontSize: 12 }}>#{trip.tag}{trip.currency ? ` · ${trip.currency}` : ""}</Muted>
              </Card>
            );
          })
        )}
      </Screen>
    </>
  );
}
