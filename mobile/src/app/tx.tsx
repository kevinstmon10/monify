import { router, Stack, useLocalSearchParams } from "expo-router";
import { useMemo, useState } from "react";
import { Alert, KeyboardAvoidingView, View } from "react-native";
import { DEFAULT_ACCOUNT_ID } from "@core/defaults";
import { deleteReceipt, deleteTransaction, getReceipt, saveReceipt, transactionsRepo } from "@core/services/finance";
import { sharedTxRepo } from "@core/services/shared";
import type { TransactionType } from "@core/types/finance";
import { flattenTree } from "@core/utils/categories";
import { normalizeTag } from "@core/utils/filters";
import { predictCategory, trainCategoryModel } from "@core/utils/classify";
import { amountInput, formatMoney } from "@core/utils/money";
import { readReceipt } from "@core/utils/receipt";
import { draftFrom, draftToData, emptyDraft, validateDraft, type MovementErrors } from "@core/utils/movement";
import { useFinance } from "../finance";
import { db } from "../lib/firebase";
import { ReceiptField, type ReceiptChange } from "../receipt";
import { Button, Chips, confirm, DateField, Field, Muted, Screen, SelectField, showSaveError } from "../ui";

/** Nuevo / editar movimiento (port de TransactionDialogProvider de la web). */
export default function TxForm() {
  const params = useLocalSearchParams<{ id?: string; type?: TransactionType; accountId?: string }>();
  const { uid, currency, accounts, accountById, categoryById, categoryTree, transactions, numLocale, locale, me, t } = useFinance();
  const editing = params.id ? transactions.find((x) => x.id === params.id) : undefined;
  const usable = accounts.filter((a) => !a.archived || a.id === editing?.accountId || a.id === editing?.toAccountId);
  const defaultAcc = params.accountId ?? accounts.find((a) => a.id === DEFAULT_ACCOUNT_ID && !a.archived)?.id ?? usable[0]?.id ?? "";

  const [draft, setDraft] = useState(() => (editing ? draftFrom(editing, numLocale) : emptyDraft(defaultAcc, params.type ?? "expense")));
  const [date, setDate] = useState(() => editing?.date ?? new Date(new Date().setHours(12, 0, 0, 0)).getTime());
  const [tags, setTags] = useState((editing?.tags ?? []).join(", "));
  const [errors, setErrors] = useState<MovementErrors>({});
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");
  const [receipt, setReceipt] = useState<ReceiptChange>({ kind: "keep" });
  const set = (patch: Partial<typeof draft>) => setDraft((d) => ({ ...d, ...patch }));

  const catOptions = useMemo(
    () =>
      flattenTree(categoryTree.filter((n) => n.category.kind === draft.type)).map(({ category: c, depth }) => ({
        value: c.id,
        label: c.name,
        depth,
        icon: c.icon,
        color: c.color,
      })),
    [categoryTree, draft.type],
  );
  // Las más usadas de este tipo, para elegir con un toque.
  const frequent = useMemo(() => {
    const count = new Map<string, number>();
    for (const tx of transactions.slice(0, 300)) if (tx.type === draft.type && tx.categoryId) count.set(tx.categoryId, (count.get(tx.categoryId) ?? 0) + 1);
    return [...count.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6).map(([id]) => categoryById.get(id)).filter((c) => !!c);
  }, [transactions, draft.type, categoryById]);
  const accOptions = usable.map((a) => ({ value: a.id, label: a.name, hint: a.sharedId ? t("shared.badge") : undefined }));

  /**
   * Propone llenar lo que siga vacío con lo leído del ticket (la categoría sale del historial)
   * y solo lo aplica si el usuario acepta.
   */
  function fillFromReceipt(lines: string[]) {
    const { total, date: when, merchant } = readReceipt(lines);
    const patch: Partial<typeof draft> = {};
    const filled: string[] = [];
    if (total && !draft.amount.trim()) {
      patch.amount = amountInput(total, numLocale);
      // Con la moneda explícita (código ISO): "$" solo no distingue MXN de USD.
      const cur = editing?.currency ?? currency;
      const shown = formatMoney(total, cur, locale);
      filled.push(`${t("tx.amount")}: ${shown.includes(cur) ? shown : `${shown} ${cur}`}`);
    }
    if (merchant && !draft.note.trim()) {
      patch.note = merchant;
      filled.push(`${t("tx.description")}: ${merchant}`);
    }
    if (!draft.categoryId && draft.type !== "transfer") {
      const guess = predictCategory(trainCategoryModel(transactions, draft.type), [merchant ?? "", ...lines].join(" "));
      const cat = guess ? categoryById.get(guess.categoryId) : undefined;
      if (cat && cat.kind === draft.type) {
        patch.categoryId = cat.id;
        filled.push(`${t("tx.category")}: ${cat.name}`);
      }
    }
    const useDate = when && !editing ? when : undefined;
    if (useDate) {
      filled.push(`${t("tx.date")}: ${new Date(useDate).toLocaleDateString(numLocale)}`);
    }
    if (!filled.length) return;
    Alert.alert(t("receipt.filled"), filled.join("\n"), [
      { text: t("common.cancel"), style: "cancel" },
      {
        text: t("common.accept"),
        isPreferred: true,
        onPress: () => {
          set(patch);
          if (useDate) setDate(useDate);
        },
      },
    ]);
  }

  async function save() {
    setFormError("");
    const { errors: errs, minor } = validateDraft(draft, t, numLocale);
    setErrors(errs);
    if (Object.keys(errs).length || minor === undefined) return;
    const cleanTags = [...new Set(tags.split(/[,\s]+/).map(normalizeTag).filter(Boolean))].slice(0, 10);
    const data = { ...draftToData(draft, minor), date, tags: cleanTags.length ? cleanTags : undefined };
    const src = accountById.get(data.accountId);
    const dst = data.toAccountId ? accountById.get(data.toAccountId) : undefined;
    if (src?.sharedId && dst?.sharedId && src.sharedId !== dst.sharedId) {
      setFormError(t("shared.twoShared"));
      return;
    }
    const sharedId = src?.sharedId ?? dst?.sharedId;
    const cat = data.categoryId ? categoryById.get(data.categoryId) : undefined;
    const sharedExtras = sharedId
      ? {
          createdBy: editing?.sharedId ? (editing.createdBy ?? me.uid) : me.uid,
          createdByName: editing?.sharedId ? (editing.createdByName ?? me.name) : me.name,
          accountName: src?.name,
          toAccountName: dst?.name,
          categoryName: cat?.name,
          categoryIcon: cat?.icon,
          categoryColor: cat?.color,
        }
      : {};
    const repoFor = (sid?: string) => (sid ? { repo: sharedTxRepo, owner: sid } : { repo: transactionsRepo, owner: uid });
    setSaving(true);
    try {
      let txId: string;
      if (editing && editing.sharedId === sharedId) {
        const { repo, owner } = repoFor(sharedId);
        const clear = sharedId ? Object.fromEntries(Object.entries(sharedExtras).map(([k, v]) => [k, v ?? null])) : {};
        await repo.update(db, owner, editing.id, {
          ...data,
          ...clear,
          toAccountId: data.toAccountId ?? null,
          categoryId: data.categoryId ?? null,
          note: data.note ?? null,
          tags: data.tags ?? null,
        });
        txId = editing.id;
      } else {
        const { repo, owner } = repoFor(sharedId);
        txId = await repo.create(db, owner, { ...data, ...sharedExtras, currency: editing?.currency ?? currency });
        if (editing) {
          // Cambió de lugar (personal ↔ compartida): se mueve la foto y se borra el original.
          if (editing.hasReceipt && receipt.kind === "keep") {
            const old = await getReceipt(db, uid, editing.id, editing.sharedId);
            if (old) await saveReceipt(db, uid, txId, old, sharedId);
          }
          await deleteTransaction(db, uid, editing);
        }
      }
      if (receipt.kind === "new") await saveReceipt(db, uid, txId, receipt.dataUrl, sharedId);
      else if (receipt.kind === "remove" && editing?.hasReceipt && txId === editing.id) await deleteReceipt(db, uid, txId, sharedId);
      router.back();
    } catch (e) {
      showSaveError(e, t);
    } finally {
      setSaving(false);
    }
  }

  function remove() {
    if (!editing) return;
    confirm(t("common.delete"), t("common.confirmDelete", { name: editing.note || t(`type.${editing.type}`) }), t("common.delete"), async () => {
      try {
        await deleteTransaction(db, uid, editing);
        router.back();
      } catch (e) {
        showSaveError(e, t);
      }
    }, t("common.cancel"));
  }

  return (
    <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
      <Stack.Screen options={{ title: editing ? t("tx.edit") : t("tx.new") }} />
      <Screen>
        <Chips
          items={(["expense", "income", "transfer"] as const).map((v) => ({ value: v, label: t(`type.${v}`) }))}
          value={draft.type}
          onChange={(type) => set({ type, categoryId: "" })}
        />
        <Field label={t("tx.amount")} value={draft.amount} onChangeText={(amount) => set({ amount })} keyboardType="decimal-pad" placeholder="0.00" autoFocus={!editing} error={errors.amount} style={{ fontSize: 28, fontWeight: "600" }} />
        <SelectField label={draft.type === "transfer" ? t("tx.fromAccount") : t("tx.account")} value={draft.accountId} onChange={(accountId) => set({ accountId })} options={accOptions} error={errors.accountId} />
        {draft.type === "transfer" ? (
          <SelectField label={t("tx.toAccount")} value={draft.toAccountId} onChange={(toAccountId) => set({ toAccountId })} options={accOptions.filter((a) => a.value !== draft.accountId)} error={errors.toAccountId} />
        ) : (
          <>
            <SelectField label={t("tx.category")} value={draft.categoryId} onChange={(categoryId) => set({ categoryId })} options={catOptions} noneLabel={t("common.noCategory")} searchable />
            {frequent.length > 0 && !draft.categoryId && (
              <View style={{ gap: 6 }}>
                <Muted style={{ fontSize: 13 }}>{t("tx.frequent")}</Muted>
                <Chips items={frequent.map((c) => ({ value: c.id, label: c.name }))} value={draft.categoryId} onChange={(categoryId) => set({ categoryId })} />
              </View>
            )}
          </>
        )}
        <DateField label={t("tx.date")} value={date} onChange={setDate} />
        <Field label={t("tx.description")} value={draft.note} onChangeText={(note) => set({ note })} placeholder={t("common.optional")} />
        <Field label={t("tags.label")} value={tags} onChangeText={setTags} placeholder={t("tags.placeholder")} autoCapitalize="none" help="Separa varias con coma." />
        <ReceiptField
            txId={editing?.id}
            sharedId={editing?.sharedId}
            hasReceipt={editing?.hasReceipt}
            value={receipt}
            onChange={setReceipt}
            onRead={fillFromReceipt}
          />
        {formError ? <Muted style={{ color: "#B91C1C" }}>{formError}</Muted> : null}
        <Button label={saving ? t("common.saving") : t("common.save")} onPress={save} disabled={saving} />
        {editing && <Button kind="danger" icon="delete-outline" label={t("common.delete")} onPress={remove} />}
      </Screen>
    </KeyboardAvoidingView>
  );
}
