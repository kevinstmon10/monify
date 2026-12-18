import type { ColorValue } from "react-native";
import { View } from "react-native";
import { Text } from "./hiddenText";
import type { SavingsRule } from "@core/types/finance";
import { categoryPath } from "@core/utils/categories";
import { isScheduled, savingsEndExclusive } from "@core/utils/savings";
import { useFinance } from "./finance";
import { colors } from "./theme";
import type { IconName } from "./ui";
import { Icon } from "./ui";

export const isEnded = (r: SavingsRule, now = Date.now()) => {
  const end = savingsEndExclusive(r);
  return end !== undefined && now >= end;
};

export const STATUS_COLOR = { good: colors.income, done: colors.income, tight: colors.warning, behind: colors.expense } as const;

/** Textos de una regla que se repiten en la lista y en el detalle. */
export function useSavingsText() {
  const { t, money, accountById, categoryById } = useFinance();
  // Por depósito el origen es la categoría de ingreso; por calendario o redondeo, una cuenta.
  const from = (r: SavingsRule) => {
    if (isScheduled(r) || r.trigger === "roundup") return accountById.get(r.fromAccountId ?? "")?.name ?? "—";
    const cat = categoryById.get(r.categoryId);
    return cat ? categoryPath(cat, categoryById) : "—";
  };
  return {
    how: (r: SavingsRule) =>
      r.trigger === "roundup" ? t("savings.triggerRoundup") : isScheduled(r) && r.frequency ? t(`savings.freq.${r.frequency}`) : t("savings.triggerDeposit"),
    describe: (r: SavingsRule) =>
      r.mode === "fixed" ? t("savings.fixedDesc", { amount: money(r.amount) }) : t("savings.incrementalDesc", { amount: money(r.amount), step: money(r.step ?? 0) }),
    route: (r: SavingsRule) => `${from(r)} → ${accountById.get(r.accountId)?.name ?? "—"}`,
  };
}

/** Etiqueta pequeña: con icono cuando marca un estado, para no depender solo del color. */
export function Pill({ label, icon, color = colors.muted }: { label: string; icon?: IconName; color?: ColorValue }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999, backgroundColor: colors.soft }}>
      {icon && <Icon name={icon} size={14} color={color} />}
      <Text style={{ fontSize: 13, color, fontWeight: icon ? "600" : "400" }}>{label}</Text>
    </View>
  );
}
