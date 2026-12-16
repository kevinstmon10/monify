import { router, Stack } from "expo-router";
import { useState } from "react";
import { KeyboardAvoidingView } from "react-native";
import { createSharedAccount, normalizeEmail } from "@core/services/shared";
import type { AccountType } from "@core/types/finance";
import { toMinorUnits } from "@core/utils/money";
import { useFinance } from "../finance";
import { db } from "../lib/firebase";
import { ACCOUNT_ICON } from "../rows";
import { AmountField, Button, EMAIL_RE, Field, Help, Screen, SelectField, showSaveError } from "../ui";

const TYPES: AccountType[] = ["bank", "cash", "savings", "credit_card", "investment", "other"];

/** Nueva cuenta compartida con invitaciones por correo. */
export default function SharedForm() {
  const { me, currency, numLocale, t } = useFinance();
  const [name, setName] = useState("");
  const [type, setType] = useState<AccountType>("bank");
  const [initial, setInitial] = useState("0");
  const [emails, setEmails] = useState("");
  const [err, setErr] = useState<{ name?: boolean; initial?: boolean; emails?: string }>({});
  const [saving, setSaving] = useState(false);

  async function save() {
    const list = emails.split(/[,;\s]+/).map(normalizeEmail).filter(Boolean);
    const bad = list.find((e) => !EMAIL_RE.test(e));
    let minor = NaN;
    try {
      minor = toMinorUnits(initial || "0", numLocale);
    } catch {
      /* queda NaN */
    }
    const errs = {
      name: !name.trim() || undefined,
      initial: !Number.isFinite(minor) || undefined,
      emails: bad ? t("shared.badEmail", { email: bad }) : list.includes(normalizeEmail(me.email)) ? t("shared.selfEmail") : undefined,
    };
    setErr(errs);
    if (errs.name || errs.initial || errs.emails) return;
    setSaving(true);
    try {
      await createSharedAccount(db, me, { name: name.trim(), type, currency, initialBalance: minor }, list);
      router.back();
    } catch (e) {
      showSaveError(e, t);
    } finally {
      setSaving(false);
    }
  }

  return (
    <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
      <Stack.Screen options={{ title: t("shared.new") }} />
      <Screen>
        <Help>{t("shared.intro")}</Help>
        <Field label={t("accounts.name")} value={name} onChangeText={setName} placeholder={t("shared.nameHelp")} autoFocus error={err.name ? t("common.required") : undefined} />
        <SelectField label={t("accounts.type")} value={type} onChange={(v) => setType(v as AccountType)} options={TYPES.map((v) => ({ value: v, label: t(`accounts.type.${v}`), icon: ACCOUNT_ICON[v] }))} />
        <AmountField label={t("accounts.initialBalance")} value={initial} onChangeText={setInitial} keyboardType="numbers-and-punctuation" help={t("accounts.initialBalanceHelp")} error={err.initial ? t("tx.invalidAmount") : undefined} />
        <Field
          label={t("shared.inviteLabel")}
          value={emails}
          onChangeText={setEmails}
          keyboardType="email-address"
          autoCapitalize="none"
          autoCorrect={false}
          help={t("shared.inviteHelp")}
          error={err.emails}
        />
        <Button label={saving ? t("common.saving") : t("common.save")} onPress={save} disabled={saving} />
      </Screen>
    </KeyboardAvoidingView>
  );
}
