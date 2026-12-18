import { router } from "expo-router";
import { View } from "react-native";
import { Text } from "./hiddenText";
import { accountBrand, findBrand, SUBSCRIPTIONS } from "@core/brands";
import type { Account, AccountType, Transaction } from "@core/types/finance";
import { formatMoney } from "@core/utils/money";
import { useFinance } from "./finance";
import { colors } from "./theme";
import { BrandIcon, CatIcon, Row, type SelectOption } from "./ui";

/** Icono (Material) de cada tipo de cuenta. */
export const ACCOUNT_ICON: Record<AccountType, string> = {
  cash: "payments",
  bank: "account_balance",
  credit_card: "credit_card",
  loan: "request_quote",
  savings: "savings",
  investment: "trending_up",
  other: "account_balance_wallet",
};

type AccountLook = Pick<Account, "type" | "name" | "bank" | "sharedId">;

/** Icono de una cuenta: el logo de su banco o, si no tiene, el de su tipo (o "compartida"). */
export function AccountIcon({ account, size = 40 }: { account: AccountLook; size?: number }) {
  const brand = account.sharedId ? undefined : accountBrand(account);
  if (brand) return <BrandIcon brand={brand} size={size} />;
  return <CatIcon icon={account.sharedId ? "group" : ACCOUNT_ICON[account.type]} color={account.sharedId ? colors.transfer : colors.primary} size={size} />;
}

/** Opción de cuenta para un selector, con su icono. */
export function accountOption(a: Account, hint?: string): SelectOption {
  const brand = a.sharedId ? undefined : accountBrand(a);
  return { value: a.id, label: a.name, hint, ...(brand ? { brand } : { icon: a.sharedId ? "group" : ACCOUNT_ICON[a.type], color: String(a.sharedId ? colors.transfer : colors.primary) }) };
}

/** Subtítulo de una fila que menciona una cuenta: el icono de la cuenta delante del texto. */
export function AccountLine({ account, children }: { account?: AccountLook; children: string }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 5, marginTop: 2 }}>
      {account && <AccountIcon account={account} size={16} />}
      <Text style={{ fontSize: 13, color: colors.muted, flexShrink: 1 }} numberOfLines={2}>
        {children}
      </Text>
    </View>
  );
}

export const txColor = (tx: Pick<Transaction, "type">) =>
  tx.type === "expense" ? colors.expense : tx.type === "income" ? colors.income : colors.transfer;
export const txSign = (tx: Pick<Transaction, "type">) => (tx.type === "expense" ? "-" : tx.type === "income" ? "+" : "");

/** Fila de movimiento (igual que la lista de la web): toca para editarlo. */
export function TxRow({ tx, last, showDate = true }: { tx: Transaction; last?: boolean; showDate?: boolean }) {
  const { categoryById, accountById, money, t, locale, hidden } = useFinance();
  const cat = tx.categoryId ? categoryById.get(tx.categoryId) : undefined;
  const acc = accountById.get(tx.accountId)?.name ?? tx.accountName ?? "—";
  const to = tx.toAccountId ? (accountById.get(tx.toAccountId)?.name ?? tx.toAccountName ?? "—") : "";
  const catName = cat?.name ?? tx.categoryName;
  const title = tx.note || (tx.type === "transfer" ? t("type.transfer") : (catName ?? t("common.noCategory")));
  const date = new Intl.DateTimeFormat(locale, { day: "numeric", month: "short" }).format(tx.date);
  const where = tx.type === "transfer" ? t("tx.transferTo", { from: acc, to }) : [catName && tx.note ? catName : null, acc].filter(Boolean).join(" · ");
  // Gastos de un servicio conocido (Netflix, Claude…) llevan su logo en lugar del de la categoría.
  const brand = tx.type === "expense" ? findBrand(SUBSCRIPTIONS, title) : undefined;
  const tags = (tx.tags ?? []).map((g) => `#${g}`).join(" ");
  return (
    <Row
      last={last}
      onPress={() => router.push({ pathname: "/tx", params: { id: tx.id } })}
      left={
        brand ? (
          <BrandIcon brand={brand} />
        ) : (
          <CatIcon
            icon={tx.type === "transfer" ? "swap_horiz" : (cat?.icon ?? tx.categoryIcon)}
            color={tx.type === "transfer" ? colors.transfer : (cat?.color ?? tx.categoryColor)}
          />
        )
      }
      title={title}
      subtitle={
        <AccountLine account={accountById.get(tx.accountId)}>
          {[showDate ? date : null, where, tx.original && !hidden ? formatMoney(tx.original.amount, tx.original.currency, locale) : null, tags, tx.recurringId ? t("tx.recurringBadge") : null].filter(Boolean).join(" · ")}
        </AccountLine>
      }
      right={
        <Text style={{ color: txColor(tx), fontWeight: "600", fontSize: 16 }}>
          {txSign(tx)}
          {money(tx.amount)}
        </Text>
      }
    />
  );
}
