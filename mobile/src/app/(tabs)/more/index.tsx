import { router, Stack } from "expo-router";
import { Alert, Image, Text, View } from "react-native";
import { logOut, useFinance } from "../../../finance";
import { colors } from "../../../theme";
import { CatIcon, ListCard, Row, Screen } from "../../../ui";

export default function More() {
  const { t, me, profile } = useFinance();
  const items: { href: string; icon: string; color: string; label: string }[] = [
    { href: "/more/ask", icon: "chat", color: "#8B5CF6", label: t("ask.title") },
    { href: "/more/reports", icon: "insights", color: "#6A4CE2", label: t("nav.reports") },
    { href: "/more/budgets", icon: "pie_chart", color: "#F47230", label: t("nav.budgets") },
    { href: "/more/calendar", icon: "calendar_month", color: "#2563EB", label: t("cal.title") },
    { href: "/more/networth", icon: "account_balance", color: "#059669", label: t("nw.title") },
    { href: "/more/recurring", icon: "event_repeat", color: "#257DE0", label: t("nav.recurring") },
    { href: "/more/subscriptions", icon: "subscriptions", color: "#D6336C", label: t("subs.title") },
    { href: "/more/installments", icon: "credit_score", color: "#7C3AED", label: t("msi.title") },
    { href: "/more/owed", icon: "call_split", color: "#0891B2", label: t("split.title") },
    { href: "/more/trips", icon: "flight", color: "#EA580C", label: t("trips.title") },
    { href: "/import", icon: "upload_file", color: "#0E9F6E", label: t("import.title") },
    { href: "/more/rules", icon: "rule", color: "#0D9488", label: t("rules.title") },
    { href: "/more/debts", icon: "request_quote", color: "#EC4647", label: t("debts.title") },
    { href: "/more/categories", icon: "category", color: "#00B894", label: t("nav.categories") },
    { href: "/more/settings", icon: "settings", color: "#64748B", label: t("nav.settings") },
  ];
  return (
    <>
      <Stack.Screen options={{ title: "Más" }} />
      <Screen>
        <ListCard>
          <Row
            last
            left={
              profile?.photoURL ? (
                <Image source={{ uri: profile.photoURL }} style={{ width: 44, height: 44, borderRadius: 22 }} />
              ) : (
                <CatIcon icon="person" color={colors.primary} size={44} />
              )
            }
            title={<Text style={{ fontSize: 17, fontWeight: "600", color: colors.text }}>{me.name}</Text>}
            subtitle={me.email}
          />
        </ListCard>
        <ListCard>
          {items.map((it, i) => (
            <Row key={it.href} last={i === items.length - 1} onPress={() => router.push(it.href as never)} left={<CatIcon icon={it.icon} color={it.color} size={34} />} title={it.label} />
          ))}
        </ListCard>
        <ListCard>
          <Row
            last
            left={<CatIcon icon="logout" color={colors.expense} size={34} />}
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

