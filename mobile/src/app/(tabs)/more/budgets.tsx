import { router, Stack } from "expo-router";
import { useState } from "react";
import { Pressable, View } from "react-native";
import { Text } from "../../../hiddenText";
import { categoryWithChildren } from "@core/utils/categories";
import { addMonths, startOfMonth } from "@core/utils/dates";
import { budgetProgress } from "@core/utils/money";
import { useFinance } from "../../../finance";
import { colors } from "../../../theme";
import { cap, Big, Card, CatIcon, Empty, Icon, Muted, Progress, Screen, HeaderButton } from "../../../ui";

export default function Budgets() {
  const { budgets, transactions, categories, categoryById, money, t, locale } = useFinance();
  const [month, setMonth] = useState(startOfMonth(Date.now()));
  const rows = budgets
    .map((b) => ({ b, c: categoryById.get(b.categoryId), p: budgetProgress(b, transactions, month, categoryWithChildren(b.categoryId, categories)) }))
    .sort((x, y) => y.p.ratio - x.p.ratio);
  const total = budgets.reduce((s, b) => s + b.amount, 0);
  const spent = rows.reduce((s, r) => s + r.p.spent, 0);
  const canAdd = categories.some((c) => c.kind === "expense" && !c.parentId && !budgets.some((b) => b.categoryId === c.id));

  return (
    <>
      <Stack.Screen
        options={{
          title: t("nav.budgets"),
          headerRight: () => (canAdd ? <HeaderButton icon="add" label={t("budgets.new")} onPress={() => router.push("/budget-form")} /> : null),
        }}
      />
      <Screen>
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
          <Pressable accessibilityLabel={t("common.previousMonth")} onPress={() => setMonth((m) => addMonths(m, -1))} hitSlop={10}>
            <Icon name="chevron-left" size={28} color={colors.primary} />
          </Pressable>
          <Text style={{ fontSize: 17, fontWeight: "600", color: colors.text }}>
            {cap(new Intl.DateTimeFormat(locale, { month: "long", year: "numeric" }).format(month))}
          </Text>
          <Pressable accessibilityLabel={t("common.nextMonth")} onPress={() => setMonth((m) => addMonths(m, 1))} hitSlop={10}>
            <Icon name="chevron-right" size={28} color={colors.primary} />
          </Pressable>
        </View>
        {budgets.length === 0 ? (
          <Card>
            <Empty icon="pie-chart" title={t("budgets.emptyTitle")} desc={t("budgets.emptyDesc")} />
          </Card>
        ) : (
          <>
            <Card>
              <Muted>{t("budgets.total")}</Muted>
              <Big>{money(total)}</Big>
              <Progress ratio={total ? spent / total : 0} color={spent > total ? colors.expense : colors.primary} />
              <Muted style={{ fontSize: 13 }}>{t("budgets.spentOf", { spent: money(spent), limit: money(total) })}</Muted>
            </Card>
            {rows.map(({ b, c, p }) => {
              const color = p.status === "over" ? colors.expense : p.status === "warning" ? colors.warning : colors.primary;
              return (
                <Card key={b.id} onPress={() => router.push({ pathname: "/budget-form", params: { id: b.id } })}>
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
                    <CatIcon icon={c?.icon} color={c?.color} />
                    <View style={{ flex: 1 }}>
                      <Text style={{ fontSize: 16, fontWeight: "600", color: colors.text }}>{c?.name ?? "—"}</Text>
                      <Muted style={{ fontSize: 13 }}>{t("budgets.spentOf", { spent: money(p.spent), limit: money(p.limit) })}</Muted>
                      {b.rollover && p.carry !== 0 && (
                        <Muted style={{ fontSize: 12 }}>{t(p.carry > 0 ? "budgets.carryPlus" : "budgets.carryMinus", { amount: money(Math.abs(p.carry)) })}</Muted>
                      )}
                    </View>
                    <Text style={{ fontWeight: "700", color }}>{Math.round(p.ratio * 100)}%</Text>
                  </View>
                  <Progress ratio={p.ratio} color={color} shake={p.status === "over"} />
                  <Text style={{ fontSize: 13, color: p.status === "over" ? colors.expense : colors.muted }}>
                    {p.status === "over" ? t("budgets.over", { amount: money(-p.remaining) }) : t("budgets.remaining", { amount: money(p.remaining) })}
                    {p.status === "warning" ? ` · ${t("budgets.warning")}` : ""}
                  </Text>
                </Card>
              );
            })}
            {!canAdd && <Muted style={{ textAlign: "center", fontSize: 13 }}>{t("budgets.allBudgeted")}</Muted>}
          </>
        )}
      </Screen>
    </>
  );
}
