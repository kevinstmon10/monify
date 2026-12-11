"use client";

import Box from "@mui/material/Box";
import Chip from "@mui/material/Chip";
import InputAdornment from "@mui/material/InputAdornment";
import MenuItem from "@mui/material/MenuItem";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import ToggleButton from "@mui/material/ToggleButton";
import ToggleButtonGroup from "@mui/material/ToggleButtonGroup";
import { useMemo } from "react";
import type { TransactionType } from "@core/types/finance";
import { amountInput, toMinorUnits } from "@core/utils/money";
import { CategoryAvatar } from "@/components/ui/CategoryAvatar";
import { categoryMenuItems } from "@/components/ui/categoryMenuItems";
import { categoryPath } from "@core/utils/categories";
import { useFinance } from "@/features/data/FinanceDataProvider";
import { useT } from "@/features/preferences/PreferencesProvider";

/** Campos comunes a un movimiento y a una regla recurrente. */
export interface MovementDraft {
  type: TransactionType;
  amount: string;
  accountId: string;
  toAccountId: string;
  categoryId: string;
  note: string;
}

export type MovementErrors = Partial<Record<"amount" | "accountId" | "toAccountId", string>>;

export function emptyDraft(defaultAccountId = "", type: TransactionType = "expense"): MovementDraft {
  return { type, amount: "", accountId: defaultAccountId, toAccountId: "", categoryId: "", note: "" };
}

export function draftFrom(src: {
  type: TransactionType;
  amount: number;
  accountId: string;
  toAccountId?: string;
  categoryId?: string;
  note?: string;
}, numLocale?: string): MovementDraft {
  return {
    type: src.type,
    amount: amountInput(src.amount, numLocale),
    accountId: src.accountId,
    toAccountId: src.toAccountId ?? "",
    categoryId: src.categoryId ?? "",
    note: src.note ?? "",
  };
}

/** Valida el borrador. Devuelve los errores o el monto en centavos. */
export function validateDraft(
  d: MovementDraft,
  t: ReturnType<typeof useT>,
  numLocale?: string,
): { errors: MovementErrors; minor?: number } {
  const errors: MovementErrors = {};
  let minor: number | undefined;
  if (!d.amount.trim()) errors.amount = t("common.required");
  else try {
    minor = toMinorUnits(d.amount, numLocale);
    if (minor <= 0) errors.amount = t("tx.positiveAmount");
  } catch {
    errors.amount = t("tx.invalidAmount");
  }
  if (!d.accountId) errors.accountId = t("common.required");
  if (d.type === "transfer" && (!d.toAccountId || d.toAccountId === d.accountId)) {
    errors.toAccountId = t("tx.sameAccount");
  }
  return { errors, minor };
}

/** Convierte el borrador en los campos que se guardan en Firestore. */
export function draftToData(d: MovementDraft, minor: number) {
  const isTransfer = d.type === "transfer";
  return {
    type: d.type,
    amount: minor,
    accountId: d.accountId,
    toAccountId: isTransfer ? d.toAccountId : undefined,
    categoryId: !isTransfer && d.categoryId ? d.categoryId : undefined,
    note: d.note.trim() || undefined,
  };
}

export function MovementFields({
  value,
  onChange,
  errors,
  autoFocus,
  quickPicks = false,
  personalOnly = false,
}: {
  value: MovementDraft;
  onChange: (d: MovementDraft) => void;
  errors: MovementErrors;
  autoFocus?: boolean;
  /** Muestra atajos con las categorías más usadas (captura rápida). */
  quickPicks?: boolean;
  /** Oculta las cuentas compartidas (recurrentes y ahorros se guardan solo en tus datos). */
  personalOnly?: boolean;
}) {
  const t = useT();
  const { accounts, categories, categoryTree, categoryById, currency, transactions } = useFinance();

  // Las 5 categorías más usadas en los últimos 90 días, por tipo.
  const frequent = useMemo(() => {
    if (!quickPicks) return { expense: [], income: [] } as Record<"expense" | "income", string[]>;
    const since = Date.now() - 90 * 24 * 3600 * 1000;
    const count: Record<"expense" | "income", Map<string, number>> = { expense: new Map(), income: new Map() };
    for (const tx of transactions) {
      if (tx.date < since || !tx.categoryId || tx.type === "transfer" || tx.recurringId) continue;
      const m = count[tx.type];
      m.set(tx.categoryId, (m.get(tx.categoryId) ?? 0) + 1);
    }
    const top = (m: Map<string, number>) =>
      [...m.entries()]
        .filter(([id]) => categoryById.has(id))
        .sort((a, b) => b[1] - a[1])
        .slice(0, 5)
        .map(([id]) => id);
    return { expense: top(count.expense), income: top(count.income) };
  }, [quickPicks, transactions, categoryById]);
  const set = <K extends keyof MovementDraft>(k: K, v: MovementDraft[K]) => onChange({ ...value, [k]: v });

  const activeAccounts = accounts.filter(
    (a) => (!a.archived || a.id === value.accountId || a.id === value.toAccountId) && !(personalOnly && a.sharedId),
  );
  const isTransfer = value.type === "transfer";
  const kindCategories = categories.filter((c) => c.kind === value.type);
  const kindTree = categoryTree.filter((n) => n.category.kind === value.type);

  return (
    <Stack spacing={2.5}>
      <ToggleButtonGroup
        exclusive
        fullWidth
        value={value.type}
        onChange={(_, v: TransactionType | null) => v && onChange({ ...value, type: v, categoryId: "" })}
        aria-label={t("type.label")}
        size="small"
      >
        {(["expense", "income", "transfer"] as const).map((k) => (
          <ToggleButton key={k} value={k} sx={{ minHeight: 40 }}>
            {t(`type.${k}`)}
          </ToggleButton>
        ))}
      </ToggleButtonGroup>

      <TextField
        label={t("tx.amount")}
        value={value.amount}
        onChange={(e) => set("amount", e.target.value)}
        error={Boolean(errors.amount)}
        helperText={errors.amount}
        required
        autoFocus={autoFocus}
        fullWidth
        size="medium"
        slotProps={{
          htmlInput: { inputMode: "decimal" },
          input: { startAdornment: <InputAdornment position="start">{currency}</InputAdornment> },
        }}
      />

      <Box sx={{ display: "grid", gap: 2, gridTemplateColumns: isTransfer ? { xs: "1fr", sm: "1fr 1fr" } : "1fr" }}>
        <TextField
          select
          label={isTransfer ? t("tx.fromAccount") : t("tx.account")}
          value={activeAccounts.some((a) => a.id === value.accountId) ? value.accountId : ""}
          onChange={(e) => set("accountId", e.target.value)}
          error={Boolean(errors.accountId)}
          helperText={errors.accountId}
          required
          fullWidth
          size="medium"
        >
          {activeAccounts.map((a) => (
            <MenuItem key={a.id} value={a.id}>
              {a.name}
            </MenuItem>
          ))}
        </TextField>
        {isTransfer && (
          <TextField
            select
            label={t("tx.toAccount")}
            value={activeAccounts.some((a) => a.id === value.toAccountId) ? value.toAccountId : ""}
            onChange={(e) => set("toAccountId", e.target.value)}
            error={Boolean(errors.toAccountId)}
            helperText={errors.toAccountId}
            fullWidth
            size="medium"
          >
            {activeAccounts.map((a) => (
              <MenuItem key={a.id} value={a.id} disabled={a.id === value.accountId}>
                {a.name}
              </MenuItem>
            ))}
          </TextField>
        )}
      </Box>

      {value.type !== "transfer" && frequent[value.type].length > 0 && (
        <Box role="group" aria-label={t("tx.frequent")} sx={{ display: "flex", flexWrap: "wrap", gap: 1, mb: -1 }}>
          {frequent[value.type].map((id: string) => {
            const c = categoryById.get(id)!;
            const selected = value.categoryId === id;
            return (
              <Chip
                key={id}
                avatar={<CategoryAvatar category={c} size={24} />}
                label={c.name}
                onClick={() => set("categoryId", selected ? "" : id)}
                color={selected ? "primary" : "default"}
                variant={selected ? "filled" : "outlined"}
                aria-pressed={selected}
                sx={{ height: 36 }}
              />
            );
          })}
        </Box>
      )}

      {!isTransfer && (
        <TextField
          select
          label={t("tx.category")}
          value={kindCategories.some((c) => c.id === value.categoryId) ? value.categoryId : ""}
          onChange={(e) => set("categoryId", e.target.value)}
          fullWidth
          size="medium"
          slotProps={{
            select: {
              renderValue: (id) => {
                const c = kindCategories.find((x) => x.id === id);
                return c ? (
                  <Box sx={{ display: "flex", alignItems: "center", gap: 1.5 }}>
                    <CategoryAvatar category={c} size={24} />
                    {categoryPath(c, categoryById)}
                  </Box>
                ) : (
                  t("common.noCategory")
                );
              },
              displayEmpty: true,
            },
            inputLabel: { shrink: true },
          }}
        >
          <MenuItem value="">{t("common.noCategory")}</MenuItem>
          {categoryMenuItems(kindTree)}
        </TextField>
      )}

      <TextField
        label={t("tx.description")}
        value={value.note}
        onChange={(e) => set("note", e.target.value)}
        helperText={t("common.optional")}
        fullWidth
        size="medium"
      />
    </Stack>
  );
}
