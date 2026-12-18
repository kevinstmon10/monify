import { router, Stack, useLocalSearchParams } from "expo-router";
import { useMemo, useState } from "react";
import { Alert, Keyboard, KeyboardAvoidingView, View } from "react-native";
import { DEFAULT_ACCOUNT_ID } from "@core/defaults";
import { deleteReceipt, deleteTransaction, getReceipt, recurringRepo, saveReceipt, transactionsRepo } from "@core/services/finance";
import { sharedTxRepo } from "@core/services/shared";
import { DEDUCTIBLE_KINDS, type CurrencyCode, type DeductibleKind, type SplitShare, type TransactionType, type TxTemplate } from "@core/types/finance";
import { addMonths } from "@core/utils/dates";
import { installmentNote } from "@core/utils/recurrence";
import { flattenTree } from "@core/utils/categories";
import { normalizeTag } from "@core/utils/filters";
import { trainCategoryModel } from "@core/utils/classify";
import { suggestCategory } from "@core/utils/rules";
import { updateProfileList } from "@core/services/users";
import { amountInput, formatMoney, toMinorUnits } from "@core/utils/money";
import { readReceipt } from "@core/utils/receipt";
import { draftFrom, draftToData, emptyDraft, validateDraft, type MovementErrors } from "@core/utils/movement";
import { accountOption } from "../rows";
import { useFinance } from "../finance";
import { colors } from "../theme";
import { db } from "../lib/firebase";
import { useRates } from "../fx";
import { ReceiptField, type ReceiptChange } from "../receipt";
import { CurrencyRow, InstallmentsRow, parseRate, rateLabel, SplitEditor, type SplitDraft } from "../txExtras";
import { SuccessCheck } from "../motion";
import { ListSkeleton } from "../skeleton";
import { AmountField, Button, Chips, confirm, DateField, Field, Muted, Screen, SelectField, showSaveError, SwitchRow } from "../ui";

/** "18.25" a partir de `rate` (1 principal = rate extranjera): cuántas unidades principales vale 1 extranjera. */
/** Nuevo / editar movimiento (port de TransactionDialogProvider de la web). */
/** El formulario toma sus valores iniciales una vez: espera a que carguen cuentas y movimientos (al abrirse desde un enlace o Atajo con la app cerrada). */
export default function TxForm() {
  const { loading, t } = useFinance();
  if (!loading) return <TxFormLoaded />;
  return (
    <>
      <Stack.Screen options={{ title: t("tx.new") }} />
      <Screen>
        <ListSkeleton label={t("common.loading")} />
      </Screen>
    </>
  );
}

function TxFormLoaded() {
  // amount/note/scan llegan desde los Atajos de iOS (monify://tx?type=expense&amount=12.5&note=Café&scan=1).
  // dup: duplicar ese movimiento (con fecha de hoy). tpl: llenar con esa plantilla.
  const params = useLocalSearchParams<{ id?: string; type?: TransactionType; accountId?: string; amount?: string; note?: string; toAccountId?: string; scan?: string; dup?: string; tpl?: string }>();
  const { uid, currency, accounts, accountById, categoryById, categoryTree, transactions, budgets, numLocale, locale, me, t, profile, money } = useFinance();
  const editing = params.id ? transactions.find((x) => x.id === params.id) : undefined;
  const usable = accounts.filter((a) => !a.archived || a.id === editing?.accountId || a.id === editing?.toAccountId);
  const defaultAcc = params.accountId ?? accounts.find((a) => a.id === DEFAULT_ACCOUNT_ID && !a.archived)?.id ?? usable[0]?.id ?? "";

  // Viaje en curso: sus movimientos nuevos llevan su etiqueta y proponen su moneda.
  const [trip] = useState(() => (editing ? undefined : (profile?.trips ?? []).find((tr) => tr.start <= Date.now() && Date.now() <= tr.end)));
  const base: CurrencyCode = editing?.currency ?? currency;
  const [cur, setCur] = useState<CurrencyCode>(() => editing?.original?.currency ?? (editing ? base : (trip?.currency ?? base)));
  // null = usar el tipo del día; texto = el que escribió el usuario (o el guardado al editar).
  const [rateEdit, setRateEdit] = useState<string | null>(() => (editing?.original ? rateLabel(editing.original.rate) : null));
  const fx = useRates(base, cur !== base);
  const [months, setMonths] = useState(0);
  const [split, setSplit] = useState<SplitDraft[]>(() => (editing?.split ?? []).map((x) => ({ name: x.name, amount: amountInput(x.amount, numLocale), paidTxId: x.paidTxId })));
  const [splitError, setSplitError] = useState("");
  const [draft, setDraft] = useState(() => {
    if (editing) return { ...draftFrom(editing, numLocale), ...(editing.original ? { amount: amountInput(editing.original.amount, numLocale) } : {}) };
    const copy = (params.dup && transactions.find((x) => x.id === params.dup)) || (params.tpl && profile?.templates?.find((x) => x.id === params.tpl));
    if (copy) return draftFrom(copy, numLocale);
    const type = params.type ?? "expense";
    const d = emptyDraft(defaultAcc, type);
    if (params.toAccountId && params.toAccountId !== defaultAcc) d.toAccountId = params.toAccountId;
    const amount = Number(params.amount);
    if (Number.isFinite(amount) && amount > 0) d.amount = amountInput(Math.round(amount * 100), numLocale);
    if (params.note) {
      d.note = params.note.slice(0, 140);
      d.categoryId = suggestCategory(profile?.rules, type === "transfer" ? null : trainCategoryModel(transactions, type), type, d.note, categoryById) ?? "";
    }
    return d;
  });
  const [date, setDate] = useState(() => editing?.date ?? new Date(new Date().setHours(12, 0, 0, 0)).getTime());
  const dupOf = params.dup ? transactions.find((x) => x.id === params.dup) : undefined;
  const [tags, setTags] = useState((editing?.tags ?? dupOf?.tags ?? (trip ? [trip.tag] : [])).join(", "));
  // La categoría se sugiere al escribir la descripción mientras el usuario no elija otra.
  const [autoCat, setAutoCat] = useState(false);
  const [deductible, setDeductible] = useState<DeductibleKind | "">(editing?.deductible ?? "");
  const [notDaily, setNotDaily] = useState(editing?.notDaily ?? false);
  const [budgetId, setBudgetId] = useState(editing?.budgetId ?? "");
  const budgetOptions = budgets
    .filter((b) => categoryById.has(b.categoryId))
    .map((b) => {
      const c = categoryById.get(b.categoryId)!;
      return { value: b.id, label: c.name, icon: c.icon, color: c.color, hint: b.separate ? t("budgets.separateShort") : undefined };
    });
  const model = useMemo(() => (draft.type === "transfer" ? null : trainCategoryModel(transactions, draft.type)), [transactions, draft.type]);
  const [errors, setErrors] = useState<MovementErrors>({});
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [formError, setFormError] = useState("");
  const [receipt, setReceipt] = useState<ReceiptChange>({ kind: "keep" });
  const set = (patch: Partial<typeof draft>) => setDraft((d) => ({ ...d, ...patch }));

  // Tipo del día (1 principal = X `cur`) mientras el usuario no escriba otro.
  const fetched = cur !== base ? fx.rates?.rates[cur] : undefined;
  const rateText = rateEdit ?? (fetched ? rateLabel(fetched) : "");
  const parse = (v: string) => {
    try {
      return v.trim() ? toMinorUnits(v, numLocale) : 0;
    } catch {
      return 0;
    }
  };
  /** Base por unidad extranjera, a partir del texto (p. ej. "18.25"). */
  const perUnit = cur === base ? 1 : parseRate(rateText);
  const baseAmount = Math.round(parse(draft.amount) * perUnit);
  const src = accountById.get(draft.accountId);
  const canMsi = !editing && draft.type === "expense" && !src?.sharedId;
  const canSplit = draft.type === "expense" && !src?.sharedId && !editing?.sharedId;
  const perMonth = months && baseAmount ? money(Math.floor(baseAmount / months)) : undefined;
  function equalSplit() {
    const open = split.filter((x) => !x.paidTxId);
    const paid = split.filter((x) => x.paidTxId).reduce((sum, x) => sum + parse(x.amount), 0);
    if (!open.length || !baseAmount) return;
    const each = Math.floor((baseAmount - paid) / (open.length + 1));
    setSplit(split.map((x) => (x.paidTxId ? x : { ...x, amount: amountInput(each, numLocale) })));
  }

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
  const accOptions = usable.map((a) => accountOption(a, a.sharedId ? t("shared.badge") : undefined));
  // Retiro: una transferencia de una cuenta a efectivo; se guarda igual que cualquier transferencia.
  const isCash = (id?: string) => accountById.get(id ?? "")?.type === "cash";
  const cashIds = usable.filter((a) => a.type === "cash").map((a) => a.id);
  const [withdraw, setWithdraw] = useState(() => !!editing && editing.type === "transfer" && isCash(editing.toAccountId ?? undefined) && !isCash(editing.accountId));
  const pickType = (v: TransactionType | "withdraw") => {
    if (v !== "withdraw") {
      setWithdraw(false);
      return set({ type: v, categoryId: "" });
    }
    setWithdraw(true);
    set({
      type: "transfer",
      categoryId: "",
      toAccountId: isCash(draft.toAccountId) ? draft.toAccountId : (cashIds[0] ?? ""),
      accountId: isCash(draft.accountId) ? (usable.find((a) => a.type !== "cash")?.id ?? draft.accountId) : draft.accountId,
    });
  };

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
      const guess = suggestCategory(profile?.rules, model, draft.type, [merchant ?? "", ...lines].join(" "), categoryById);
      const cat = guess ? categoryById.get(guess) : undefined;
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
    const { errors: errs, minor: entered } = validateDraft(draft, t, numLocale);
    setErrors(errs);
    if (Object.keys(errs).length || entered === undefined) return;
    if (cur !== base && !(perUnit > 0)) return setFormError(t("fx.needRate", { cur }));
    const minor = cur === base ? entered : Math.round(entered * perUnit);
    const original = cur === base ? undefined : { amount: entered, currency: cur, rate: 1 / perUnit };
    let shares: SplitShare[] | undefined;
    setSplitError("");
    if (canSplit && split.length) {
      shares = split
        .filter((x) => x.name.trim() && parse(x.amount) > 0)
        .map((x) => ({ name: x.name.trim().slice(0, 40), amount: parse(x.amount), ...(x.paidTxId ? { paidTxId: x.paidTxId } : {}) }));
      if (shares.reduce((sum, x) => sum + x.amount, 0) > minor) return setSplitError(t("split.tooMuch"));
      if (!shares.length) shares = undefined;
    }
    const msi = canMsi && months > 1 ? months : 0;
    const monthly = msi ? Math.floor(minor / msi) : 0;
    const cleanTags = [...new Set(tags.split(/[,\s]+/).map(normalizeTag).filter(Boolean))].slice(0, 10);
    const data = {
      ...draftToData(draft, msi ? minor - monthly * (msi - 1) : minor),
      date,
      tags: cleanTags.length ? cleanTags : undefined,
      original: msi ? undefined : original,
      split: shares,
      deductible: draft.type === "expense" && deductible ? deductible : undefined,
      notDaily: draft.type === "expense" && notDaily ? true : undefined,
      budgetId: draft.type === "expense" && budgetId ? budgetId : undefined,
    };
    if (msi) data.note = installmentNote(data.note, 1, msi);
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
          original: data.original ?? null,
          split: data.split ?? null,
          deductible: data.deductible ?? null,
          notDaily: data.notDaily ?? null,
          budgetId: data.budgetId ?? null,
        });
        txId = editing.id;
      } else {
        const { repo, owner } = repoFor(sharedId);
        txId = await repo.create(db, owner, { ...data, ...sharedExtras, currency: base });
        // Compra a meses: las mensualidades que faltan las registra una regla recurrente que se apaga sola.
        if (msi)
          await recurringRepo.create(db, uid, {
            type: "expense",
            amount: monthly,
            accountId: data.accountId,
            categoryId: data.categoryId,
            note: draft.note.trim() || undefined,
            frequency: "monthly",
            nextRun: addMonths(date, 1),
            anchorDay: new Date(date).getDate(),
            installments: { total: msi, paid: 1 },
            active: true,
          });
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
      // Palomita de confirmación; al terminar se cierra el formulario.
      Keyboard.dismiss();
      setSaved(true);
    } catch (e) {
      showSaveError(e, t);
    } finally {
      setSaving(false);
    }
  }

  function pickCategory(categoryId: string) {
    setAutoCat(false);
    set({ categoryId });
  }

  /** Guarda lo que hay en el formulario como plantilla (pide el nombre). */
  function saveTemplate() {
    const { errors: errs, minor } = validateDraft(draft, t, numLocale);
    if (errs.amount || minor === undefined) return setErrors(errs);
    const fallback = draft.note.trim() || categoryById.get(draft.categoryId)?.name || t(`type.${draft.type}`);
    Alert.prompt(t("tpl.nameTitle"), t("tpl.nameHelp"), async (name) => {
      const tpl: TxTemplate = {
        id: `tpl_${Date.now().toString(36)}`,
        name: (name?.trim() || fallback).slice(0, 30),
        ...draftToData(draft, cur === base ? minor : Math.round(minor * perUnit)),
      };
      try {
        await updateProfileList(db, uid, "templates", [...(profile?.templates ?? []), tpl].slice(-20));
        Alert.alert(t("tpl.saved", { name: tpl.name }));
      } catch (e) {
        showSaveError(e, t);
      }
    }, "plain-text", fallback);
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
          items={(["expense", "income", "transfer", "withdraw"] as const).map((v) => ({ value: v, label: t(`type.${v}`) }))}
          value={withdraw ? "withdraw" : draft.type}
          onChange={pickType}
        />
        {!editing && !!profile?.templates?.length && (
          <Chips
            items={profile.templates.map((x) => ({ value: x.id, label: x.name }))}
            value=""
            onChange={(id) => {
              const tpl = profile.templates?.find((x) => x.id === id);
              if (tpl) setDraft(draftFrom(tpl, numLocale));
            }}
          />
        )}
        <AmountField label={t("tx.amount")} value={draft.amount} onChangeText={(amount) => set({ amount })} keyboardType="decimal-pad" placeholder="0.00" autoFocus={!editing && params.scan !== "1"} error={errors.amount} style={{ fontSize: 28, fontWeight: "600" }} />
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
          converted={cur !== base && baseAmount ? formatMoney(baseAmount, base, locale) : undefined}
          loading={fx.loading}
          missing={cur !== base && !fx.loading && !fetched && rateEdit === null}
        />
        <SelectField label={draft.type === "transfer" ? t("tx.fromAccount") : t("tx.account")} value={draft.accountId} onChange={(accountId) => set({ accountId })} options={accOptions} error={errors.accountId} />
        {withdraw && cashIds.length === 0 ? (
          <View style={{ gap: 8 }}>
            <Muted style={errors.toAccountId ? { color: colors.expense } : undefined}>{t("tx.noCash")}</Muted>
            <Button kind="secondary" icon="add" label={t("accounts.new")} onPress={() => router.push("/account-form")} />
          </View>
        ) : draft.type === "transfer" ? (
          <SelectField
            label={withdraw ? t("tx.toCash") : t("tx.toAccount")}
            value={draft.toAccountId}
            onChange={(toAccountId) => set({ toAccountId })}
            options={accOptions.filter((a) => a.value !== draft.accountId && (!withdraw || isCash(a.value)))}
            error={errors.toAccountId}
          />
        ) : (
          <>
            <SelectField label={t("tx.category")} value={draft.categoryId} onChange={pickCategory} options={catOptions} noneLabel={t("common.noCategory")} searchable />
            {frequent.length > 0 && !draft.categoryId && (
              <View style={{ gap: 6 }}>
                <Muted style={{ fontSize: 13 }}>{t("tx.frequent")}</Muted>
                <Chips items={frequent.map((c) => ({ value: c.id, label: c.name }))} value={draft.categoryId} onChange={pickCategory} />
              </View>
            )}
          </>
        )}
        {draft.type === "expense" && budgetOptions.length > 0 && (
          <SelectField label={t("tx.budget")} value={budgetId} onChange={setBudgetId} options={budgetOptions} noneLabel={t("tx.budgetByCategory")} help={t("tx.budgetHelp")} />
        )}
        <DateField label={t("tx.date")} value={date} onChange={setDate} />
        <Field
          label={t("tx.description")}
          value={draft.note}
          onChangeText={(note) => {
            if (draft.categoryId && !autoCat) return set({ note });
            const guess = suggestCategory(profile?.rules, model, draft.type, note, categoryById);
            set({ note, categoryId: guess ?? "" });
            setAutoCat(!!guess);
          }}
          placeholder={t("common.optional")}
        />
        <Field label={t("tags.label")} value={tags} onChangeText={setTags} placeholder={t("tags.placeholder")} autoCapitalize="none" help="Separa varias con coma." />
        {draft.type === "expense" && (
          <SelectField
            label={t("deduct.field")}
            value={deductible}
            onChange={(v) => setDeductible(v as DeductibleKind | "")}
            noneLabel={t("deduct.none")}
            options={DEDUCTIBLE_KINDS.map((k) => ({ value: k, label: t(`deduct.kind.${k}`) }))}
          />
        )}
        {draft.type === "expense" && <SwitchRow label={t("today.notDaily")} help={t("today.notDailyHelp")} value={notDaily} onChange={setNotDaily} />}
        {canMsi && <InstallmentsRow t={t} months={months} onChange={setMonths} perMonth={perMonth} />}
        {canSplit && <SplitEditor t={t} value={split} onChange={setSplit} onEqual={equalSplit} error={splitError} />}
        {trip && <Muted style={{ fontSize: 13 }}>{t("trips.tagged", { name: trip.name })}</Muted>}
        <ReceiptField
            txId={editing?.id}
            sharedId={editing?.sharedId}
            hasReceipt={editing?.hasReceipt}
            value={receipt}
            onChange={setReceipt}
            onRead={fillFromReceipt}
            autoOpen={params.scan === "1" && !editing ? "camera" : undefined}
          />
        {formError ? <Muted style={{ color: colors.expense }}>{formError}</Muted> : null}
        <Button label={saving ? t("common.saving") : t("common.save")} onPress={save} disabled={saving} />
        <View style={{ flexDirection: "row", gap: 8 }}>
          <View style={{ flex: 1 }}>
            <Button small kind="secondary" icon="bookmark-add" label={t("tpl.save")} onPress={saveTemplate} />
          </View>
          {editing && !editing.sharedId && (
            <View style={{ flex: 1 }}>
              <Button small kind="secondary" icon="content-copy" label={t("tx.duplicate")} onPress={() => router.replace({ pathname: "/tx", params: { dup: editing.id } })} />
            </View>
          )}
        </View>
        {editing && <Button kind="danger" icon="delete-outline" label={t("common.delete")} onPress={remove} />}
      </Screen>
      {saved && <SuccessCheck onDone={() => router.back()} />}
    </KeyboardAvoidingView>
  );
}
