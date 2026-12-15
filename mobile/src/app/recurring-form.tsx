import { router, Stack, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { KeyboardAvoidingView } from "react-native";
import { DEFAULT_ACCOUNT_ID } from "@core/defaults";
import { recurringRepo } from "@core/services/finance";
import type { Frequency } from "@core/types/finance";
import { flattenTree } from "@core/utils/categories";
import { addMonths } from "@core/utils/dates";
import { draftFrom, draftToData, emptyDraft, validateDraft, type MovementErrors } from "@core/utils/movement";
import { useFinance } from "../finance";
import { db } from "../lib/firebase";
import { Button, Chips, confirm, DateField, Field, Help, Label, Screen, SelectField, showSaveError } from "../ui";

const FREQS: Frequency[] = ["weekly", "monthly", "yearly"];

/** Nuevo / editar movimiento recurrente. */
export default function RecurringForm() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { uid, recurring, accounts, categoryTree, numLocale, t } = useFinance();
  const editing = id ? recurring.find((r) => r.id === id) : undefined;
  const own = accounts.filter((a) => !a.archived && !a.sharedId);
  const defaultAcc = own.find((a) => a.id === DEFAULT_ACCOUNT_ID)?.id ?? own[0]?.id ?? "";
  const [draft, setDraft] = useState(() => (editing ? draftFrom(editing, numLocale) : emptyDraft(defaultAcc)));
  const [frequency, setFrequency] = useState<Frequency>(editing?.frequency ?? "monthly");
  const [nextRun, setNextRun] = useState(() => editing?.nextRun ?? new Date(new Date(addMonths(Date.now(), 1)).setHours(12, 0, 0, 0)).getTime());
  const [errors, setErrors] = useState<MovementErrors>({});
  const [saving, setSaving] = useState(false);
  const set = (patch: Partial<typeof draft>) => setDraft((d) => ({ ...d, ...patch }));
  const accOptions = own.map((a) => ({ value: a.id, label: a.name }));

  async function save() {
    const { errors: errs, minor } = validateDraft(draft, t, numLocale);
    setErrors(errs);
    if (Object.keys(errs).length || minor === undefined) return;
    setSaving(true);
    try {
      const data = { ...draftToData(draft, minor), frequency, nextRun, anchorDay: new Date(nextRun).getDate() };
      if (editing)
        await recurringRepo.update(db, uid, editing.id, { ...data, toAccountId: data.toAccountId ?? null, categoryId: data.categoryId ?? null, note: data.note ?? null });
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
        <Field label={t("tx.amount")} value={draft.amount} onChangeText={(amount) => set({ amount })} keyboardType="decimal-pad" placeholder="0.00" error={errors.amount} />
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
