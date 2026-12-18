import { router, Stack, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { KeyboardAvoidingView } from "react-native";
import { CURRENCIES, DEFAULT_ACCOUNT_ID } from "@core/defaults";
import { recurringRepo } from "@core/services/finance";
import type { CurrencyCode, Frequency } from "@core/types/finance";
import { flattenTree } from "@core/utils/categories";
import { addMonths } from "@core/utils/dates";
import { amountInput, formatMoney, toMinorUnits } from "@core/utils/money";
import { draftFrom, draftToData, emptyDraft, validateDraft, type MovementErrors } from "@core/utils/movement";
import { accountOption } from "../rows";
import { useFinance } from "../finance";
import { useRates } from "../fx";
import { colors } from "../theme";
import { CurrencyRow, parseRate, rateLabel } from "../txExtras";
import { db } from "../lib/firebase";
import { AmountField, Button, Chips, confirm, DateField, Field, Help, Label, Muted, Screen, SelectField, showSaveError } from "../ui";

const FREQS: Frequency[] = ["weekly", "monthly", "yearly"];

/** Nuevo / editar movimiento recurrente. */
export default function RecurringForm() {
  // amount/note/categoryId/accountId/nextRun: desde "Suscripciones detectadas".
  const { id, ...pre } = useLocalSearchParams<{ id?: string; amount?: string; note?: string; categoryId?: string; accountId?: string; nextRun?: string; currency?: string }>();
  const { uid, recurring, accounts, categoryTree, categoryById, currency: base, locale, numLocale, t } = useFinance();
  const editing = id ? recurring.find((r) => r.id === id) : undefined;
  const own = accounts.filter((a) => !a.archived && !a.sharedId);
  const defaultAcc = own.find((a) => a.id === DEFAULT_ACCOUNT_ID)?.id ?? own[0]?.id ?? "";
  const [draft, setDraft] = useState(() => {
    if (editing) return { ...draftFrom(editing, numLocale), ...(editing.original ? { amount: amountInput(editing.original.amount, numLocale) } : {}) };
    const d = emptyDraft(own.some((a) => a.id === pre.accountId) ? pre.accountId! : defaultAcc);
    if (pre.amount && Number(pre.amount) > 0) d.amount = amountInput(Number(pre.amount), numLocale);
    if (pre.note) d.note = pre.note.slice(0, 140);
    if (pre.categoryId && categoryById.get(pre.categoryId)?.kind === "expense") d.categoryId = pre.categoryId;
    return d;
  });
  const [frequency, setFrequency] = useState<Frequency>(editing?.frequency ?? "monthly");
  const [nextRun, setNextRun] = useState(() => editing?.nextRun ?? (Number(pre.nextRun) > Date.now() ? Number(pre.nextRun) : undefined) ?? new Date(new Date(addMonths(Date.now(), 1)).setHours(12, 0, 0, 0)).getTime());
  // Otra moneda: el monto se escribe en ella y se guarda convertido con el tipo que fije el usuario.
  const [cur, setCur] = useState<CurrencyCode>(() => editing?.original?.currency ?? (!editing && CURRENCIES.includes(pre.currency as CurrencyCode) ? (pre.currency as CurrencyCode) : base));
  const [rateEdit, setRateEdit] = useState<string | null>(() => (editing?.original ? rateLabel(editing.original.rate) : null));
  const fx = useRates(base, cur !== base);
  const fetched = cur !== base ? fx.rates?.rates[cur] : undefined;
  const rateText = rateEdit ?? (fetched ? rateLabel(fetched) : "");
  const perUnit = cur === base ? 1 : parseRate(rateText);
  const [formError, setFormError] = useState("");
  const [errors, setErrors] = useState<MovementErrors>({});
  const [saving, setSaving] = useState(false);
  const set = (patch: Partial<typeof draft>) => setDraft((d) => ({ ...d, ...patch }));
  const parseAmount = (v: string) => {
    try {
      return toMinorUnits(v, numLocale);
    } catch {
      return 0;
    }
  };
  const accOptions = own.map((a) => accountOption(a));

  async function save() {
    const { errors: errs, minor } = validateDraft(draft, t, numLocale);
    setErrors(errs);
    if (Object.keys(errs).length || minor === undefined) return;
    setFormError("");
    if (cur !== base && !(perUnit > 0)) return setFormError(t("fx.needRate", { cur }));
    const original = cur === base ? undefined : { amount: minor, currency: cur, rate: 1 / perUnit };
    setSaving(true);
    try {
      const data = { ...draftToData(draft, cur === base ? minor : Math.round(minor * perUnit)), frequency, nextRun, anchorDay: new Date(nextRun).getDate() };
      if (editing)
        await recurringRepo.update(db, uid, editing.id, { ...data, toAccountId: data.toAccountId ?? null, categoryId: data.categoryId ?? null, note: data.note ?? null, original: original ?? null });
      else if (original) await recurringRepo.create(db, uid, { ...data, original, active: true });
      else await recurringRepo.create(db, uid, { ...data, active: true });
      router.back();
    } catch (e) {
      showSaveError(e, t);
    } finally {
      setSaving(false);
    }
  }

  return (
    <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
      <Stack.Screen options={{ title: editing ? t("recurring.edit") : t("recurring.new") }} />
      <Screen>
        <Chips items={(["expense", "income", "transfer"] as const).map((v) => ({ value: v, label: t(`type.${v}`) }))} value={draft.type} onChange={(type) => set({ type, categoryId: "" })} />
        <AmountField label={t("tx.amount")} value={draft.amount} onChangeText={(amount) => set({ amount })} keyboardType="decimal-pad" placeholder="0.00" error={errors.amount} />
        <CurrencyRow
          t={t}
          base={base}
          value={cur}
          onChange={(c) => {
            setCur(c);
            setRateEdit(editing?.original?.currency === c ? rateLabel(editing.original.rate) : null);
          }}
          rateText={rateText}
          onRateText={setRateEdit}
          converted={cur !== base && perUnit > 0 && draft.amount ? formatMoney(Math.round(parseAmount(draft.amount) * perUnit), base, locale) : undefined}
          loading={fx.loading}
          missing={cur !== base && !fx.loading && !fetched && rateEdit === null}
        />
        {cur !== base && <Help>{t("recurring.fxHelp")}</Help>}
        <SelectField label={draft.type === "transfer" ? t("tx.fromAccount") : t("tx.account")} value={draft.accountId} onChange={(accountId) => set({ accountId })} options={accOptions} error={errors.accountId} />
        {draft.type === "transfer" ? (
          <SelectField label={t("tx.toAccount")} value={draft.toAccountId} onChange={(toAccountId) => set({ toAccountId })} options={accOptions.filter((a) => a.value !== draft.accountId)} error={errors.toAccountId} />
        ) : (
          <SelectField
            label={t("tx.category")}
            value={draft.categoryId}
            onChange={(categoryId) => set({ categoryId })}
            noneLabel={t("common.noCategory")}
            searchable
            options={flattenTree(categoryTree.filter((n) => n.category.kind === draft.type)).map(({ category: c, depth }) => ({ value: c.id, label: c.name, depth, icon: c.icon, color: c.color }))}
          />
        )}
        <Field label={t("tx.description")} value={draft.note} onChangeText={(note) => set({ note })} placeholder={t("common.optional")} />
        <Label>{t("recurring.frequency")}</Label>
        <Chips items={FREQS.map((f) => ({ value: f, label: t(`recurring.${f}`) }))} value={frequency} onChange={setFrequency} />
        <DateField label={t("recurring.nextRun")} value={nextRun} onChange={setNextRun} />
        <Help>{t("recurring.help")}</Help>
        {formError ? <Muted style={{ color: colors.expense }}>{formError}</Muted> : null}
        <Button label={saving ? t("common.saving") : t("common.save")} onPress={save} disabled={saving} />
        {editing && (
          <Button
            kind="danger"
            icon="delete-outline"
            label={t("common.delete")}
            onPress={() =>
              confirm(t("common.delete"), t("common.confirmDelete", { name: editing.note || t(`type.${editing.type}`) }), t("common.delete"), async () => {
                try {
                  await recurringRepo.remove(db, uid, editing.id);
                  router.back();
                } catch (e) {
                  showSaveError(e, t);
                }
              }, t("common.cancel"))
            }
          />
        )}
      </Screen>
    </KeyboardAvoidingView>
  );
}
