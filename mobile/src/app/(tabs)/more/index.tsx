import { router, Stack } from "expo-router";
import type { ColorValue } from "react-native";
import { Alert, Image, Pressable, ScrollView, View } from "react-native";
import { Text } from "../../../hiddenText";
import { logOut, useFinance } from "../../../finance";
import { colors } from "../../../theme";
import { CatIcon, Icon, ListCard, materialName, Row, Screen, SectionHeader } from "../../../ui";

type Item = { href: string; icon: string; label: string; value?: string };

/** Icono cuadrado de color, como en Ajustes del iPhone. */
function Square({ icon, color }: { icon: string; color: ColorValue }) {
  return (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ width: 32, height: 32, borderRadius: 8, alignItems: "center", justifyContent: "center", backgroundColor: color }}>
      <Icon name={materialName(icon)} size={19} color="#fff" />
    </View>
  );
}

/** Dato corto a la derecha de la fila, con la flecha de siempre. */
function Value({ text }: { text: string }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 2 }}>
      <Text style={{ fontSize: 15, color: colors.muted, fontVariant: ["tabular-nums"] }}>{text}</Text>
      <Icon name="chevron-right" color={colors.faint} />
    </View>
  );
}

/** Herramientas agrupadas por tarea (como Ajustes de iOS): 15 opciones sueltas costaban encontrar. */
export default function More() {
  const { t, me, profile, budgets, recurring, categories, locale } = useFinance();
  // Resumen de cada sección: solo datos que ya están cargados, sin consultas extra.
  const activeRec = recurring.filter((r) => r.active);
  const nextRun = activeRec.length ? Math.min(...activeRec.map((r) => r.nextRun)) : null;
  const short = new Intl.DateTimeFormat(locale, { day: "numeric", month: "short" });
  const groups: { title: string; color: ColorValue; items: Item[] }[] = [
    {
      title: t("more.analyze"),
      color: colors.transfer,
      items: [
        { href: "/more/reports", icon: "insights", label: t("nav.reports") },
        { href: "/more/budgets", icon: "pie_chart", label: t("nav.budgets"), value: budgets.length ? String(budgets.length) : undefined },
        { href: "/more/networth", icon: "account_balance", label: t("nw.title") },
        { href: "/more/deductibles", icon: "receipt_long", label: t("deduct.title") },
      ],
    },
    {
      title: t("more.payments"),
      color: "#6D28D9",
      items: [
        { href: "/more/calendar", icon: "calendar_month", label: t("cal.title"), value: nextRun !== null ? short.format(nextRun) : undefined },
        { href: "/more/recurring", icon: "event_repeat", label: t("nav.recurring"), value: activeRec.length ? String(activeRec.length) : undefined },
        { href: "/more/subscriptions", icon: "subscriptions", label: t("subs.title") },
        { href: "/more/installments", icon: "credit_score", label: t("msi.title") },
        { href: "/more/debts", icon: "request_quote", label: t("debts.title") },
      ],
    },
    {
      title: t("more.together"),
      color: colors.warning,
      items: [
        { href: "/more/owed", icon: "call_split", label: t("split.title") },
        { href: "/more/trips", icon: "flight", label: t("trips.title") },
      ],
    },
    {
      title: t("more.organize"),
      color: colors.muted,
      items: [
        { href: "/more/categories", icon: "category", label: t("nav.categories"), value: String(categories.length) },
        { href: "/more/rules", icon: "rule", label: t("rules.title") },
        { href: "/import", icon: "upload_file", label: t("import.title") },
        { href: "/more/applepay", icon: "contactless", label: t("applepay.title") },
        { href: "/more/bank-alerts", icon: "sms", label: t("bankAlerts.title") },
      ],
    },
  ];
  const examples = [t("ask.ex1"), t("ask.ex3"), t("ask.ex2")];
  const ask = (q?: string) => router.push({ pathname: "/more/ask", params: q ? { q } : {} });

  return (
    <>
      <Stack.Screen options={{ title: "Más" }} />
      <Screen>
        <ListCard>
          <Row
            last
            onPress={() => router.push("/more/settings")}
            left={
              profile?.photoURL ? (
                <Image source={{ uri: profile.photoURL }} accessibilityIgnoresInvertColors style={{ width: 52, height: 52, borderRadius: 26 }} />
              ) : (
                <CatIcon icon="person" color={colors.primary} size={52} />
              )
            }
            title={
              <Text style={{ fontSize: 19, fontWeight: "600", color: colors.text }} numberOfLines={1}>
                {me.name}
              </Text>
            }
            subtitle={
              <Text style={{ fontSize: 14, color: colors.muted }} numberOfLines={1}>
                {me.email}
              </Text>
            }
          />
        </ListCard>

        {/* Preguntar va arriba: es la forma más rápida de encontrar algo sin saber en qué sección está. */}
        <View style={{ gap: 10 }}>
          <Pressable
            accessibilityRole="search"
            accessibilityLabel={t("ask.title")}
            accessibilityHint={t("ask.placeholder")}
            onPress={() => ask()}
            style={({ pressed }) => ({
              flexDirection: "row",
              alignItems: "center",
              gap: 10,
              minHeight: 52,
              paddingHorizontal: 16,
              borderRadius: 16,
              backgroundColor: colors.card,
              borderWidth: 1,
              borderColor: colors.border,
              opacity: pressed ? 0.7 : 1,
            })}
          >
            <Icon name="auto-awesome" size={20} color={colors.primary} />
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 16, fontWeight: "600", color: colors.text }}>{t("ask.title")}</Text>
              <Text style={{ fontSize: 14, color: colors.faint }} numberOfLines={1}>
                {t("ask.placeholder")}
              </Text>
            </View>
          </Pressable>
          {/* Llega al borde de la pantalla para que se note que se desliza. */}
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -16 }} contentContainerStyle={{ gap: 8, paddingHorizontal: 16 }}>
            {examples.map((q) => (
              <Pressable
                key={q}
                accessibilityRole="button"
                onPress={() => ask(q)}
                style={({ pressed }) => ({
                  minHeight: 44,
                  justifyContent: "center",
                  paddingHorizontal: 14,
                  borderRadius: 999,
                  backgroundColor: colors.primarySoft,
                  opacity: pressed ? 0.6 : 1,
                })}
              >
                <Text style={{ color: colors.primary, fontSize: 14, fontWeight: "500" }}>{q}</Text>
              </Pressable>
            ))}
          </ScrollView>
        </View>

        {groups.map((g) => (
          <View key={g.title} style={{ gap: 8 }}>
            <SectionHeader title={g.title} />
            <ListCard>
              {g.items.map((it, i) => (
                <Row key={it.href} last={i === g.items.length - 1} onPress={() => router.push(it.href as never)} left={<Square icon={it.icon} color={g.color} />} title={it.label} right={it.value ? <Value text={it.value} /> : undefined} />
              ))}
            </ListCard>
          </View>
        ))}

        <ListCard>
          <Row onPress={() => router.push("/more/settings")} left={<Square icon="settings" color={colors.muted} />} title={t("nav.settings")} />
          <Row
            last
            right={<View />}
            left={<Square icon="logout" color={colors.expense} />}
            title={<Text style={{ color: colors.expense, fontSize: 16 }}>{t("auth.signOut")}</Text>}
            onPress={() =>
              Alert.alert(t("auth.signOut"), undefined, [
                { text: t("common.cancel"), style: "cancel" },
                { text: t("auth.signOut"), style: "destructive", onPress: () => void logOut() },
              ])
            }
          />
        </ListCard>
        <View style={{ height: 8 }} />
      </Screen>
    </>
  );
}
