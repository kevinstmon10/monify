import { router, Stack, useLocalSearchParams } from "expo-router";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useEffect, useMemo, useState } from "react";
import { View } from "react-native";
import { Text } from "../../../hiddenText";
import { savingsRepo } from "@core/services/finance";
import type { SavingsRule } from "@core/types/finance";
import { categoryWithChildren } from "@core/utils/categories";
import { isScheduled, projectSavings, rollForward, savingsAnchor, upcomingSavings } from "@core/utils/savings";
import { useFinance } from "../../../finance";
import { db } from "../../../lib/firebase";
import { TxRow } from "../../../rows";
import { isEnded, Pill, STATUS_COLOR, useSavingsText } from "../../../savingsUi";
import { colors } from "../../../theme";
import { Confetti } from "../../../motion";
import { Big, Card, Empty, HeaderButton, Icon, KV, ListCard, Muted, Progress, Screen, SectionHeader, showSaveError, SwitchRow } from "../../../ui";

const HISTORY_ROWS = 10;

/** Detalle de un ahorro automático: lo que lleva, lo que sigue, cómo va la meta y su historial. */
export default function SavingsDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { uid, savings, categories, transactions, recurring, money, t, locale } = useFinance();
  const text = useSavingsText();
  const r = savings.find((x) => x.id === id);
  const history = useMemo(() => transactions.filter((x) => x.savingsRuleId === id).sort((a, b) => b.date - a.date), [transactions, id]);
  // Confeti la primera vez que se ve la meta cumplida (se recuerda en el teléfono).
  const reached = !!r?.goal && r.totalSaved >= r.goal;
  const [party, setParty] = useState(false);
  useEffect(() => {
    if (!reached || !id) return;
    const k = `monify.goalParty.${id}`;
    AsyncStorage.getItem(k)
      .then((v) => {
        if (v) return;
        setParty(true);
        return AsyncStorage.setItem(k, "1");
      })
      .catch(() => {});
  }, [reached, id]);

  if (!r) return <Screen><Empty icon="savings" title={t("savings.emptyTitle")} /></Screen>;

  const fmt = new Intl.DateTimeFormat(locale, { day: "numeric", month: "short", year: "numeric" });
  const ended = isEnded(r);
  const projection = r.endDate !== undefined ? projectSavings(r, transactions, recurring, categoryWithChildren(r.categoryId, categories)) : null;
  const status = projection?.status;
  const next = r.active && !ended ? upcomingSavings([r], undefined, 3) : [];
  const pct = r.goal ? Math.min(100, Math.round((r.totalSaved / r.goal) * 100)) : 0;

  return (
    <>
      <Stack.Screen
        options={{
          title: r.name,
          headerLargeTitle: false,
          headerRight: () => <HeaderButton icon="edit" label={t("common.edit")} onPress={() => router.push({ pathname: "/savings-form", params: { id: r.id } })} />,
        }}
      />
      <Screen>
        <Card>
          <Muted>{t("savings.total")}</Muted>
          <Big color={colors.income}>{money(r.totalSaved)}</Big>
          <Muted style={{ fontSize: 13 }}>
            {t("savings.applied", { count: r.appliedCount })}
            {r.skippedCount ? ` · ${t("savings.skippedCount", { count: r.skippedCount })}` : ""}
          </Muted>
          {r.goal ? (
            <View style={{ gap: 6, marginTop: 4 }}>
              <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
                <Muted style={{ fontSize: 13 }}>{t("savings.goalLabel", { amount: money(r.goal) })}</Muted>
                <Text style={{ fontSize: 13, fontWeight: "600", color: colors.text }}>{pct}%</Text>
              </View>
              <Progress ratio={r.totalSaved / r.goal} color={status ? STATUS_COLOR[status] : colors.primary} />
            </View>
          ) : null}
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 4 }}>
            {ended ? <Pill icon="flag" label={t("savings.ended")} /> : !r.active ? <Pill icon="pause" label={t("savings.paused")} color={colors.warning} /> : null}
            <Pill label={text.how(r)} />
            <Pill label={text.describe(r)} />
          </View>
        </Card>

        {/* La pausa vive aquí y no en la lista: así no se cambia sin querer al desplazarse. */}
        {!ended && (
          <Card>
            <SwitchRow label={t("savings.autoOn")} help={r.active ? text.route(r) : t("savings.pausedHelp")} value={r.active} onChange={(v) => void toggle(uid, r, v, t)} />
          </Card>
        )}

        {next.length > 0 && (
          <View style={{ gap: 8 }}>
            <SectionHeader title={t("savings.upcoming")} />
            <Card>
              {next.map((u) => (
                <KV key={u.n} k={u.date !== undefined ? fmt.format(u.date) : t("savings.onDeposit")} v={money(u.amount)} />
              ))}
            </Card>
          </View>
        )}

        {r.endDate !== undefined && (
          <View style={{ gap: 8 }}>
            <SectionHeader title={t("savings.plan")} />
            <Card>
              <KV k={ended ? t("savings.ended") : t("savings.endDate")} v={fmt.format(r.endDate)} />
              {projection && !ended && <KV k={t("savings.projected")} v={money(projection.projected)} />}
              {status && (
                <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                  <Icon name={status === "behind" ? "error-outline" : status === "tight" ? "warning-amber" : "check-circle-outline"} size={18} color={STATUS_COLOR[status]} />
                  <Text style={{ flex: 1, color: STATUS_COLOR[status], fontWeight: "600" }}>
                    {status === "behind" || status === "tight"
                      ? t(ended ? "savings.status.missed" : `savings.status.${status}`, { amount: money(projection?.shortfall ?? 0) })
                      : t(`savings.status.${status}`)}
                  </Text>
                </View>
              )}
              {!ended && projection?.suggested !== undefined && projection.suggested > 0 && (
                <Muted style={{ fontSize: 13 }}>{t(r.mode === "fixed" ? "savings.suggestFixed" : "savings.suggestStep", { amount: money(projection.suggested) })}</Muted>
              )}
            </Card>
          </View>
        )}

        <View style={{ gap: 8 }}>
          <SectionHeader title={t("savings.history")} />
          {history.length === 0 ? (
            <Card>
              <Muted>{t("savings.noHistory")}</Muted>
            </Card>
          ) : (
            <ListCard>
              {history.slice(0, HISTORY_ROWS).map((tx, i, list) => (
                <TxRow key={tx.id} tx={tx} last={i === list.length - 1} />
              ))}
            </ListCard>
          )}
        </View>
      </Screen>
      <Confetti run={party} />
    </>
  );
}

function toggle(uid: string, r: SavingsRule, active: boolean, t: Parameters<typeof showSaveError>[1]) {
  const now = Date.now();
  return savingsRepo
    .update(db, uid, r.id, {
      active,
      // Al reanudar no se aparta lo que ocurrió durante la pausa.
      ...(active ? (isScheduled(r) && r.frequency && r.nextRun !== undefined ? { nextRun: rollForward(r.nextRun, r.frequency, now, savingsAnchor(r)) } : { cursor: now }) : {}),
    })
    .catch((e) => showSaveError(e, t));
}
