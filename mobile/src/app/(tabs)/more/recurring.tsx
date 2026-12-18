import { router, Stack } from "expo-router";
import { Switch, View } from "react-native";
import { Text } from "../../../hiddenText";
import { recurringRepo } from "@core/services/finance";
import type { RecurringRule } from "@core/types/finance";
import { useFinance } from "../../../finance";
import { db } from "../../../lib/firebase";
import { txColor, txSign, AccountLine } from "../../../rows";
import { colors } from "../../../theme";
import { findBrand, SUBSCRIPTIONS } from "@core/brands";
import { formatMoney } from "@core/utils/money";
import { BrandIcon, Card, CatIcon, Empty, ListCard, Row, Screen, showSaveError, HeaderButton } from "../../../ui";

export default function Recurring() {
  const { uid, recurring, categoryById, accountById, money, t, locale } = useFinance();
  const fmt = new Intl.DateTimeFormat(locale, { day: "numeric", month: "short", year: "numeric" });
  const label = (r: RecurringRule) =>
    r.note || (r.type === "transfer" ? t("type.transfer") : (categoryById.get(r.categoryId ?? "")?.name ?? t(`type.${r.type}`)));
  return (
    <>
      <Stack.Screen options={{ title: t("nav.recurring"), headerRight: () => <HeaderButton icon="add" label={t("recurring.new")} onPress={() => router.push("/recurring-form")} /> }} />
      <Screen>
        {recurring.length === 0 ? (
          <Card>
            <Empty icon="event-repeat" title={t("recurring.emptyTitle")} desc={t("recurring.emptyDesc")} />
          </Card>
        ) : (
          <ListCard>
            {recurring.map((r, i) => {
              const cat = r.categoryId ? categoryById.get(r.categoryId) : undefined;
              return (
                <Row
                  key={r.id}
                  last={i === recurring.length - 1}
                  dim={!r.active}
                  onPress={() => router.push({ pathname: "/recurring-form", params: { id: r.id } })}
                  left={
                    findBrand(SUBSCRIPTIONS, r.note) ? (
                      <BrandIcon brand={findBrand(SUBSCRIPTIONS, r.note)!} />
                    ) : (
                      <CatIcon icon={r.type === "transfer" ? "swap_horiz" : cat?.icon} color={r.type === "transfer" ? colors.transfer : cat?.color} />
                    )
                  }
                  title={label(r)}
                  subtitle={
                    <AccountLine account={accountById.get(r.accountId)}>
                      {`${t(`recurring.${r.frequency}`)} · ${r.active ? t("recurring.next", { date: fmt.format(r.nextRun) }) : t("recurring.paused")} · ${accountById.get(r.accountId)?.name ?? "—"}`}
                    </AccountLine>
                  }
                  right={
                    <View style={{ alignItems: "flex-end", gap: 4 }}>
                      <Text style={{ color: txColor(r), fontWeight: "600" }}>
                        {txSign(r)}
                        {money(r.amount)}
                      </Text>
                      {r.original && <Text style={{ color: colors.muted, fontSize: 12 }}>{formatMoney(r.original.amount, r.original.currency, locale)}</Text>}
                      <Switch
                        value={r.active}
                        onValueChange={(active) => recurringRepo.update(db, uid, r.id, { active }).catch((e) => showSaveError(e, t))}
                        trackColor={{ true: colors.primary }}
                        style={{ transform: [{ scale: 0.8 }] }}
                        accessibilityLabel={`${r.active ? t("recurring.pause") : t("recurring.resume")}: ${label(r)}`}
                      />
                    </View>
                  }
                />
              );
            })}
          </ListCard>
        )}
      </Screen>
    </>
  );
}
