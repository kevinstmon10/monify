import { router, Stack } from "expo-router";
import { useMemo, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { accountsRepo } from "@core/services/finance";
import type { Account } from "@core/types/finance";
import { monthlyYield } from "@core/utils/cushion";
import { isDebtAccount, nextMonthDay } from "@core/utils/debts";
import { accountBalances, accountInUse } from "@core/utils/money";
import { useFinance } from "../../../finance";
import { db } from "../../../lib/firebase";
import { ACCOUNT_ICON } from "../../../rows";
import { colors } from "../../../theme";
import { accountBrand } from "@core/brands";
import { actionSheet, Big, BrandIcon, Button, Card, CatIcon, confirm, Empty, HeaderButton, Icon, ListCard, Muted, Progress, Row, Screen, SectionHeader, showSaveError, Stat } from "../../../ui";


export default function Accounts() {
  const { uid, accounts, transactions, recurring, savings, sharedAccounts, money, t, locale } = useFinance();
  const balances = useMemo(() => accountBalances(accounts, transactions), [accounts, transactions]);
  const active = accounts.filter((a) => !a.archived && !a.sharedId);
  const archived = accounts.filter((a) => a.archived && !a.sharedId);
  const shared = accounts.filter((a) => a.sharedId);
  const total = accounts.filter((a) => !a.archived).reduce((s, a) => s + (balances[a.id] ?? 0), 0);
  const dayFmt = new Intl.DateTimeFormat(locale, { day: "numeric", month: "short" });
  const canTransfer = accounts.filter((a) => !a.archived).length >= 2;
  const cashAccounts = active.filter((a) => !isDebtAccount(a));
  const debtAccounts = active.filter(isDebtAccount);
  const sum = (list: Account[]) => list.reduce((s, a) => s + (balances[a.id] ?? 0), 0);
  // Lo que tienes y lo que debes por separado: el total neto solo esconde la deuda.
  const live = accounts.filter((a) => !a.archived).map((a) => balances[a.id] ?? 0);
  const assets = live.reduce((s, b) => s + Math.max(0, b), 0);
  const debts = live.reduce((s, b) => s + Math.max(0, -b), 0);
  const [showArchived, setShowArchived] = useState(false);
  const yieldPerMonth = monthlyYield(accounts, balances);

  function menu(a: Account) {
    const used = accountInUse(a.id, { transactions, recurring, savings });
    actionSheet(a.name, [
      { label: t("nav.transactions"), onPress: () => router.navigate({ pathname: "/movements", params: { accountId: a.id } }) },
      { label: t("common.edit"), onPress: () => router.push({ pathname: "/account-form", params: { id: a.id } }) },
      {
        label: a.archived ? t("accounts.unarchive") : t("accounts.archive"),
        onPress: () => accountsRepo.update(db, uid, a.id, { archived: !a.archived }).catch((e) => showSaveError(e, t)),
      },
      {
        label: t("common.delete"),
        destructive: true,
        onPress: () =>
          used
            ? confirm(t("common.delete"), t(used === "rules" ? "accounts.usedByRules" : "accounts.cantDelete"), t("accounts.archive"), () => void accountsRepo.update(db, uid, a.id, { archived: true }), t("common.cancel"))
            : confirm(t("common.delete"), t("common.confirmDelete", { name: a.name }), t("common.delete"), () => void accountsRepo.remove(db, uid, a.id).catch((e) => showSaveError(e, t)), t("common.cancel")),
      },
    ], t("common.cancel"));
  }

  const row = (a: Account, i: number, list: Account[]) => {
    const bal = balances[a.id] ?? 0;
    const owed = Math.max(0, -bal);
    const shareInfo = a.sharedId ? sharedAccounts.find((s) => s.id === a.sharedId) : undefined;
    const others = shareInfo ? Object.entries(shareInfo.memberNames).filter(([id]) => id !== uid).map(([, n]) => n) : [];
    const sub = a.sharedId
      ? others.length
        ? t("shared.with", { names: others.join(", ") })
        : shareInfo?.invites.length
          ? t("shared.waiting", { n: shareInfo.invites.length })
          : t("shared.alone")
      : `${t(`accounts.type.${a.type}`)}${isDebtAccount(a) && a.dueDay ? ` · ${t("debts.payBy", { date: dayFmt.format(nextMonthDay(a.dueDay)) })}` : ""}${!isDebtAccount(a) && a.interestRate ? ` · ${t("accounts.yieldShort", { rate: a.interestRate })}` : ""}`;
    return (
      <Row
        key={a.id}
        last={i === list.length - 1}
        dim={a.archived}
        onPress={() => (a.sharedId ? router.push({ pathname: "/shared-manage", params: { id: a.sharedId } }) : menu(a))}
        left={
          !a.sharedId && accountBrand(a) ? (
            <BrandIcon brand={accountBrand(a)!} />
          ) : (
            <CatIcon icon={a.sharedId ? "group" : ACCOUNT_ICON[a.type]} color={a.sharedId ? colors.transfer : colors.primary} />
          )
        }
        title={a.name}
        subtitle={
          <View style={{ gap: 4 }}>
            <Text style={{ fontSize: 13, color: colors.muted }}>{sub}</Text>
            {a.type === "credit_card" && a.creditLimit ? (
              <>
                <Progress ratio={owed / a.creditLimit} height={6} color={owed / a.creditLimit > 0.8 ? colors.expense : owed / a.creditLimit > 0.3 ? colors.warning : colors.primary} />
                <Text style={{ fontSize: 12, color: colors.muted }}>{t("debts.available", { amount: money(Math.max(0, a.creditLimit + bal)), limit: money(a.creditLimit) })}</Text>
              </>
            ) : null}
          </View>
        }
        right={<Text style={{ fontWeight: "600", fontSize: 16, color: bal < 0 ? colors.expense : colors.text, fontVariant: ["tabular-nums"] }}>{money(bal)}</Text>}
      />
    );
  };

  return (
    <>
      <Stack.Screen
        options={{
          title: t("nav.accounts"),
          headerRight: () => <HeaderButton icon="add" label={t("accounts.new")} onPress={() => router.push("/account-form")} />,
        }}
      />
      <Screen>
        <Card>
          <Muted>{t("accounts.total")}</Muted>
          <Big color={total < 0 ? colors.expense : colors.text}>{money(total)}</Big>
          {yieldPerMonth > 0 && (
            <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
              <Icon name="trending-up" size={16} color={colors.income} />
              <Muted style={{ fontSize: 13 }}>{t("accounts.yieldMonth", { amount: money(yieldPerMonth) })}</Muted>
            </View>
          )}
          {debts > 0 && (
            <View style={{ flexDirection: "row", gap: 12, marginTop: 4 }}>
              <Stat icon="account-balance-wallet" label={t("nw.assets")} value={money(assets)} color={colors.income} />
              <Stat icon="credit-card" label={t("nw.debts")} value={money(debts)} color={colors.expense} />
            </View>
          )}
          <View style={{ flexDirection: "row", gap: 8, flexWrap: "wrap", marginTop: 4 }}>
            <Button small kind="secondary" icon="swap-horiz" label={t("accounts.transfer")} disabled={!canTransfer} onPress={() => router.push({ pathname: "/tx", params: { type: "transfer" } })} />
            {debtAccounts.length > 0 && <Button small kind="secondary" icon="request-quote" label={t("debts.plan")} onPress={() => router.navigate("/more/debts")} />}
          </View>
        </Card>

        {active.length === 0 ? (
          <Card>
            <Empty icon="account-balance-wallet" title={t("accounts.emptyTitle")} desc={t("accounts.emptyDesc")} />
          </Card>
        ) : (
          // Separadas por lo que son: dinero disponible vs. lo que se debe.
          [
            { title: t("accounts.cashBanks"), list: cashAccounts },
            { title: t("accounts.cardsLoans"), list: debtAccounts },
          ]
            .filter((g) => g.list.length)
            .map((g) => (
              <View key={g.title} style={{ gap: 8 }}>
                <SectionHeader title={g.title} right={<Text style={{ fontSize: 13, fontWeight: "600", color: colors.muted, fontVariant: ["tabular-nums"] }}>{money(sum(g.list))}</Text>} />
                <ListCard>{g.list.map(row)}</ListCard>
              </View>
            ))
        )}

        <View style={{ gap: 8 }}>
          <SectionHeader
            title={t("shared.title")}
            right={
              <Pressable accessibilityRole="button" accessibilityLabel={t("shared.new")} hitSlop={8} onPress={() => router.push("/shared-form")} style={({ pressed }) => ({ minHeight: 44, minWidth: 44, alignItems: "flex-end", justifyContent: "center", opacity: pressed ? 0.5 : 1 })}>
                <Icon name="group-add" size={22} color={colors.primary} />
              </Pressable>
            }
          />
          {shared.length === 0 ? (
            <Card>
              <Muted>{t("shared.emptyDesc")}</Muted>
              <Button small kind="secondary" icon="group-add" label={t("shared.new")} onPress={() => router.push("/shared-form")} />
            </Card>
          ) : (
            <ListCard>{shared.map(row)}</ListCard>
          )}
        </View>

        {/* Las archivadas no se usan a diario: plegadas hasta que se pidan. */}
        {archived.length > 0 && (
          <>
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ expanded: showArchived }}
              onPress={() => setShowArchived((x) => !x)}
              style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", alignSelf: "center", gap: 4, minHeight: 44, paddingHorizontal: 12, opacity: pressed ? 0.5 : 1 })}
            >
              <Text style={{ color: colors.primary, fontWeight: "600" }}>{t(showArchived ? "accounts.hideArchived" : "accounts.showArchived", { n: archived.length })}</Text>
              <Icon name={showArchived ? "expand-less" : "expand-more"} size={20} color={colors.primary} />
            </Pressable>
            {showArchived && <ListCard>{archived.map(row)}</ListCard>}
          </>
        )}
      </Screen>
    </>
  );
}
