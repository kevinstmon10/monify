import { router, Stack } from "expo-router";
import { Switch, Text, View } from "react-native";
import { savingsRepo } from "@core/services/finance";
import type { SavingsRule } from "@core/types/finance";
import { categoryPath, categoryWithChildren } from "@core/utils/categories";
import { isScheduled, nextSavingsAmount, projectSavings, rollForward, savingsAnchor, savingsEndExclusive } from "@core/utils/savings";
import { useFinance } from "../../../finance";
import { db } from "../../../lib/firebase";
import { colors } from "../../../theme";
import { Big, Button, Card, CatIcon, Empty, HeaderButton, Muted, Progress, Screen, showSaveError } from "../../../ui";
import { PendingSavings } from "../../../widgets";

const isEnded = (r: SavingsRule, now = Date.now()) => {
  const end = savingsEndExclusive(r);
  return end !== undefined && now >= end;
};

const STATUS_COLOR = { good: colors.income, done: colors.income, tight: colors.warning, behind: colors.expense } as const;

export default function Savings() {
  const { uid, savings, categories, categoryTree, accounts, accountById, categoryById, transactions, recurring, money, t, locale } = useFinance();
  const total = savings.reduce((s, r) => s + r.totalSaved, 0);
  const canCreate = categoryTree.some((n) => n.category.kind === "income") && accounts.filter((a) => !a.archived).length > 1;
  const fmt = new Intl.DateTimeFormat(locale, { day: "numeric", month: "short", year: "numeric" });
  const short = new Intl.DateTimeFormat(locale, { day: "numeric", month: "short" });

  const toggle = (r: SavingsRule, active: boolean) =>
    savingsRepo
      .update(db, uid, r.id, {
        active,
        // Al reanudar no se aparta lo que ocurrió durante la pausa.
        ...(active ? (isScheduled(r) && r.frequency && r.nextRun !== undefined ? { nextRun: rollForward(r.nextRun, r.frequency, Date.now(), savingsAnchor(r)) } : { cursor: Date.now() }) : {}),
      })
      .catch((e) => showSaveError(e, t));

  const describe = (r: SavingsRule) =>
    r.mode === "fixed" ? t("savings.fixedDesc", { amount: money(r.amount) }) : t("savings.incrementalDesc", { amount: money(r.amount), step: money(r.step ?? 0) });

  return (
    <>
      <Stack.Screen
        options={{
          title: t("nav.savings"),
          headerRight: () => (canCreate ? <HeaderButton icon="add" label={t("savings.new")} onPress={() => router.push("/savings-form")} /> : null),
        }}
      />
      <Screen>
        {savings.length > 0 && (
          <Card>
            <Muted>{t("savings.totalAll")}</Muted>
            <Big color={colors.income}>{money(total)}</Big>
          </Card>
        )}
        <PendingSavings />
        {savings.length === 0 ? (
          <Card>
            <Empty
              icon="savings"
              title={t("savings.emptyTitle")}
              desc={t("savings.emptyDesc")}
              action={
                canCreate ? (
                  <Button label={t("savings.new")} icon="add" onPress={() => router.push("/savings-form")} />
                ) : (
                  <View style={{ alignItems: "center", gap: 8 }}>
                    <Text style={{ color: colors.warning, fontWeight: "600", textAlign: "center" }}>
                      {categoryTree.some((n) => n.category.kind === "income") ? t("savings.needTwoAccounts") : t("savings.noIncomeCategories")}
                    </Text>
                    <Button kind="secondary" label={t("savings.goAccounts")} onPress={() => router.push("/account-form")} />
                  </View>
                )
              }
            />
          </Card>
        ) : (
          savings.map((r) => {
            const sched = isScheduled(r);
            const cat = categoryById.get(r.categoryId);
            const round = r.trigger === "roundup";
            const source = sched || round ? `${round ? `${t("savings.triggerRoundup")} · ` : ""}${accountById.get(r.fromAccountId ?? "")?.name ?? "—"}` : cat ? categoryPath(cat, categoryById) : "—";
            const ended = isEnded(r);
            const projection = r.endDate !== undefined ? projectSavings(r, transactions, recurring, categoryWithChildren(r.categoryId, categories)) : null;
            const status = projection?.status;
            return (
              <Card key={r.id} onPress={() => router.push({ pathname: "/savings-form", params: { id: r.id } })}>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 12, opacity: r.active ? 1 : 0.55 }}>
                  <CatIcon icon={sched ? "event_repeat" : round ? "savings" : cat?.icon} color={sched || round ? colors.primary : cat?.color} />
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontSize: 17, fontWeight: "600", color: colors.text }} numberOfLines={1}>
                      {r.name}
                    </Text>
                    <Muted style={{ fontSize: 13 }}>
                      {source} → {accountById.get(r.accountId)?.name ?? "—"}
                    </Muted>
                  </View>
                  <Switch value={r.active} onValueChange={(v) => void toggle(r, v)} trackColor={{ true: colors.primary }} accessibilityLabel={`${r.active ? t("savings.pause") : t("savings.resume")}: ${r.name}`} />
                </View>
                <Muted style={{ fontSize: 13 }}>
                  {sched && r.frequency ? `${t(`savings.freq.${r.frequency}`)} · ` : ""}
                  {describe(r)}
                </Muted>
                <View style={{ flexDirection: "row", gap: 12 }}>
                  <View style={{ flex: 1 }}>
                    <Muted style={{ fontSize: 12 }}>
                      {ended ? t("savings.ended") : !r.active ? t("savings.paused") : sched && r.nextRun !== undefined ? t("savings.nextOn", { date: short.format(r.nextRun) }) : t("savings.next")}
                    </Muted>
                    <Text style={{ fontWeight: "600", color: colors.text, fontSize: 16 }}>{money(nextSavingsAmount(r))}</Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Muted style={{ fontSize: 12 }}>
                      {t("savings.total")} · {t("savings.applied", { count: r.appliedCount })}
                      {r.pending?.length ? ` · ${t("savings.pendingCount", { count: r.pending.length })}` : ""}
                      {r.skippedCount ? ` · ${t("savings.skippedCount", { count: r.skippedCount })}` : ""}
                    </Muted>
                    <Text style={{ fontWeight: "600", color: colors.income, fontSize: 16 }}>{money(r.totalSaved)}</Text>
                  </View>
                </View>
                {r.endDate !== undefined && (
                  <View style={{ borderTopWidth: 1, borderColor: colors.border, paddingTop: 10, gap: 6 }}>
                    <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
                      <Muted style={{ fontSize: 12 }}>{ended ? t("savings.endedOn", { date: fmt.format(r.endDate) }) : t("savings.until", { date: fmt.format(r.endDate) })}</Muted>
                      {r.goal ? <Muted style={{ fontSize: 12 }}>{t("savings.goalLabel", { amount: money(r.goal) })}</Muted> : null}
                    </View>
                    {r.goal ? <Progress ratio={r.totalSaved / r.goal} color={status ? STATUS_COLOR[status] : colors.primary} /> : null}
                    {projection && !ended && (
                      <Text style={{ color: colors.text }}>
                        {t("savings.projected")}: <Text style={{ fontWeight: "700" }}>{money(projection.projected)}</Text>
                      </Text>
                    )}
                    {status && (
                      <Text style={{ color: STATUS_COLOR[status], fontWeight: "600" }}>
                        {status === "behind" || status === "tight"
                          ? t(ended ? "savings.status.missed" : `savings.status.${status}`, { amount: money(projection?.shortfall ?? 0) })
                          : t(`savings.status.${status}`)}
                      </Text>
                    )}
                    {!ended && projection?.suggested !== undefined && projection.suggested > 0 && (
                      <Muted style={{ fontSize: 12 }}>{t(r.mode === "fixed" ? "savings.suggestFixed" : "savings.suggestStep", { amount: money(projection.suggested) })}</Muted>
                    )}
                  </View>
                )}
              </Card>
            );
          })
        )}
      </Screen>
    </>
  );
}
