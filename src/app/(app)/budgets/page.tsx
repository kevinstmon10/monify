"use client";

import AddRounded from "@mui/icons-material/AddRounded";
import DeleteOutlineRounded from "@mui/icons-material/DeleteOutlineRounded";
import ErrorOutlineRounded from "@mui/icons-material/ErrorOutlineRounded";
import WarningAmberRounded from "@mui/icons-material/WarningAmberRounded";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Card from "@mui/material/Card";
import CardActionArea from "@mui/material/CardActionArea";
import IconButton from "@mui/material/IconButton";
import InputAdornment from "@mui/material/InputAdornment";
import LinearProgress from "@mui/material/LinearProgress";
import MenuItem from "@mui/material/MenuItem";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Tooltip from "@mui/material/Tooltip";
import Typography from "@mui/material/Typography";
import { useMemo, useState } from "react";
import { budgetsRepo } from "@core/services/finance";
import type { Budget } from "@core/types/finance";
import { categoryPath, categoryWithChildren } from "@core/utils/categories";
import { startOfMonth } from "@core/utils/dates";
import { amountInput, budgetProgress, toMinorUnits } from "@core/utils/money";
import { CategoryAvatar } from "@/components/ui/CategoryAvatar";
import { categoryMenuItems } from "@/components/ui/categoryMenuItems";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { EmptyState } from "@/components/ui/EmptyState";
import { FormDialog } from "@/components/ui/FormDialog";
import { MonthSwitcher } from "@/components/ui/MonthSwitcher";
import { PageHeader } from "@/components/ui/PageHeader";
import { useFinance } from "@/features/data/FinanceDataProvider";
import { useT } from "@/features/preferences/PreferencesProvider";
import { saveErrorMessage } from "@/lib/errors";
import { firestore } from "@/lib/firebase/client";
import { AmountField } from "@/components/ui/AmountField";

const STATUS_COLOR = { ok: "primary", warning: "warning", over: "error" } as const;

export default function BudgetsPage() {
  const t = useT();
  const { uid, budgets, categories, categoryTree, categoryById, transactions, money, currency, numLocale } = useFinance();
  const [month, setMonth] = useState(startOfMonth());

  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Budget | null>(null);
  const [categoryId, setCategoryId] = useState("");
  const [amount, setAmount] = useState("");
  const [fieldErr, setFieldErr] = useState<{ category?: boolean; amount?: string }>({});
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [toDelete, setToDelete] = useState<Budget | null>(null);

  const rows = useMemo(
    () =>
      budgets
        .filter((b) => categoryById.has(b.categoryId))
        .map((b) => ({ budget: b, category: categoryById.get(b.categoryId)!, ...budgetProgress(b, transactions, month, categoryWithChildren(b.categoryId, categories)) }))
        .sort((a, b) => b.ratio - a.ratio),
    [budgets, categories, categoryById, transactions, month],
  );
  const totalLimit = rows.reduce((s, r) => s + r.budget.amount, 0);
  const totalSpent = rows.reduce((s, r) => s + r.spent, 0);

  const used = new Set(budgets.map((b) => b.categoryId));
  const available = categories.filter((c) => c.kind === "expense" && (!used.has(c.id) || c.id === editing?.categoryId));

  function openNew() {
    setEditing(null);
    setCategoryId(available[0]?.id ?? "");
    setAmount("");
    setOpen(true);
  }
  function openEdit(b: Budget) {
    setEditing(b);
    setCategoryId(b.categoryId);
    setAmount(amountInput(b.amount, numLocale));
    setOpen(true);
  }

  async function submit() {
    setError(null);
    let minor: number | undefined;
    let amountErr: string | undefined;
    try {
      minor = toMinorUnits(amount, numLocale);
      if (minor <= 0) amountErr = t("tx.positiveAmount");
    } catch {
      amountErr = t("tx.invalidAmount");
    }
    setFieldErr({ category: !categoryId, amount: amountErr });
    if (!categoryId || amountErr || minor === undefined) return;
    setSaving(true);
    try {
      if (editing) await budgetsRepo.update(firestore(), uid, editing.id, { categoryId, amount: minor });
      else await budgetsRepo.create(firestore(), uid, { categoryId, amount: minor });
      setOpen(false);
    } catch (e) {
      console.error(e);
      setError(saveErrorMessage(e, t));
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <PageHeader
        title={t("nav.budgets")}
        actions={
          <Tooltip title={available.length === 0 && categories.length ? t("budgets.allBudgeted") : ""}>
            <span>
              <Button variant="contained" startIcon={<AddRounded />} onClick={openNew} disabled={available.length === 0}>
                {t("budgets.new")}
              </Button>
            </span>
          </Tooltip>
        }
      />

      <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 2, mb: 2 }}>
        <MonthSwitcher value={month} onChange={setMonth} />
        {rows.length > 0 && (
          <Typography variant="body2" color="text.secondary">
            {t("budgets.total")}:{" "}
            <Box component="span" sx={{ color: "text.primary", fontWeight: 500 }}>
              {t("budgets.spentOf", { spent: money(totalSpent), limit: money(totalLimit) })}
            </Box>
          </Typography>
        )}
      </Box>

      {rows.length === 0 ? (
        <Card>
          <EmptyState title={t("budgets.emptyTitle")} description={t("budgets.emptyDesc")} />
        </Card>
      ) : (
        <Box sx={{ display: "grid", gap: 1.5, gridTemplateColumns: { xs: "1fr", md: "1fr 1fr" } }}>
          {rows.map(({ budget, category, spent, limit, remaining, ratio, status }) => (
            <Card key={budget.id} sx={{ position: "relative" }}>
              <CardActionArea onClick={() => openEdit(budget)} sx={{ p: 2.5, pr: 7 }}>
                <Box sx={{ display: "flex", alignItems: "center", gap: 1.5, mb: 2 }}>
                  <CategoryAvatar category={category} />
                  <Box sx={{ flex: 1, minWidth: 0 }}>
                    <Typography noWrap sx={{ fontWeight: 500 }}>
                      {categoryPath(category, categoryById)}
                    </Typography>
                    <Typography variant="body2" color="text.secondary">
                      {t("budgets.spentOf", { spent: money(spent), limit: money(limit) })}
                    </Typography>
                  </Box>
                </Box>
                <LinearProgress
                  variant="determinate"
                  value={Math.min(ratio * 100, 100)}
                  color={STATUS_COLOR[status]}
                  aria-label={category.name}
                />
                <Typography
                  variant="body2"
                  sx={{
                    mt: 1,
                    display: "flex",
                    alignItems: "center",
                    gap: 0.5,
                    color: status === "ok" ? "text.secondary" : `${STATUS_COLOR[status]}.main`,
                    fontWeight: status === "ok" ? 400 : 500,
                  }}
                >
                  {status === "over" && <ErrorOutlineRounded sx={{ fontSize: 18 }} />}
                  {status === "warning" && <WarningAmberRounded sx={{ fontSize: 18 }} />}
                  {status === "over"
                    ? t("budgets.over", { amount: money(-remaining) })
                    : `${t("budgets.remaining", { amount: money(remaining) })}${status === "warning" ? ` · ${t("budgets.warning")}` : ""}`}
                </Typography>
              </CardActionArea>
              <Tooltip title={t("common.delete")}>
                <IconButton
                  aria-label={`${t("common.delete")}: ${category.name}`}
                  onClick={() => setToDelete(budget)}
                  sx={{ position: "absolute", top: 12, right: 12, color: "text.secondary" }}
                >
                  <DeleteOutlineRounded fontSize="small" />
                </IconButton>
              </Tooltip>
            </Card>
          ))}
        </Box>
      )}

      <FormDialog
        open={open}
        title={editing ? t("budgets.edit") : t("budgets.new")}
        saving={saving}
        error={error}
        onClose={() => setOpen(false)}
        onSubmit={submit}
        onExited={() => { setFieldErr({}); setError(null); }}
      >
        <Stack spacing={2.5}>
          <TextField
            select
            label={t("tx.category")}
            value={categoryId}
            onChange={(e) => setCategoryId(e.target.value)}
            error={fieldErr.category}
            helperText={fieldErr.category ? t("common.required") : undefined}
            fullWidth
            size="medium"
          >
            {categoryMenuItems(
              categoryTree.filter((n) => n.category.kind === "expense"),
              { isDisabled: (c) => !available.includes(c) },
            )}
          </TextField>
          <AmountField
            label={t("budgets.limit")}
            value={amount}
            onValueChange={(v) => setAmount(v)}
            error={Boolean(fieldErr.amount)}
            helperText={fieldErr.amount}
            required
            autoFocus
            fullWidth
            size="medium"
            slotProps={{
              htmlInput: { inputMode: "decimal" },
              input: { startAdornment: <InputAdornment position="start">{currency}</InputAdornment> },
            }}
          />
        </Stack>
      </FormDialog>

      <ConfirmDialog
        open={Boolean(toDelete)}
        title={t("common.delete")}
        message={t("common.confirmDelete", { name: categoryById.get(toDelete?.categoryId ?? "")?.name ?? "" })}
        onConfirm={() => budgetsRepo.remove(firestore(), uid, toDelete!.id)}
        onClose={() => setToDelete(null)}
      />
    </>
  );
}
