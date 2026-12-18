import { Pressable, TextInput, View } from "react-native";
import { Text } from "./hiddenText";
import { CURRENCIES } from "@core/defaults";
import type { CurrencyCode } from "@core/types/finance";
import { formatAmountTyping } from "@core/utils/money";
import { useFinance } from "./finance";
import { colors } from "./theme";
import { Button, Chips, Help, Icon, Label, s, SelectField, SwitchRow } from "./ui";

/** Tipo como "1 extranjera = X principal". */
export const rateLabel = (rate: number) => {
  const x = 1 / rate;
  return x >= 1 ? x.toFixed(2) : x.toPrecision(4);
};
/** Acepta "18.25", "18,25" o "1,018.5". 0 si no es un número. */
export const parseRate = (v: string) => {
  const t = v.replace(/\s/g, "");
  const n = Number(t.includes(",") && !t.includes(".") ? t.replace(",", ".") : t.replace(/,/g, ""));
  return Number.isFinite(n) && n > 0 ? n : 0;
};

type T = ReturnType<typeof import("./finance").useFinance>["t"];

/** Moneda del monto y, si no es la principal, el tipo de cambio (editable) y el equivalente. */
export function CurrencyRow({
  t,
  base,
  value,
  onChange,
  rateText,
  onRateText,
  converted,
  loading,
  missing,
}: {
  t: T;
  base: CurrencyCode;
  value: CurrencyCode;
  onChange: (c: CurrencyCode) => void;
  rateText: string;
  onRateText: (v: string) => void;
  converted?: string;
  loading: boolean;
  missing: boolean;
}) {
  return (
    <View style={{ gap: 8 }}>
      <SelectField label={t("fx.currency")} value={value} onChange={(c) => onChange(c as CurrencyCode)} options={CURRENCIES.map((c) => ({ value: c, label: c === base ? `${c} · ${t("fx.main")}` : c }))} />
      {value !== base && (
        <>
          <Label>{t("fx.rate", { from: value, to: base })}</Label>
          <TextInput value={rateText} onChangeText={onRateText} keyboardType="decimal-pad" placeholder={loading ? t("fx.loading") : "0.00"} style={s.input} accessibilityLabel={t("fx.rate", { from: value, to: base })} />
          <Help>{missing ? t("fx.missing", { cur: value }) : converted ? t("fx.converted", { amount: converted }) : t("fx.help")}</Help>
        </>
      )}
    </View>
  );
}

export const INSTALLMENT_OPTIONS = [3, 6, 9, 12, 18, 24] as const;

/** Compra a meses sin intereses: cuántos meses y cuánto queda cada mensualidad. */
export function InstallmentsRow({ t, months, onChange, perMonth }: { t: T; months: number; onChange: (n: number) => void; perMonth?: string }) {
  return (
    <View style={{ gap: 8 }}>
      <SwitchRow label={t("msi.toggle")} help={t("msi.help")} value={months > 0} onChange={(on) => onChange(on ? 12 : 0)} />
      {months > 0 && (
        <>
          <Chips items={INSTALLMENT_OPTIONS.map((n) => ({ value: String(n), label: t("msi.months", { n }) }))} value={String(months)} onChange={(v) => onChange(Number(v))} />
          {perMonth ? <Help>{t("msi.perMonth", { n: months, amount: perMonth })}</Help> : null}
        </>
      )}
    </View>
  );
}

export interface SplitDraft {
  name: string;
  amount: string;
  paidTxId?: string;
}

/** Dividir el gasto: personas y cuánto le toca a cada una (las que ya pagaron no se editan). */
export function SplitEditor({
  t,
  value,
  onChange,
  onEqual,
  error,
}: {
  t: T;
  value: SplitDraft[];
  onChange: (v: SplitDraft[]) => void;
  onEqual: () => void;
  error?: string;
}) {
  const { numLocale } = useFinance();
  const update = (i: number, patch: Partial<SplitDraft>) => onChange(value.map((x, k) => (k === i ? { ...x, ...patch } : x)));
  return (
    <View style={{ gap: 8 }}>
      <SwitchRow label={t("split.toggle")} help={t("split.help")} value={value.length > 0} onChange={(on) => onChange(on ? [{ name: "", amount: "" }] : value.filter((x) => x.paidTxId))} />
      {value.map((x, i) => (
        <View key={i} style={{ flexDirection: "row", gap: 8, alignItems: "center" }}>
          <TextInput value={x.name} onChangeText={(name) => update(i, { name })} placeholder={t("split.name")} editable={!x.paidTxId} style={[s.input, { flex: 3 }]} accessibilityLabel={t("split.name")} />
          <TextInput value={formatAmountTyping(x.amount, numLocale)} onChangeText={(amount) => update(i, { amount: formatAmountTyping(amount, numLocale) })} placeholder="0.00" keyboardType="decimal-pad" editable={!x.paidTxId} style={[s.input, { flex: 2 }]} accessibilityLabel={t("tx.amount")} />
          {x.paidTxId ? (
            <Text style={{ color: colors.income, fontSize: 13 }}>{t("split.paid")}</Text>
          ) : (
            <Pressable accessibilityRole="button" accessibilityLabel={t("common.delete")} hitSlop={8} onPress={() => onChange(value.filter((_, k) => k !== i))}>
              <Icon name="remove-circle-outline" color={colors.expense} />
            </Pressable>
          )}
        </View>
      ))}
      {value.length > 0 && (
        <View style={{ flexDirection: "row", gap: 8 }}>
          <View style={{ flex: 1 }}>
            <Button small kind="secondary" icon="person-add-alt" label={t("split.add")} onPress={() => onChange([...value, { name: "", amount: "" }])} />
          </View>
          <View style={{ flex: 1 }}>
            <Button small kind="secondary" icon="call-split" label={t("split.equal")} onPress={onEqual} />
          </View>
        </View>
      )}
      {error ? <Text style={{ color: colors.expense, fontSize: 13 }}>{error}</Text> : null}
    </View>
  );
}
