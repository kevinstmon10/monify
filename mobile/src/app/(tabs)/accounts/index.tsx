import { router, Stack } from "expo-router";
import { useMemo, useState } from "react";
import { Animated, Pressable, View } from "react-native";
import { Text } from "../../../hiddenText";
import { accountsRepo } from "@core/services/finance";
import type { Account } from "@core/types/finance";
import { monthlyYield } from "@core/utils/cushion";
import { isDebtAccount, nextPayment } from "@core/utils/debts";
import { accountBalances, accountInUse } from "@core/utils/money";
import { CardsSkeleton } from "../../../skeleton";
import { useFinance } from "../../../finance";
import { Appear, CardShine, CountUp, TiltPress, useFill } from "../../../motion";
import { db } from "../../../lib/firebase";
import { accountBrand } from "@core/brands";
import { ACCOUNT_ICON } from "../../../rows";
import { colors, hex, signColor } from "../../../theme";
import { actionSheet, BrandIcon, Button, Card, confirm, Empty, Icon, type IconName, Muted, Screen, SectionHeader, showSaveError, Stat, HeaderButton } from "../../../ui";

const NETWORK_NAME = { visa: "Visa", mastercard: "Mastercard", amex: "American Express" } as const;

/** Marca de la red dibujada con formas y texto (sin logotipos con licencia). */
function NetworkMark({ network, color }: { network: NonNullable<Account["cardNetwork"]>; color: string }) {
  if (network === "mastercard")
    return (
      <View style={{ flexDirection: "row" }}>
        <View style={{ width: 26, height: 26, borderRadius: 13, backgroundColor: "#EB001B" }} />
        <View style={{ width: 26, height: 26, borderRadius: 13, backgroundColor: "#F79E1B", marginLeft: -10, opacity: 0.9 }} />
      </View>
    );
  return (
    <Text style={{ color, fontSize: network === "visa" ? 22 : 15, fontWeight: "900", fontStyle: network === "visa" ? "italic" : "normal", letterSpacing: network === "visa" ? 0.5 : 1 }}>
      {network === "visa" ? "VISA" : "AMEX"}
    </Text>
  );
}

const CARD_BG: Record<Account["type"], string> = {
  cash: "#065F46",
  bank: "#1E3A8A",
  credit_card: "#1F2937",
  loan: "#7C2D12",
  savings: "#115E59",
  investment: "#4C1D95",
  other: "#334155",
};


export default function Accounts() {
  const { uid, accounts, transactions, recurring, savings, sharedAccounts, money, t, locale, loading } = useFinance();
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
    const pay = nextPayment(a, bal, transactions);
    const shareInfo = a.sharedId ? sharedAccounts.find((s) => s.id === a.sharedId) : undefined;
    const brand = a.sharedId ? undefined : accountBrand(a);
    const others = shareInfo ? Object.entries(shareInfo.memberNames).filter(([id]) => id !== uid).map(([, n]) => n) : [];
    const sub = a.sharedId
      ? others.length
        ? t("shared.with", { names: others.join(", ") })
        : shareInfo?.invites.length
          ? t("shared.waiting", { n: shareInfo.invites.length })
          : t("shared.alone")
      : `${brand?.name ?? t(`accounts.type.${a.type}`)}${pay ? ` · ${pay.overdue ? t("debts.overdue") : t("debts.payAmountBy", { amount: money(pay.amount), date: dayFmt.format(pay.date) })}` : ""}${!isDebtAccount(a) && a.interestRate ? ` · ${t("accounts.yieldShort", { rate: a.interestRate })}` : ""}`;
    // Fondo de la marca del banco; sin marca, un tono oscuro por tipo (texto blanco a más de 7:1).
    const bg = brand?.color ?? (a.sharedId ? "#4C1D95" : CARD_BG[a.type]);
    const fg = brand?.fg ?? "#FFFFFF";
    // Tarjeta oscura (texto blanco): verde/rojo muy claros; tarjeta clara (texto oscuro): los del tema claro.
    const up = fg === "#FFFFFF" ? "#BBF7D0" : hex("income", false);
    const down = fg === "#FFFFFF" ? "#FECACA" : hex("expense", false);
    const limit = a.type === "credit_card" && a.creditLimit ? a.creditLimit : 0;
    return (
      <Appear key={a.id} index={i}>
      <TiltPress
        accessibilityRole="button"
        accessibilityLabel={[a.name, a.cardNetwork && NETWORK_NAME[a.cardNetwork], a.cardLast4 && t("accounts.endingIn", { digits: a.cardLast4 }), money(bal), sub].filter(Boolean).join(", ")}
        onPress={() => (a.sharedId ? router.push({ pathname: "/shared-manage", params: { id: a.sharedId } }) : menu(a))}
        style={{
          aspectRatio: 1.75,
          borderRadius: 20,
          padding: 20,
          backgroundColor: bg,
          overflow: "hidden",
          justifyContent: "space-between",
          opacity: a.archived ? 0.55 : 1,
          shadowColor: "#000",
          shadowOpacity: 0.18,
          shadowRadius: 10,
          shadowOffset: { width: 0, height: 4 },
        }}
      >
        {/* Velo oscuro sobre colores de marca claros (rojo Santander…): el texto chico pasa de 4.5:1. */}
        {brand && !brand.fg ? <View pointerEvents="none" style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, backgroundColor: "rgba(0,0,0,0.14)" }} /> : null}
        {/* Brillo decorativo, como el de una tarjeta física. */}
        <View pointerEvents="none" style={{ position: "absolute", width: 260, height: 260, borderRadius: 130, right: -90, top: -120, backgroundColor: "rgba(255,255,255,0.10)" }} />
        <View pointerEvents="none" style={{ position: "absolute", width: 200, height: 200, borderRadius: 100, right: 20, bottom: -140, backgroundColor: "rgba(255,255,255,0.06)" }} />
        <CardShine index={i} />
        <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
          {brand ? <BrandIcon brand={brand} size={36} /> : <Icon name={(a.sharedId ? "group" : ACCOUNT_ICON[a.type].replace(/_/g, "-")) as IconName} size={30} color={fg} />}
          <Text style={{ flex: 1, color: fg, fontSize: 17, fontWeight: "700" }} numberOfLines={1}>
            {a.name}
          </Text>
          {a.cardNetwork ? <NetworkMark network={a.cardNetwork} color={fg} /> : null}
        </View>
        <View style={{ gap: 6 }}>
          {/* Sin fondo: verde y rojo muy claros (contraste de texto grande sobre colores de banco oscuros y vivos)
              y una flecha, para no depender solo del color. */}
          <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
            {bal !== 0 && <Icon name={bal > 0 ? "trending-up" : "trending-down"} size={26} color={bal > 0 ? up : down} />}
            <CountUp value={bal} format={money} style={{ flexShrink: 1, color: bal > 0 ? up : bal < 0 ? down : fg, fontSize: 30, fontWeight: "700", letterSpacing: -0.5, fontVariant: ["tabular-nums"], textShadowColor: "rgba(0,0,0,0.25)", textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 3 }} numberOfLines={1} adjustsFontSizeToFit />
          </View>
          {a.cardLast4 ? (
            <Text style={{ color: fg, opacity: 0.9, fontSize: 16, fontWeight: "600", letterSpacing: 2, fontVariant: ["tabular-nums"] }}>
              •••• •••• •••• {a.cardLast4}
            </Text>
          ) : null}
          {limit ? (
            <LimitBar ratio={Math.min(1, owed / limit)} color={fg} />
          ) : null}
          <Text style={{ color: fg, opacity: 0.9, fontSize: 13 }} numberOfLines={2}>
            {limit ? `${sub} · ${t("debts.available", { amount: money(Math.max(0, limit + bal)), limit: money(limit) })}` : sub}
          </Text>
        </View>
      </TiltPress>
      </Appear>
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
      <Screen refreshable>
        {loading ? <CardsSkeleton label={t("common.loading")} /> : <>
        <Card>
          <Muted>{t("accounts.total")}</Muted>
          <CountUp value={total} format={money} style={{ fontSize: 30, fontWeight: "700", letterSpacing: -0.5, color: signColor(total), fontVariant: ["tabular-nums"] }} />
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
                <SectionHeader title={g.title} right={<Text style={{ fontSize: 13, fontWeight: "600", color: signColor(sum(g.list)), fontVariant: ["tabular-nums"] }}>{money(sum(g.list))}</Text>} />
                <View style={{ gap: 12 }}>{g.list.map(row)}</View>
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
            <View style={{ gap: 12 }}>{shared.map(row)}</View>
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
            {showArchived && <View style={{ gap: 12 }}>{archived.map(row)}</View>}
          </>
        )}
        </>}
      </Screen>
    </>
  );
}

/** Barra del crédito usado: se llena al aparecer. */
function LimitBar({ ratio, color }: { ratio: number; color: string }) {
  const width = useFill(ratio);
  return (
    <View style={{ height: 6, borderRadius: 3, backgroundColor: "rgba(255,255,255,0.28)", overflow: "hidden" }}>
      <Animated.View style={{ width, height: 6, borderRadius: 3, backgroundColor: color }} />
    </View>
  );
}
