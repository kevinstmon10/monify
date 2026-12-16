"use client";

import { AmountField } from "@/components/ui/AmountField";
import AddRounded from "@mui/icons-material/AddRounded";
import ArrowForwardRounded from "@mui/icons-material/ArrowForwardRounded";
import EventRepeatRounded from "@mui/icons-material/EventRepeatRounded";
import CheckCircleOutlineRounded from "@mui/icons-material/CheckCircleOutlineRounded";
import EmojiEventsOutlined from "@mui/icons-material/EmojiEventsOutlined";
import ErrorOutlineRounded from "@mui/icons-material/ErrorOutlineRounded";
import WarningAmberRounded from "@mui/icons-material/WarningAmberRounded";
import DeleteOutlineRounded from "@mui/icons-material/DeleteOutlineRounded";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Card from "@mui/material/Card";
import CardActionArea from "@mui/material/CardActionArea";
import Checkbox from "@mui/material/Checkbox";
import FormControlLabel from "@mui/material/FormControlLabel";
import IconButton from "@mui/material/IconButton";
import InputAdornment from "@mui/material/InputAdornment";
import LinearProgress from "@mui/material/LinearProgress";
import MenuItem from "@mui/material/MenuItem";
import Stack from "@mui/material/Stack";
import Switch from "@mui/material/Switch";
import TextField from "@mui/material/TextField";
import ToggleButton from "@mui/material/ToggleButton";
import ToggleButtonGroup from "@mui/material/ToggleButtonGroup";
import Tooltip from "@mui/material/Tooltip";
import Typography from "@mui/material/Typography";
import Link from "next/link";
import { useState } from "react";
import { savingsRepo } from "@core/services/finance";
import type { SavingsFrequency, SavingsMode, SavingsRule, SavingsTrigger } from "@core/types/finance";
import { categoryPath, categoryWithChildren } from "@core/utils/categories";
import { amountInput, toMinorUnits } from "@core/utils/money";
import { fromDateInput, toDateInput } from "@core/utils/dates";
import {
  isScheduled,
  nextSavingsAmount,
  projectSavings,
  rollForward,
  savingsAnchor,
  SAVINGS_FREQUENCIES,
  savingsSeq,
}  from "@core/utils/savings";
import { savingsAmountAt, savingsEndExclusive, type SavingsProjection } from "@core/utils/savings";
import { CategoryAvatar } from "@/components/ui/CategoryAvatar";
import { categoryMenuItems } from "@/components/ui/categoryMenuItems";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { EmptyState } from "@/components/ui/EmptyState";
import { FormDialog } from "@/components/ui/FormDialog";
import { PageHeader } from "@/components/ui/PageHeader";
import { useFinance } from "@/features/data/FinanceDataProvider";
import { usePreferences } from "@/features/preferences/PreferencesProvider";
import { saveErrorMessage } from "@/lib/errors";
import { firestore } from "@/lib/firebase/client";

interface Draft {
  name: string;
  trigger: SavingsTrigger;
  categoryId: string;
  fromAccountId: string;
  frequency: SavingsFrequency;
  /** Primera fecha (calendario). */
  startDate: string;
  accountId: string;
  mode: SavingsMode;
  amount: string;
  step: string;
  reset: boolean;
  /** Pedir confirmación en el Resumen. */
  confirm: boolean;
  /** "" = sin fecha fin. */
  endDate: string;
  goal: string;
}

type FieldErrors = Partial<Record<"name" | "categoryId" | "fromAccountId" | "startDate" | "accountId" | "amount" | "step" | "endDate" | "goal", string>>;

const STATUS_UI = {
  good: { color: "success", Icon: CheckCircleOutlineRounded },
  done: { color: "success", Icon: EmojiEventsOutlined },
  tight: { color: "warning", Icon: WarningAmberRounded },
  behind: { color: "error", Icon: ErrorOutlineRounded },
} as const;

const PREVIEW_COUNT = 4;

export default function SavingsPage() {
  const { t, locale } = usePreferences();
  const { uid, savings, accounts, accountById, categories, categoryTree, categoryById, transactions, recurring, money, currency, numLocale } =
    useFinance();
  const dateFmt = new Intl.DateTimeFormat(locale, { day: "numeric", month: "short", year: "numeric" });
  const shortDate = new Intl.DateTimeFormat(locale, { day: "numeric", month: "short" });
  const project = (r: SavingsRule) => projectSavings(r, transactions, recurring, categoryWithChildren(r.categoryId, categories));

  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<SavingsRule | null>(null);
  const [draft, setDraft] = useState<Draft>(emptyDraft());
  const [errors, setErrors] = useState<FieldErrors>({});
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [toDelete, setToDelete] = useState<SavingsRule | null>(null);

  const incomeTree = categoryTree.filter((n) => n.category.kind === "income");
  // Las compartidas no: el ahorro se registra solo en tus datos.
  const activeAccounts = accounts.filter((a) => !a.archived && !a.sharedId);
  const totalSaved = savings.reduce((s, r) => s + r.totalSaved, 0);
  const canCreate = incomeTree.length > 0 && activeAccounts.length > 1;

  function emptyDraft(): Draft {
    return {
      name: "",
      trigger: "deposit",
      categoryId: "",
      fromAccountId: "",
      frequency: "semimonthly",
      startDate: toDateInput(Date.now()),
      accountId: "",
      mode: "fixed",
      confirm: true, amount: "", step: "", reset: false, endDate: "", goal: "" };
  }

  function openNew() {
    const salary = incomeTree.find((n) => n.category.id === "def_salary") ?? incomeTree[0];
    const savingsAcc = activeAccounts.find((a) => a.type === "savings") ?? activeAccounts[1] ?? activeAccounts[0];
    setEditing(null);
    const fromAcc = activeAccounts.find((a) => a.id !== savingsAcc?.id);
    setDraft({
      ...emptyDraft(),
      categoryId: salary?.category.id ?? "",
      accountId: savingsAcc?.id ?? "",
      fromAccountId: fromAcc?.id ?? "",
    });
    setOpen(true);
  }

  function openEdit(r: SavingsRule) {
    setEditing(r);
    setDraft({
      name: r.name,
      trigger: r.trigger ?? "deposit",
      categoryId: r.categoryId || (incomeTree[0]?.category.id ?? ""),
      fromAccountId: r.fromAccountId ?? activeAccounts.find((a) => a.id !== r.accountId)?.id ?? "",
      frequency: r.frequency ?? "semimonthly",
      startDate: toDateInput(r.nextRun ?? Date.now()),
      accountId: r.accountId,
      mode: r.mode,
      amount: amountInput(r.amount, numLocale),
      step: r.step ? amountInput(r.step, numLocale) : "",
      reset: false,
      confirm: Boolean(r.confirm),
      endDate: r.endDate !== undefined ? toDateInput(r.endDate) : "",
      goal: r.goal ? amountInput(r.goal, numLocale) : "",
    });
    setOpen(true);
  }

  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setDraft((d) => ({ ...d, [k]: v }));

  /** Convierte un campo de monto; `undefined` si no es válido. */
  function parse(value: string, allowZero = false): { minor?: number; err?: string } {
    try {
      const minor = toMinorUnits(value || (allowZero ? "0" : ""), numLocale);
      if (minor < 0 || (!allowZero && minor === 0)) return { err: t("tx.positiveAmount") };
      return { minor };
    } catch {
      return { err: t("tx.invalidAmount") };
    }
  }

  const amountParsed = draft.amount ? parse(draft.amount) : {};
  const stepParsed = draft.mode === "incremental" && draft.step ? parse(draft.step, true) : {};
  const previewCount = editing && !draft.reset ? savingsSeq(editing) : 0;
  const preview =
    amountParsed.minor === undefined
      ? null
      : draft.mode === "fixed"
        ? t("savings.previewFixed", { amount: money(amountParsed.minor) })
        : stepParsed.minor === undefined && draft.step
          ? null
          : t("savings.preview", {
              amounts: Array.from({ length: PREVIEW_COUNT }, (_, i) =>
                money(savingsAmountAt({ mode: "incremental", amount: amountParsed.minor!, step: stepParsed.minor ?? 0 }, previewCount + i)),
              ).join(", "),
            });

  const scheduled = draft.trigger === "schedule";
  const roundup = draft.trigger === "roundup";
  const goalParsed = draft.endDate && draft.goal ? parse(draft.goal) : {};
  const formProjection: SavingsProjection | null =
    draft.endDate && amountParsed.minor !== undefined && draft.accountId && (scheduled ? draft.startDate : draft.categoryId)
      ? projectSavings(
          {
            id: editing?.id ?? "draft",
            name: draft.name,
            trigger: draft.trigger,
            categoryId: scheduled ? "" : draft.categoryId,
            fromAccountId: draft.fromAccountId,
            frequency: draft.frequency,
            nextRun: scheduled ? fromDateInput(draft.startDate) : undefined,
            accountId: draft.accountId,
            mode: draft.mode,
            amount: amountParsed.minor,
            step: stepParsed.minor ?? 0,
            appliedCount: editing?.appliedCount ?? 0,
            seq: previewCount,
            pending: editing?.pending,
            totalSaved: editing?.totalSaved ?? 0,
            cursor: editing?.cursor ?? Date.now(),
            active: editing?.active ?? true,
            endDate: fromDateInput(draft.endDate),
            goal: goalParsed.minor,
            createdAt: 0,
            updatedAt: 0,
          },
          transactions,
          recurring,
          categoryWithChildren(draft.categoryId, categories),
        )
      : null;

  async function submit() {
    setError(null);
    const amount = parse(draft.amount);
    const step = draft.mode === "incremental" ? parse(draft.step) : {};
    const errs: FieldErrors = {
      name: draft.name.trim() ? undefined : t("common.required"),
      categoryId: scheduled || roundup || draft.categoryId ? undefined : t("common.required"),
      fromAccountId: !scheduled && !roundup
        ? undefined
        : !draft.fromAccountId
          ? t("common.required")
          : draft.fromAccountId === draft.accountId
            ? t("savings.sameFromTo")
            : undefined,
      startDate: !scheduled
        ? undefined
        : !draft.startDate
          ? t("common.required")
          : fromDateInput(draft.startDate) < fromDateInput(toDateInput(Date.now())) &&
              !(editing?.nextRun !== undefined && toDateInput(editing.nextRun) === draft.startDate)
            ? t("savings.startInPast")
            : undefined,
      accountId: draft.accountId ? undefined : t("common.required"),
      amount: amount.err,
      step: step.err,
      endDate: draft.endDate && fromDateInput(draft.endDate) < fromDateInput(toDateInput(Date.now())) ? t("savings.endInPast") : undefined,
      goal: draft.endDate && draft.goal ? parse(draft.goal).err : undefined,
    };
    const clean = Object.fromEntries(Object.entries(errs).filter(([, v]) => v)) as FieldErrors;
    setErrors(clean);
    if (Object.keys(clean).length || amount.minor === undefined) return;

    // Cambiar la primera fecha (o pasar a calendario) reprograma el próximo apartado.
    const startMillis = fromDateInput(draft.startDate);
    const nextRun = !scheduled
      ? undefined
      : editing && isScheduled(editing) && editing.nextRun !== undefined && toDateInput(editing.nextRun) === draft.startDate && editing.frequency === draft.frequency
        ? editing.nextRun
        : startMillis;
    const data = {
      name: draft.name.trim(),
      trigger: draft.trigger,
      categoryId: scheduled || roundup ? "" : draft.categoryId,
      accountId: draft.accountId,
      mode: roundup ? ("fixed" as const) : draft.mode,
      amount: amount.minor,
    };
    const endDate = draft.endDate ? fromDateInput(draft.endDate) : undefined;
    const goal = draft.endDate && draft.goal ? parse(draft.goal).minor : undefined;
    setSaving(true);
    try {
      if (editing) {
        await savingsRepo.update(firestore(), uid, editing.id, {
          ...data,
          step: draft.mode === "incremental" ? step.minor : null,
          fromAccountId: scheduled || roundup ? draft.fromAccountId : null,
          frequency: scheduled ? draft.frequency : null,
          nextRun: nextRun ?? null,
          // Fecha sin cambios: conserva el ancla; fecha nueva: su día es el ancla.
          anchorDay: nextRun === undefined ? null : nextRun === editing.nextRun ? (editing.anchorDay ?? null) : new Date(nextRun).getDate(),
          // Al cambiar a depósito o redondeo, solo cuentan los movimientos desde ahora.
          ...(!scheduled && (editing.trigger ?? "deposit") !== draft.trigger ? { cursor: Date.now() } : {}),
          endDate: endDate ?? null,
          goal: goal ?? null,
          confirm: draft.confirm,
          ...(draft.reset ? { appliedCount: 0, seq: 0 } : {}),
        });
      } else {
        await savingsRepo.create(firestore(), uid, {
          ...data,
          ...(draft.mode === "incremental" ? { step: step.minor } : {}),
          ...(endDate !== undefined ? { endDate } : {}),
          ...(scheduled && nextRun !== undefined ? { fromAccountId: draft.fromAccountId, frequency: draft.frequency, nextRun, anchorDay: new Date(nextRun).getDate() } : {}),
          ...(roundup ? { fromAccountId: draft.fromAccountId } : {}),
          ...(goal !== undefined ? { goal } : {}),
          confirm: draft.confirm,
          appliedCount: 0,
          seq: 0,
          totalSaved: 0,
          cursor: Date.now(),
          active: true,
        });
      }
      setOpen(false);
    } catch (e) {
      console.error(e);
      setError(saveErrorMessage(e, t));
    } finally {
      setSaving(false);
    }
  }

  const describe = (r: SavingsRule) =>
    r.mode === "fixed"
      ? t("savings.fixedDesc", { amount: money(r.amount) })
      : t("savings.incrementalDesc", { amount: money(r.amount), step: money(r.step ?? 0) });

  return (
    <>
      <PageHeader
        title={t("nav.savings")}
        actions={
          <Tooltip title={canCreate ? "" : incomeTree.length === 0 ? t("savings.noIncomeCategories") : t("savings.needTwoAccounts")}>
            <span>
              <Button variant="contained" startIcon={<AddRounded />} onClick={openNew} disabled={!canCreate}>
                {t("savings.new")}
              </Button>
            </span>
          </Tooltip>
        }
      />

      {savings.length > 0 && (
        <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
          {t("savings.totalAll")}:{" "}
          <Box component="span" sx={{ color: "text.primary", fontWeight: 500 }}>
            {money(totalSaved)}
          </Box>
        </Typography>
      )}

      {savings.length === 0 ? (
        <Card>
          <EmptyState
            title={t("savings.emptyTitle")}
            description={t("savings.emptyDesc")}
            action={
              canCreate ? undefined : (
                <Stack spacing={1.5} sx={{ alignItems: "center" }}>
                  <Typography variant="body2" color="warning.main" sx={{ fontWeight: 500 }}>
                    {incomeTree.length === 0 ? t("savings.noIncomeCategories") : t("savings.needTwoAccounts")}
                  </Typography>
                  {incomeTree.length > 0 && (
                    <Button component={Link} href="/accounts" variant="outlined">
                      {t("savings.goAccounts")}
                    </Button>
                  )}
                </Stack>
              )
            }
          />
        </Card>
      ) : (
        <Box sx={{ display: "grid", gap: 1.5, gridTemplateColumns: { xs: "1fr", md: "1fr 1fr" } }}>
          {savings.map((r) => {
            const category = categoryById.get(r.categoryId);
            const account = accountById.get(r.accountId);
            const sched = isScheduled(r);
            const source = sched || r.trigger === "roundup"
              ? `${r.trigger === "roundup" ? `${t("savings.triggerRoundup")} · ` : ""}${accountById.get(r.fromAccountId ?? "")?.name ?? "—"}`
              : category
                ? categoryPath(category, categoryById)
                : "—";
            return (
              <Card key={r.id} sx={{ position: "relative" }}>
                <CardActionArea onClick={() => openEdit(r)} sx={{ p: 2.5, pr: 13, opacity: r.active ? 1 : 0.55 }}>
                  <Box sx={{ display: "flex", alignItems: "center", gap: 1.5, mb: 2 }}>
                    {sched ? (
                      <Box
                        sx={{
                          width: 40,
                          height: 40,
                          borderRadius: "50%",
                          display: "grid",
                          placeItems: "center",
                          bgcolor: "action.selected",
                          color: "primary.main",
                          flexShrink: 0,
                        }}
                      >
                        <EventRepeatRounded fontSize="small" />
                      </Box>
                    ) : (
                      <CategoryAvatar category={category} />
                    )}
                    <Box sx={{ flex: 1, minWidth: 0 }}>
                      <Typography noWrap sx={{ fontWeight: 500 }}>
                        {r.name}
                      </Typography>
                      <Typography variant="body2" color="text.secondary" noWrap sx={{ display: "flex", alignItems: "center", gap: 0.5 }}>
                        {source}
                        <ArrowForwardRounded sx={{ fontSize: 14 }} aria-label="→" />
                        {account?.name ?? "—"}
                      </Typography>
                    </Box>
                  </Box>
                  <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>
                    {sched && r.frequency ? `${t(`savings.freq.${r.frequency}`)} · ` : ""}
                    {describe(r)}
                  </Typography>
                  <Box sx={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 2 }}>
                    <Box>
                      <Typography variant="caption" color="text.secondary">
                        {isEnded(r)
                          ? t("savings.ended")
                          : !r.active
                            ? t("savings.paused")
                            : sched && r.nextRun !== undefined
                              ? t("savings.nextOn", { date: shortDate.format(r.nextRun) })
                              : t("savings.next")}
                      </Typography>
                      <Typography sx={{ fontWeight: 500 }}>{money(nextSavingsAmount(r))}</Typography>
                    </Box>
                    <Box>
                      <Typography variant="caption" color="text.secondary">
                        {t("savings.total")} · {t("savings.applied", { count: r.appliedCount })}
                        {r.pending?.length ? ` · ${t("savings.pendingCount", { count: r.pending.length })}` : ""}
                        {r.skippedCount ? ` · ${t("savings.skippedCount", { count: r.skippedCount })}` : ""}
                      </Typography>
                      <Typography sx={{ fontWeight: 500, color: "success.main" }}>{money(r.totalSaved)}</Typography>
                    </Box>
                  </Box>
                  {r.endDate !== undefined && (
                    <GoalProgress rule={r} projection={project(r)} money={money} endLabel={dateFmt.format(r.endDate)} t={t} />
                  )}
                </CardActionArea>
                <Box sx={{ position: "absolute", top: 12, right: 12, display: "flex", alignItems: "center" }}>
                  <Tooltip title={r.active ? t("savings.pause") : t("savings.resume")}>
                    <Switch
                      checked={r.active}
                      onChange={(e) =>
                        void savingsRepo.update(firestore(), uid, r.id, {
                          active: e.target.checked,
                          // Al reanudar no se aparta lo que ocurrió durante la pausa.
                          ...(e.target.checked
                            ? sched && r.frequency && r.nextRun !== undefined
                              ? { nextRun: rollForward(r.nextRun, r.frequency, Date.now(), savingsAnchor(r)) }
                              : { cursor: Date.now() }
                            : {}),
                        })
                      }
                      slotProps={{ input: { "aria-label": `${r.active ? t("savings.pause") : t("savings.resume")}: ${r.name}` } }}
                    />
                  </Tooltip>
                  <Tooltip title={t("common.delete")}>
                    <IconButton aria-label={`${t("common.delete")}: ${r.name}`} onClick={() => setToDelete(r)} sx={{ color: "text.secondary" }}>
                      <DeleteOutlineRounded fontSize="small" />
                    </IconButton>
                  </Tooltip>
                </Box>
              </Card>
            );
          })}
        </Box>
      )}

      <FormDialog
        open={open}
        title={editing ? t("savings.edit") : t("savings.new")}
        maxWidth="sm"
        saving={saving}
        error={error}
        onClose={() => setOpen(false)}
        onSubmit={submit}
        onExited={() => { setErrors({}); setError(null); }}
      >
        <Stack spacing={2.5}>
          <TextField
            label={t("savings.name")}
            placeholder={t("savings.namePlaceholder")}
            value={draft.name}
            onChange={(e) => set("name", e.target.value)}
            error={Boolean(errors.name)}
            helperText={errors.name}
            required
            autoFocus
            fullWidth
            size="medium"
          />
          <Box>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }} id="savings-trigger-label">
              {t("savings.when")}
            </Typography>
            <ToggleButtonGroup
              exclusive
              fullWidth
              color="primary"
              value={draft.trigger}
              onChange={(_, v: SavingsTrigger | null) => v && set("trigger", v)}
              aria-labelledby="savings-trigger-label"
            >
              <ToggleButton value="deposit">{t("savings.triggerDeposit")}</ToggleButton>
              <ToggleButton value="schedule">{t("savings.triggerSchedule")}</ToggleButton>
              <ToggleButton value="roundup">{t("savings.triggerRoundup")}</ToggleButton>
            </ToggleButtonGroup>
          </Box>

          {scheduled ? (
            <>
              <TextField
                select
                label={t("savings.fromAccount")}
                value={draft.fromAccountId}
                onChange={(e) => set("fromAccountId", e.target.value)}
                error={Boolean(errors.fromAccountId)}
                helperText={errors.fromAccountId}
                fullWidth
                size="medium"
              >
                {activeAccounts.map((a) => (
                  <MenuItem key={a.id} value={a.id}>
                    {a.name}
                  </MenuItem>
                ))}
              </TextField>
              <Box sx={{ display: "grid", gap: 2, gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr" } }}>
                <TextField
                  select
                  label={t("savings.frequency")}
                  value={draft.frequency}
                  onChange={(e) => set("frequency", e.target.value as SavingsFrequency)}
                  helperText={draft.frequency === "semimonthly" ? t("savings.semimonthlyHelp") : undefined}
                  fullWidth
                  size="medium"
                >
                  {SAVINGS_FREQUENCIES.map((f) => (
                    <MenuItem key={f} value={f}>
                      {t(`savings.freq.${f}`)}
                    </MenuItem>
                  ))}
                </TextField>
                <TextField
                  type="date"
                  label={editing && isScheduled(editing) ? t("savings.nextDate") : t("savings.startDate")}
                  value={draft.startDate}
                  onChange={(e) => e.target.value && set("startDate", e.target.value)}
                  error={Boolean(errors.startDate)}
                  helperText={errors.startDate}
                  fullWidth
                  size="medium"
                  slotProps={{ inputLabel: { shrink: true }, htmlInput: { min: toDateInput(Date.now()) } }}
                />
              </Box>
            </>
          ) : roundup ? (
            <TextField
              select
              label={t("savings.roundupFrom")}
              value={draft.fromAccountId}
              onChange={(e) => set("fromAccountId", e.target.value)}
              error={Boolean(errors.fromAccountId)}
              helperText={errors.fromAccountId}
              fullWidth
              size="medium"
            >
              {activeAccounts.map((a) => (
                <MenuItem key={a.id} value={a.id}>
                  {a.name}
                </MenuItem>
              ))}
            </TextField>
          ) : (
          <TextField
            select
            label={t("savings.trigger")}
            value={draft.categoryId}
            onChange={(e) => set("categoryId", e.target.value)}
            error={Boolean(errors.categoryId)}
            helperText={errors.categoryId}
            fullWidth
            size="medium"
            slotProps={{
              select: {
                renderValue: (id) => {
                  const c = categoryById.get(id as string);
                  return c ? (
                    <Box sx={{ display: "flex", alignItems: "center", gap: 1.5 }}>
                      <CategoryAvatar category={c} size={24} />
                      {categoryPath(c, categoryById)}
                    </Box>
                  ) : null;
                },
              },
            }}
          >
            {categoryMenuItems(incomeTree)}
          </TextField>
          )}
          <TextField
            select
            label={t("savings.destination")}
            value={draft.accountId}
            onChange={(e) => set("accountId", e.target.value)}
            error={Boolean(errors.accountId)}
            helperText={errors.accountId ?? (scheduled ? undefined : t("savings.sameAccount"))}
            fullWidth
            size="medium"
          >
            {activeAccounts.map((a) => (
              <MenuItem key={a.id} value={a.id}>
                {a.name}
              </MenuItem>
            ))}
          </TextField>

          <Box sx={{ display: roundup ? "none" : undefined }}>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }} id="savings-mode-label">
              {t("savings.mode")}
            </Typography>
            <ToggleButtonGroup
              exclusive
              fullWidth
              color="primary"
              value={draft.mode}
              onChange={(_, v: SavingsMode | null) => v && set("mode", v)}
              aria-labelledby="savings-mode-label"
            >
              <ToggleButton value="fixed">{t("savings.mode.fixed")}</ToggleButton>
              <ToggleButton value="incremental">{t("savings.mode.incremental")}</ToggleButton>
            </ToggleButtonGroup>
          </Box>

          <Box sx={{ display: "grid", gap: 2, gridTemplateColumns: { xs: "1fr", sm: draft.mode === "incremental" ? "1fr 1fr" : "1fr" } }}>
            <AmountField
              label={roundup ? t("savings.roundupUnit") : draft.mode === "fixed" ? t("savings.amountFixed") : t("savings.amountInitial")}
              value={draft.amount}
              onValueChange={(v) => set("amount", v)}
              error={Boolean(errors.amount)}
              helperText={errors.amount}
              required
              fullWidth
              size="medium"
              slotProps={{
                htmlInput: { inputMode: "decimal" },
                input: { startAdornment: <InputAdornment position="start">{currency}</InputAdornment> },
              }}
            />
            {!roundup && draft.mode === "incremental" && (
              <AmountField
                label={t("savings.step")}
                value={draft.step}
                onValueChange={(v) => set("step", v)}
                error={Boolean(errors.step)}
                helperText={errors.step}
                required
                fullWidth
                size="medium"
                slotProps={{
                  htmlInput: { inputMode: "decimal" },
                  input: { startAdornment: <InputAdornment position="start">+</InputAdornment> },
                }}
              />
            )}
          </Box>

          {preview && (
            <Typography variant="body2" sx={{ fontWeight: 500, mt: -1 }} aria-live="polite">
              {preview}
            </Typography>
          )}

          <Box sx={{ display: "grid", gap: 2, gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr" } }}>
            <TextField
              type="date"
              label={t("savings.endDate")}
              value={draft.endDate}
              onChange={(e) => set("endDate", e.target.value)}
              error={Boolean(errors.endDate)}
              helperText={errors.endDate ?? t("savings.endDateHelp")}
              fullWidth
              size="medium"
              slotProps={{ inputLabel: { shrink: true }, htmlInput: { min: toDateInput(Date.now()) } }}
            />
            <AmountField
              label={t("savings.goal")}
              value={draft.goal}
              onValueChange={(v) => set("goal", v)}
              error={Boolean(errors.goal)}
              helperText={errors.goal ?? (draft.endDate ? t("common.optional") : t("savings.goalNeedsEnd"))}
              disabled={!draft.endDate}
              fullWidth
              size="medium"
              slotProps={{
                htmlInput: { inputMode: "decimal" },
                input: { startAdornment: <InputAdornment position="start">{currency}</InputAdornment> },
              }}
            />
          </Box>

          {formProjection && (
            <ProjectionSummary projection={formProjection} goal={goalParsed.minor} mode={draft.mode} money={money} t={t} />
          )}

          <FormControlLabel
            control={<Switch checked={draft.confirm} onChange={(e) => set("confirm", e.target.checked)} />}
            label={
              <Box>
                <Typography variant="body2" sx={{ fontWeight: 500 }}>
                  {t("savings.confirm")}
                </Typography>
                <Typography variant="caption" color="text.secondary">
                  {t("savings.confirmHelp")}
                </Typography>
              </Box>
            }
            sx={{ alignItems: "flex-start", mx: 0, gap: 1, "& .MuiSwitch-root": { mt: -0.5 } }}
          />

          {editing && draft.mode === "incremental" && savingsSeq(editing) > 0 && (
            <FormControlLabel
              control={<Checkbox checked={draft.reset} onChange={(e) => set("reset", e.target.checked)} />}
              label={t("savings.resetCount")}
            />
          )}

          <Typography variant="body2" color="text.secondary">
            {scheduled ? t("savings.helpSchedule") : roundup ? t("savings.helpRoundup") : t("savings.help")}
          </Typography>
        </Stack>
      </FormDialog>

      <ConfirmDialog
        open={Boolean(toDelete)}
        title={t("common.delete")}
        message={t("common.confirmDelete", { name: toDelete?.name ?? "" })}
        onConfirm={() => savingsRepo.remove(firestore(), uid, toDelete!.id)}
        onClose={() => setToDelete(null)}
      />
    </>
  );
}

type T = ReturnType<typeof usePreferences>["t"];

function isEnded(r: SavingsRule, now = Date.now()): boolean {
  const end = savingsEndExclusive(r);
  return end !== undefined && now >= end;
}

/** Estimado al finalizar + si vamos bien o mal + sugerencia para lograr la meta. */
function ProjectionSummary({
  projection,
  goal,
  mode,
  money,
  t,
}: {
  projection: SavingsProjection;
  goal?: number;
  mode: SavingsMode;
  money: (n: number) => string;
  t: T;
}) {
  const ui = projection.status ? STATUS_UI[projection.status] : null;
  return (
    <Box aria-live="polite">
      <Typography variant="body2">
        {t("savings.projected")}:{" "}
        <Box component="span" sx={{ fontWeight: 600 }}>
          {money(projection.projected)}
        </Box>
        {goal ? ` / ${money(goal)}` : ""}
      </Typography>
      <Typography variant="caption" color="text.secondary" sx={{ display: "block" }}>
        {t(`savings.basis.${projection.basis}`, { count: projection.remainingDeposits })}
      </Typography>
      {ui && projection.status && (
        <Typography
          variant="body2"
          sx={{ mt: 0.75, display: "flex", alignItems: "center", gap: 0.5, color: `${ui.color}.main`, fontWeight: 500 }}
        >
          <ui.Icon sx={{ fontSize: 18 }} />
          {projection.status === "behind" || projection.status === "tight"
            ? t(`savings.status.${projection.status}`, { amount: money(projection.shortfall ?? 0) })
            : t(`savings.status.${projection.status}`)}
        </Typography>
      )}
      {projection.suggested !== undefined && projection.suggested > 0 && (
        <Typography variant="caption" color="text.secondary" sx={{ display: "block", mt: 0.25 }}>
          {t(mode === "fixed" ? "savings.suggestFixed" : "savings.suggestStep", { amount: money(projection.suggested) })}
        </Typography>
      )}
    </Box>
  );
}

function GoalProgress({
  rule,
  projection,
  money,
  endLabel,
  t,
}: {
  rule: SavingsRule;
  projection: SavingsProjection | null;
  money: (n: number) => string;
  endLabel: string;
  t: T;
}) {
  const ended = isEnded(rule);
  const ui = projection?.status ? STATUS_UI[projection.status] : null;
  const ratio = rule.goal ? Math.min(rule.totalSaved / rule.goal, 1) : 0;
  return (
    <Box sx={{ mt: 2, pt: 2, borderTop: 1, borderColor: "divider" }}>
      <Box sx={{ display: "flex", justifyContent: "space-between", gap: 1, mb: rule.goal ? 1 : 0 }}>
        <Typography variant="caption" color="text.secondary">
          {ended ? t("savings.endedOn", { date: endLabel }) : t("savings.until", { date: endLabel })}
        </Typography>
        {rule.goal ? (
          <Typography variant="caption" color="text.secondary">
            {t("savings.goalLabel", { amount: money(rule.goal) })}
          </Typography>
        ) : null}
      </Box>
      {rule.goal ? (
        <LinearProgress
          variant="determinate"
          value={ratio * 100}
          color={ui?.color ?? "primary"}
          aria-label={t("savings.goalLabel", { amount: money(rule.goal) })}
        />
      ) : null}
      {projection && !ended && (
        <Typography variant="body2" sx={{ mt: 1 }}>
          {t("savings.projected")}:{" "}
          <Box component="span" sx={{ fontWeight: 600 }}>
            {money(projection.projected)}
          </Box>
        </Typography>
      )}
      {ui && projection?.status && (
        <Typography
          variant="body2"
          sx={{ mt: 0.5, display: "flex", alignItems: "center", gap: 0.5, color: `${ui.color}.main`, fontWeight: 500 }}
        >
          <ui.Icon sx={{ fontSize: 18 }} />
          {projection.status === "behind" || projection.status === "tight"
            ? t(ended ? "savings.status.missed" : `savings.status.${projection.status}`, { amount: money(projection.shortfall ?? 0) })
            : t(`savings.status.${projection.status}`)}
        </Typography>
      )}
      {!ended && projection?.suggested !== undefined && projection.suggested > 0 && (
        <Typography variant="caption" color="text.secondary" sx={{ display: "block", mt: 0.25 }}>
          {t(rule.mode === "fixed" ? "savings.suggestFixed" : "savings.suggestStep", { amount: money(projection.suggested) })}
        </Typography>
      )}
    </Box>
  );
}
