import { router, Stack, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { KeyboardAvoidingView, View } from "react-native";
import { Text } from "../hiddenText";
import { savingsRepo } from "@core/services/finance";
import type { SavingsFrequency, SavingsMode, SavingsRule, SavingsTrigger } from "@core/types/finance";
import { categoryWithChildren, flattenTree } from "@core/utils/categories";
import { startOfDay } from "@core/utils/dates";
import { amountInput, toMinorUnits } from "@core/utils/money";
import { isScheduled, projectSavings, roundupAmount, SAVINGS_FREQUENCIES, savingsAmountAt, savingsSeq } from "@core/utils/savings";
import { accountOption } from "../rows";
import { useFinance } from "../finance";
import { db } from "../lib/firebase";
import { colors } from "../theme";
import { AmountField, Button, Card, Chips, confirm, DateField, Field, Help, Label, Screen, SelectField, showSaveError, SwitchRow } from "../ui";

const PREVIEW_COUNT = 4;
const noon = (ms: number) => startOfDay(ms) + 12 * 3600_000;

/** Nuevo / editar ahorro automático (mismos campos y reglas que la web). */
export default function SavingsForm() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { uid, savings, accounts, categoryTree, categories, transactions, recurring, money, numLocale, t } = useFinance();
  const editing = id ? savings.find((r) => r.id === id) : undefined;
  const incomeTree = categoryTree.filter((n) => n.category.kind === "income");
  const active = accounts.filter((a) => !a.archived && !a.sharedId);

  const [d, setD] = useState(() => {
    if (editing)
      return {
        name: editing.name,
        trigger: (editing.trigger ?? "deposit") as SavingsTrigger,
        categoryId: editing.categoryId || (incomeTree[0]?.category.id ?? ""),
        fromAccountId: editing.fromAccountId ?? active.find((a) => a.id !== editing.accountId)?.id ?? "",
        frequency: (editing.frequency ?? "semimonthly") as SavingsFrequency,
        startDate: noon(editing.nextRun ?? Date.now()),
        accountId: editing.accountId,
        mode: editing.mode,
        amount: amountInput(editing.amount, numLocale),
        step: editing.step ? amountInput(editing.step, numLocale) : "",
        reset: false,
        confirm: Boolean(editing.confirm),
        endDate: editing.endDate as number | undefined,
        goal: editing.goal ? amountInput(editing.goal, numLocale) : "",
      };
    const salary = incomeTree.find((n) => n.category.id === "def_salary") ?? incomeTree[0];
    const savingsAcc = active.find((a) => a.type === "savings") ?? active[1] ?? active[0];
    return {
      name: "",
      trigger: "deposit" as SavingsTrigger,
      categoryId: salary?.category.id ?? "",
      fromAccountId: active.find((a) => a.id !== savingsAcc?.id)?.id ?? "",
      frequency: "semimonthly" as SavingsFrequency,
      startDate: noon(Date.now()),
      accountId: savingsAcc?.id ?? "",
      mode: "fixed" as SavingsMode,
      amount: "",
      step: "",
      reset: false,
      confirm: true,
      endDate: undefined as number | undefined,
      goal: "",
    };
  });
  type Draft = typeof d;
  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setD((x) => ({ ...x, [k]: v }));
  const [errors, setErrors] = useState<Record<string, string | undefined>>({});
  const [saving, setSaving] = useState(false);

  function parse(value: string, allowZero = false): { minor?: number; err?: string } {
    try {
      const minor = toMinorUnits(value || (allowZero ? "0" : ""), numLocale);
      if (minor < 0 || (!allowZero && minor === 0)) return { err: t("tx.positiveAmount") };
      return { minor };
    } catch {
      return { err: t("tx.invalidAmount") };
    }
  }

  const scheduled = d.trigger === "schedule";
  const roundup = d.trigger === "roundup";
  // Retos: llenan el formulario con una idea lista (se puede ajustar antes de guardar).
  function challenge(kind: "52weeks" | "roundup") {
    const unit = 1000;
    if (kind === "roundup") return setD((x) => ({ ...x, name: t("challenge.roundupName"), trigger: "roundup", mode: "fixed", amount: amountInput(unit, numLocale), step: "", endDate: undefined, goal: "" }));
    const start = noon(Date.now());
    setD((x) => ({
      ...x,
      name: t("challenge.weeksName"),
      trigger: "schedule",
      frequency: "weekly",
      startDate: start,
      mode: "incremental",
      amount: amountInput(unit, numLocale),
      step: amountInput(unit, numLocale),
      endDate: start + 51 * 7 * 86_400_000,
      goal: amountInput((unit * 52 * 53) / 2, numLocale),
    }));
  }
  const amountParsed = d.amount ? parse(d.amount) : {};
  const stepParsed = d.mode === "incremental" && d.step ? parse(d.step, true) : {};
  const previewCount = editing && !d.reset ? savingsSeq(editing) : 0;
  const preview =
    amountParsed.minor === undefined
      ? null
      : d.mode === "fixed"
        ? t("savings.previewFixed", { amount: money(amountParsed.minor) })
        : stepParsed.minor === undefined && d.step
          ? null
          : t("savings.preview", {
              amounts: Array.from({ length: PREVIEW_COUNT }, (_, i) =>
                money(savingsAmountAt({ mode: "incremental", amount: amountParsed.minor!, step: stepParsed.minor ?? 0 }, previewCount + i)),
              ).join(", "),
            });

  const goalParsed = d.endDate !== undefined && d.goal ? parse(d.goal) : {};
  const projection =
    d.endDate !== undefined && amountParsed.minor !== undefined && d.accountId && (scheduled || d.categoryId)
      ? projectSavings(
          {
            id: editing?.id ?? "draft",
            name: d.name,
            trigger: d.trigger,
            categoryId: scheduled ? "" : d.categoryId,
            fromAccountId: d.fromAccountId,
            frequency: d.frequency,
            nextRun: scheduled ? d.startDate : undefined,
            accountId: d.accountId,
            mode: d.mode,
            amount: amountParsed.minor,
            step: stepParsed.minor ?? 0,
            appliedCount: editing?.appliedCount ?? 0,
            seq: previewCount,
            pending: editing?.pending,
            totalSaved: editing?.totalSaved ?? 0,
            cursor: editing?.cursor ?? Date.now(),
            active: editing?.active ?? true,
            endDate: d.endDate,
            goal: goalParsed.minor,
            createdAt: 0,
            updatedAt: 0,
          },
          transactions,
          recurring,
          categoryWithChildren(d.categoryId, categories),
        )
      : null;

  async function save() {
    const amount = parse(d.amount);
    const step = d.mode === "incremental" ? parse(d.step, true) : {};
    const today = noon(Date.now());
    const errs = {
      name: d.name.trim() ? undefined : t("common.required"),
      categoryId: scheduled || roundup || d.categoryId ? undefined : t("common.required"),
      fromAccountId: !scheduled && !roundup ? undefined : !d.fromAccountId ? t("common.required") : d.fromAccountId === d.accountId ? t("savings.sameFromTo") : undefined,
      startDate: scheduled && d.startDate < today && !(editing?.nextRun !== undefined && noon(editing.nextRun) === d.startDate) ? t("savings.startInPast") : undefined,
      accountId: d.accountId ? undefined : t("common.required"),
      amount: amount.err,
      step: step.err,
      endDate: d.endDate !== undefined && d.endDate < today ? t("savings.endInPast") : undefined,
      goal: d.endDate !== undefined && d.goal ? parse(d.goal).err : undefined,
    };
    const clean = Object.fromEntries(Object.entries(errs).filter(([, v]) => v));
    setErrors(clean);
    if (Object.keys(clean).length || amount.minor === undefined) return;

    const nextRun = !scheduled
      ? undefined
      : editing && isScheduled(editing) && editing.nextRun !== undefined && noon(editing.nextRun) === d.startDate && editing.frequency === d.frequency
        ? editing.nextRun
        : d.startDate;
    const data = { name: d.name.trim(), trigger: d.trigger, categoryId: scheduled || roundup ? "" : d.categoryId, accountId: d.accountId, mode: roundup ? ("fixed" as const) : d.mode, amount: amount.minor };
    const endDate = d.endDate !== undefined ? startOfDay(d.endDate) + 12 * 3600_000 : undefined;
    const goal = d.endDate !== undefined && d.goal ? parse(d.goal).minor : undefined;
    setSaving(true);
    try {
      if (editing) {
        await savingsRepo.update(db, uid, editing.id, {
          ...data,
          step: d.mode === "incremental" ? step.minor : null,
          fromAccountId: scheduled || roundup ? d.fromAccountId : null,
          frequency: scheduled ? d.frequency : null,
          nextRun: nextRun ?? null,
          // Fecha sin cambios: conserva el ancla; fecha nueva: su día es el ancla.
          anchorDay: nextRun === undefined ? null : nextRun === editing.nextRun ? (editing.anchorDay ?? null) : new Date(nextRun).getDate(),
          // Al cambiar a "por depósito" o "redondeo" solo cuentan los movimientos de ahora en adelante.
          ...(!scheduled && (editing.trigger ?? "deposit") !== d.trigger ? { cursor: Date.now() } : {}),
          endDate: endDate ?? null,
          goal: goal ?? null,
          confirm: d.confirm,
          ...(d.reset ? { appliedCount: 0, seq: 0 } : {}),
        });
      } else {
        const rule: Omit<SavingsRule, "id" | "createdAt" | "updatedAt"> = {
          ...data,
          ...(d.mode === "incremental" ? { step: step.minor } : {}),
          ...(endDate !== undefined ? { endDate } : {}),
          ...(scheduled && nextRun !== undefined ? { fromAccountId: d.fromAccountId, frequency: d.frequency, nextRun, anchorDay: new Date(nextRun).getDate() } : {}),
          ...(roundup ? { fromAccountId: d.fromAccountId } : {}),
          ...(goal !== undefined ? { goal } : {}),
          confirm: d.confirm,
          appliedCount: 0,
          seq: 0,
          totalSaved: 0,
          cursor: Date.now(),
          active: true,
        };
        await savingsRepo.create(db, uid, rule);
      }
      router.back();
    } catch (e) {
      showSaveError(e, t);
    } finally {
      setSaving(false);
    }
  }

  const accOptions = active.map((a) => accountOption(a));
  return (
    <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
      <Stack.Screen options={{ title: editing ? t("savings.edit") : t("savings.new") }} />
      <Screen>
        {!editing && (
          <Card style={{ backgroundColor: colors.primarySoft }}>
            <Label>{t("challenge.title")}</Label>
            <Chips
              items={[
                { value: "52weeks", label: t("challenge.weeks") },
                { value: "roundup", label: t("challenge.roundup") },
              ]}
              value=""
              onChange={(v) => challenge(v as "52weeks" | "roundup")}
            />
            <Help>{t("challenge.help")}</Help>
          </Card>
        )}
        <Field label={t("savings.name")} value={d.name} onChangeText={(v) => set("name", v)} placeholder={t("savings.namePlaceholder")} error={errors.name} />

        <Label>{t("savings.when")}</Label>
        <Chips
          items={[
            { value: "deposit", label: t("savings.triggerDeposit") },
            { value: "schedule", label: t("savings.triggerSchedule") },
            { value: "roundup", label: t("savings.triggerRoundup") },
          ]}
          value={d.trigger}
          onChange={(v) => set("trigger", v as SavingsTrigger)}
        />

        {scheduled ? (
          <>
            <SelectField label={t("savings.fromAccount")} value={d.fromAccountId} onChange={(v) => set("fromAccountId", v)} options={accOptions} error={errors.fromAccountId} />
            <Label>{t("savings.frequency")}</Label>
            <Chips items={SAVINGS_FREQUENCIES.map((f) => ({ value: f, label: t(`savings.freq.${f}`) }))} value={d.frequency} onChange={(v) => set("frequency", v as SavingsFrequency)} />
            {d.frequency === "semimonthly" && <Help>{t("savings.semimonthlyHelp")}</Help>}
            <DateField label={editing && isScheduled(editing) ? t("savings.nextDate") : t("savings.startDate")} value={d.startDate} onChange={(v) => set("startDate", v)} error={errors.startDate} />
          </>
        ) : roundup ? (
          <SelectField label={t("savings.roundupFrom")} value={d.fromAccountId} onChange={(v) => set("fromAccountId", v)} options={accOptions} error={errors.fromAccountId} />
        ) : (
          <SelectField
            label={t("savings.trigger")}
            value={d.categoryId}
            onChange={(v) => set("categoryId", v)}
            error={errors.categoryId}
            options={flattenTree(incomeTree).map(({ category: c, depth }) => ({ value: c.id, label: c.name, depth, icon: c.icon, color: c.color }))}
          />
        )}

        <SelectField label={t("savings.destination")} value={d.accountId} onChange={(v) => set("accountId", v)} options={accOptions} error={errors.accountId} />

        {!roundup && <Label>{t("savings.mode")}</Label>}
        {!roundup && <Chips
          items={[
            { value: "fixed", label: t("savings.mode.fixed") },
            { value: "incremental", label: t("savings.mode.incremental") },
          ]}
          value={d.mode}
          onChange={(v) => set("mode", v as SavingsMode)}
        />}
        <AmountField label={roundup ? t("savings.roundupUnit") : d.mode === "fixed" ? t("savings.amountFixed") : t("savings.amountInitial")} value={d.amount} onChangeText={(v) => set("amount", v)} keyboardType="decimal-pad" error={errors.amount} />
        {roundup && amountParsed.minor ? (
          <Text style={{ color: colors.primary, fontWeight: "500" }}>
            {t("savings.roundupPreview", { spent: money(4730), saved: money(roundupAmount(4730, amountParsed.minor)) })}
          </Text>
        ) : null}
        {!roundup && d.mode === "incremental" && <AmountField label={t("savings.step")} value={d.step} onChangeText={(v) => set("step", v)} keyboardType="decimal-pad" error={errors.step} />}
        {preview && !roundup && <Text style={{ color: colors.primary, fontWeight: "500" }}>{preview}</Text>}
        {editing && d.mode === "incremental" && <SwitchRow label={t("savings.resetCount")} value={d.reset} onChange={(v) => set("reset", v)} />}

        <SwitchRow label={t("savings.endDate")} help={t("savings.endDateHelp")} value={d.endDate !== undefined} onChange={(on) => set("endDate", on ? noon(Date.now() + 180 * 86_400_000) : undefined)} />
        {d.endDate !== undefined && (
          <>
            <DateField label={t("savings.endDate")} value={d.endDate} onChange={(v) => set("endDate", v)} error={errors.endDate} />
            <AmountField label={t("savings.goal")} value={d.goal} onChangeText={(v) => set("goal", v)} keyboardType="decimal-pad" placeholder={t("common.optional")} error={errors.goal} />
          </>
        )}
        {projection && (
          <Card style={{ backgroundColor: colors.primarySoft }}>
            <Text style={{ color: colors.text }}>
              {t("savings.projected")}: <Text style={{ fontWeight: "700" }}>{money(projection.projected)}</Text>
            </Text>
            <Help>{t(`savings.basis.${projection.basis}`, { count: projection.remainingDeposits })}</Help>
            {projection.status && projection.status !== "done" && (
              <Text style={{ fontWeight: "600", color: projection.status === "good" ? colors.income : projection.status === "tight" ? colors.warning : colors.expense }}>
                {projection.status === "good" ? t("savings.status.good") : t(`savings.status.${projection.status}`, { amount: money(projection.shortfall ?? 0) })}
              </Text>
            )}
            {projection.suggested ? <Help>{t(d.mode === "fixed" ? "savings.suggestFixed" : "savings.suggestStep", { amount: money(projection.suggested) })}</Help> : null}
          </Card>
        )}

        <SwitchRow label={t("savings.confirm")} help={t("savings.confirmHelp")} value={d.confirm} onChange={(v) => set("confirm", v)} />
        <Help>{scheduled ? t("savings.helpSchedule") : roundup ? t("savings.helpRoundup") : t("savings.help")}</Help>

        <Button label={saving ? t("common.saving") : t("common.save")} onPress={save} disabled={saving} />
        {editing && (
          <View>
            <Button
              kind="danger"
              icon="delete-outline"
              label={t("common.delete")}
              onPress={() =>
                confirm(t("common.delete"), t("common.confirmDelete", { name: editing.name }), t("common.delete"), async () => {
                  try {
                    await savingsRepo.remove(db, uid, editing.id);
                    router.back();
                  } catch (e) {
                    showSaveError(e, t);
                  }
                }, t("common.cancel"))
              }
            />
          </View>
        )}
      </Screen>
    </KeyboardAvoidingView>
  );
}
