import { router, Stack, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { KeyboardAvoidingView } from "react-native";
import { budgetsRepo } from "@core/services/finance";
import { amountInput, toMinorUnits } from "@core/utils/money";
import { useFinance } from "../finance";
import { db } from "../lib/firebase";
import { AmountField, Button, confirm, Screen, SelectField, showSaveError, SwitchRow } from "../ui";

/** Nuevo / editar presupuesto mensual por categoría principal de gasto. */
export default function BudgetForm() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { uid, budgets, categoryTree, categoryById, numLocale, t } = useFinance();
  const editing = id ? budgets.find((b) => b.id === id) : undefined;
  const used = new Set(budgets.filter((b) => b.id !== editing?.id).map((b) => b.categoryId));
  const options = categoryTree
    .filter((n) => n.category.kind === "expense" && !used.has(n.category.id))
    .map(({ category: c }) => ({ value: c.id, label: c.name, icon: c.icon, color: c.color }));
  const [categoryId, setCategoryId] = useState(editing?.categoryId ?? options[0]?.value ?? "");
  const [amount, setAmount] = useState(editing ? amountInput(editing.amount, numLocale) : "");
  const [err, setErr] = useState<{ cat?: string; amount?: string }>({});
  const [saving, setSaving] = useState(false);
  const [rollover, setRollover] = useState(editing?.rollover ?? false);
  const [separate, setSeparate] = useState(editing?.separate ?? false);

  async function save() {
    let minor: number | undefined;
    let amountErr: string | undefined;
    try {
      minor = toMinorUnits(amount, numLocale);
      if (minor <= 0) amountErr = t("tx.positiveAmount");
    } catch {
      amountErr = amount.trim() ? t("tx.invalidAmount") : t("common.required");
    }
    const errs = { cat: categoryId ? undefined : t("common.required"), amount: amountErr };
    setErr(errs);
    if (errs.cat || errs.amount || minor === undefined) return;
    setSaving(true);
    try {
      if (editing) await budgetsRepo.update(db, uid, editing.id, { categoryId, amount: minor, rollover, separate });
      else await budgetsRepo.create(db, uid, { categoryId, amount: minor, rollover, separate });
      router.back();
    } catch (e) {
      showSaveError(e, t);
    } finally {
      setSaving(false);
    }
  }

  return (
    <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
      <Stack.Screen options={{ title: editing ? t("budgets.edit") : t("budgets.new") }} />
      <Screen>
        <SelectField label={t("tx.category")} value={categoryId} onChange={setCategoryId} options={options} error={err.cat} searchable />
        <AmountField label={t("budgets.limit")} value={amount} onChangeText={setAmount} autoFocus={!editing} error={err.amount} />
        <SwitchRow label={t("budgets.rollover")} help={t("budgets.rolloverHelp")} value={rollover} onChange={setRollover} />
        <SwitchRow label={t("budgets.separate")} help={t("budgets.separateHelp")} value={separate} onChange={setSeparate} />
        <Button label={saving ? t("common.saving") : t("common.save")} onPress={save} disabled={saving} />
        {editing && (
          <Button
            kind="danger"
            icon="delete-outline"
            label={t("common.delete")}
            onPress={() =>
              confirm(t("common.delete"), t("common.confirmDelete", { name: categoryById.get(editing.categoryId)?.name ?? "" }), t("common.delete"), async () => {
                try {
                  await budgetsRepo.remove(db, uid, editing.id);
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
