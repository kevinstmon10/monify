import { router, Stack, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { KeyboardAvoidingView } from "react-native";
import { BANKS, findBrand } from "@core/brands";
import { accountsRepo } from "@core/services/finance";
import type { Account, AccountType } from "@core/types/finance";
import { isDebtAccount } from "@core/utils/debts";
import { amountInput, toMinorUnits } from "@core/utils/money";
import { useFinance } from "../finance";
import { useWalletCards } from "../prefs";
import { db } from "../lib/firebase";
import { AmountField, Button, Chips, Field, Label, Screen, SelectField, showSaveError } from "../ui";
import { ACCOUNT_ICON } from "../rows";

const TYPES: AccountType[] = ["cash", "bank", "credit_card", "loan", "savings", "investment", "other"];

/** Nueva / editar cuenta (mismas reglas que la web: tarjetas y préstamos con datos extra). */
export default function AccountForm() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { uid, accounts, currency, numLocale, t } = useFinance();
  const editing = id ? accounts.find((a) => a.id === id) : undefined;
  const [name, setName] = useState(editing?.name ?? "");
  const [type, setType] = useState<AccountType>(editing?.type ?? "bank");
  // Sin banco guardado, se propone el que se lee en el nombre ("Débito BBVA").
  const [bank, setBank] = useState(editing?.bank ?? (editing ? (findBrand(BANKS, editing.name)?.id ?? "") : ""));
  const [initial, setInitial] = useState(editing ? amountInput(editing.initialBalance, numLocale) : "0");
  const [limit, setLimit] = useState(editing?.creditLimit !== undefined ? amountInput(editing.creditLimit, numLocale) : "");
  const [walletCard, setWalletCard] = useState(editing?.walletCard ?? "");
  const [last4, setLast4] = useState(editing?.cardLast4 ?? "");
  const [network, setNetwork] = useState<"" | NonNullable<Account["cardNetwork"]>>(editing?.cardNetwork ?? "");
  const seenCards = useWalletCards().filter((c) => !accounts.some((a) => a.id !== editing?.id && a.walletCard?.trim().toLowerCase() === c.toLowerCase()));
  const [statementDay, setStatementDay] = useState(editing?.statementDay ? String(editing.statementDay) : "");
  const [dueDay, setDueDay] = useState(editing?.dueDay ? String(editing.dueDay) : "");
  const [rate, setRate] = useState(editing?.interestRate !== undefined ? String(editing.interestRate) : "");
  const [minPay, setMinPay] = useState(editing?.minPayment !== undefined ? amountInput(editing.minPayment, numLocale) : "");
  const [err, setErr] = useState<Record<string, boolean>>({});
  const [saving, setSaving] = useState(false);
  const debt = isDebtAccount({ type });
  const card = type === "credit_card";
  // Bancos, ahorro e inversión usan la misma tasa anual como rendimiento (en deudas es el interés que cobran).
  const earns = type === "bank" || type === "savings" || type === "investment";

  async function save() {
    let minor: number | undefined;
    try {
      minor = toMinorUnits(initial || "0", numLocale);
    } catch {
      minor = undefined;
    }
    const optMoney = (v: string): number | null | false => {
      if (!v.trim()) return null;
      try {
        const m = toMinorUnits(v, numLocale);
        return m >= 0 ? m : false;
      } catch {
        return false;
      }
    };
    const optDay = (v: string): number | null | false => {
      if (!v.trim()) return null;
      const n = Number(v);
      return Number.isInteger(n) && n >= 1 && n <= 31 ? n : false;
    };
    const lim = card ? optMoney(limit) : null;
    const sDay = card ? optDay(statementDay) : null;
    const dDay = debt ? optDay(dueDay) : null;
    const mp = debt ? optMoney(minPay) : null;
    const r = (debt || earns) && rate.trim() ? Number(rate.replace(",", ".")) : null;
    const errs = {
      name: !name.trim(),
      initial: minor === undefined,
      limit: lim === false,
      statementDay: sDay === false,
      dueDay: dDay === false,
      minPay: mp === false,
      rate: r !== null && !(Number.isFinite(r) && r >= 0 && r <= 1000),
      last4: type !== "cash" && last4.trim() !== "" && !/^\d{4}$/.test(last4.trim()),
    };
    setErr(errs);
    if (Object.values(errs).some(Boolean)) return;
    setSaving(true);
    try {
      const extra = { creditLimit: lim, statementDay: sDay, dueDay: dDay, interestRate: r, minPayment: mp } as Record<string, number | null>;
      const bankId = type === "cash" ? "" : bank;
      const wallet = type === "cash" ? "" : walletCard.trim().slice(0, 60);
      const digits = type === "cash" ? "" : last4.trim();
      const net = type === "cash" ? "" : network;
      const data = {
        name: name.trim(),
        type,
        ...(bankId ? { bank: bankId } : {}),
        ...(wallet ? { walletCard: wallet } : {}),
        ...(digits ? { cardLast4: digits } : {}),
        ...(net ? { cardNetwork: net } : {}),
        initialBalance: minor!,
        ...(editing ? extra : Object.fromEntries(Object.entries(extra).filter(([, v]) => v !== null))),
      };
      if (editing) await accountsRepo.update(db, uid, editing.id, { ...data, ...(!bankId && editing.bank ? { bank: null } : {}), ...(!wallet && editing.walletCard ? { walletCard: null } : {}), ...(!digits && editing.cardLast4 ? { cardLast4: null } : {}), ...(!net && editing.cardNetwork ? { cardNetwork: null } : {}) });
      else await accountsRepo.create(db, uid, { ...data, currency, archived: false });
      router.back();
    } catch (e) {
      showSaveError(e, t);
    } finally {
      setSaving(false);
    }
  }

  const dayErr = t("debts.dayInvalid");
  return (
    <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
      <Stack.Screen options={{ title: editing ? t("accounts.edit") : t("accounts.new") }} />
      <Screen>
        <Field label={t("accounts.name")} value={name} onChangeText={setName} autoFocus={!editing} error={err.name ? t("common.required") : undefined} />
        {type !== "cash" && (
          <SelectField
            label={t("accounts.bank")}
            value={bank}
            onChange={(id) => {
              setBank(id);
              const b = BANKS.find((x) => x.id === id);
              if (b && !name.trim()) setName(b.name);
            }}
            noneLabel={t("accounts.bankNone")}
            searchable
            options={BANKS.map((b) => ({ value: b.id, label: b.name, brand: b }))}
          />
        )}
        <SelectField label={t("accounts.type")} value={type} onChange={(v) => setType(v as AccountType)} options={TYPES.map((v) => ({ value: v, label: t(`accounts.type.${v}`), icon: ACCOUNT_ICON[v] }))} />
        <AmountField
          label={t("accounts.initialBalance")}
          value={initial}
          onChangeText={setInitial}
          keyboardType="numbers-and-punctuation"
          help={debt ? t("debts.initialHelp") : t("accounts.initialBalanceHelp")}
          error={err.initial ? t("tx.invalidAmount") : undefined}
        />
        {card && (
          <>
            <AmountField label={t("debts.limit")} value={limit} onChangeText={setLimit} placeholder={t("common.optional")} error={err.limit ? t("tx.invalidAmount") : undefined} />
            <Field label={t("debts.statementDay")} value={statementDay} onChangeText={setStatementDay} keyboardType="number-pad" help={t("debts.dayHelp")} error={err.statementDay ? dayErr : undefined} />
          </>
        )}
        {debt && (
          <>
            <Field label={t("debts.dueDay")} value={dueDay} onChangeText={setDueDay} keyboardType="number-pad" help={t("debts.dayHelp")} error={err.dueDay ? dayErr : undefined} />
            <Field label={`${t("debts.rate")} (%)`} value={rate} onChangeText={setRate} keyboardType="decimal-pad" help={t("debts.rateHelp")} error={err.rate ? t("tx.invalidAmount") : undefined} />
            <AmountField label={t("debts.minPayment")} value={minPay} onChangeText={setMinPay} placeholder={t("common.optional")} error={err.minPay ? t("tx.invalidAmount") : undefined} />
          </>
        )}
        {earns && (
          <Field label={t("accounts.yield")} value={rate} onChangeText={setRate} keyboardType="decimal-pad" placeholder={t("common.optional")} help={t("accounts.yieldHelp")} error={err.rate ? t("tx.invalidAmount") : undefined} />
        )}
        {(type === "bank" || type === "credit_card" || type === "other") && (
          <>
            <Field
              label={t("accounts.walletCard")}
              value={walletCard}
              onChangeText={setWalletCard}
              placeholder={t("common.optional")}
              autoCapitalize="words"
              help={t(seenCards.length ? "accounts.walletCardPick" : "accounts.walletCardHelp")}
            />
            {seenCards.length > 0 && <Chips items={seenCards.map((c) => ({ value: c, label: c }))} value={walletCard} onChange={setWalletCard} />}
            <Field
              label={t("accounts.last4")}
              value={last4}
              onChangeText={(v) => setLast4(v.replace(/\D/g, "").slice(0, 4))}
              keyboardType="number-pad"
              placeholder={t("common.optional")}
              help={t("accounts.last4Help")}
              error={err.last4 ? t("accounts.last4Invalid") : undefined}
            />
            <Label>{t("accounts.network")}</Label>
            <Chips
              items={[
                { value: "", label: t("accounts.networkNone") },
                { value: "visa", label: "Visa" },
                { value: "mastercard", label: "Mastercard" },
                { value: "amex", label: "American Express" },
              ]}
              value={network}
              onChange={setNetwork}
            />
          </>
        )}
        <Button label={saving ? t("common.saving") : t("common.save")} onPress={save} disabled={saving} />
      </Screen>
    </KeyboardAvoidingView>
  );
}
