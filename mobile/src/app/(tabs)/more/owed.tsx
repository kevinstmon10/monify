import { Stack } from "expo-router";
import { useMemo } from "react";
import { Share } from "react-native";
import { Text } from "../../../hiddenText";
import { transactionsRepo } from "@core/services/finance";
import { normalizeText } from "@core/utils/filters";
import { useFinance } from "../../../finance";
import { db } from "../../../lib/firebase";
import { colors } from "../../../theme";
import { actionSheet, Big, Card, CatIcon, Empty, ListCard, Muted, Row, Screen, showSaveError, Title } from "../../../ui";

/** Quién te debe por gastos divididos; al cobrar se registra el ingreso en la misma cuenta. */
export default function Owed() {
  const { uid, transactions, money, t, locale } = useFinance();
  const fmt = new Intl.DateTimeFormat(locale, { day: "numeric", month: "short" });
  const people = useMemo(() => {
    const map = new Map<string, { name: string; total: number; items: { tx: (typeof transactions)[number]; i: number }[] }>();
    for (const tx of transactions) {
      if (tx.sharedId) continue;
      tx.split?.forEach((x, i) => {
        if (x.paidTxId) return;
        const k = normalizeText(x.name);
        const p = map.get(k) ?? { name: x.name, total: 0, items: [] };
        p.total += x.amount;
        p.items.push({ tx, i });
        map.set(k, p);
      });
    }
    return [...map.values()].sort((a, b) => b.total - a.total);
  }, [transactions]);
  const total = people.reduce((sum, p) => sum + p.total, 0);

  async function markPaid(tx: (typeof transactions)[number], i: number) {
    const share = tx.split![i];
    try {
      const paidTxId = await transactionsRepo.create(db, uid, {
        type: "income",
        amount: share.amount,
        currency: tx.currency,
        accountId: tx.accountId,
        note: t("split.paidNote", { name: share.name, what: tx.note || t("type.expense") }),
        date: new Date(new Date().setHours(12, 0, 0, 0)).getTime(),
      });
      await transactionsRepo.update(db, uid, tx.id, { split: tx.split!.map((x, k) => (k === i ? { ...x, paidTxId } : x)) });
    } catch (e) {
      showSaveError(e, t);
    }
  }

  return (
    <>
      <Stack.Screen options={{ title: t("split.title") }} />
      <Screen>
        {people.length === 0 ? (
          <Card>
            <Empty icon="call-split" title={t("split.empty")} desc={t("split.emptyDesc")} />
          </Card>
        ) : (
          <>
            <Card>
              <Muted>{t("split.totalOwed")}</Muted>
              <Big color={colors.income}>{money(total)}</Big>
            </Card>
            {people.map((p) => (
              <ListCard key={p.name}>
                <Row
                  left={<CatIcon icon="person" color={colors.primary} size={36} />}
                  title={<Title>{p.name}</Title>}
                  right={<Text style={{ fontWeight: "700", color: colors.income }}>{money(p.total)}</Text>}
                  onPress={() =>
                    void Share.share({
                      message: t("split.reminder", {
                        name: p.name,
                        amount: money(p.total),
                        what: p.items.map(({ tx }) => tx.note || t("type.expense")).join(", "),
                      }),
                    })
                  }
                  last={false}
                />
                {p.items.map(({ tx, i }, k) => (
                  <Row
                    key={`${tx.id}_${i}`}
                    last={k === p.items.length - 1}
                    title={tx.note || t("type.expense")}
                    subtitle={`${fmt.format(tx.date)} · ${t("split.ofTotal", { amount: money(tx.amount) })}`}
                    right={<Text style={{ color: colors.text }}>{money(tx.split![i].amount)}</Text>}
                    onPress={() =>
                      actionSheet(
                        `${p.name} · ${money(tx.split![i].amount)}`,
                        [{ label: t("split.markPaid"), onPress: () => void markPaid(tx, i) }],
                        t("common.cancel"),
                      )
                    }
                  />
                ))}
              </ListCard>
            ))}
            <Muted style={{ fontSize: 13 }}>{t("split.hint")}</Muted>
          </>
        )}
      </Screen>
    </>
  );
}
