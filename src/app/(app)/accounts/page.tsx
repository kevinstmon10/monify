"use client";

import AccountBalanceRounded from "@mui/icons-material/AccountBalanceRounded";
import AddRounded from "@mui/icons-material/AddRounded";
import ArchiveOutlined from "@mui/icons-material/ArchiveOutlined";
import CreditCardRounded from "@mui/icons-material/CreditCardRounded";
import DeleteOutlineRounded from "@mui/icons-material/DeleteOutlineRounded";
import EditOutlined from "@mui/icons-material/EditOutlined";
import MoreVertRounded from "@mui/icons-material/MoreVertRounded";
import PaymentsRounded from "@mui/icons-material/PaymentsRounded";
import RequestQuoteRounded from "@mui/icons-material/RequestQuoteRounded";
import SavingsRounded from "@mui/icons-material/SavingsRounded";
import SwapHorizRounded from "@mui/icons-material/SwapHorizRounded";
import TrendingUpRounded from "@mui/icons-material/TrendingUpRounded";
import UnarchiveOutlined from "@mui/icons-material/UnarchiveOutlined";
import WalletRounded from "@mui/icons-material/WalletRounded";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Card from "@mui/material/Card";
import LinearProgress from "@mui/material/LinearProgress";
import IconButton from "@mui/material/IconButton";
import InputAdornment from "@mui/material/InputAdornment";
import ListItemIcon from "@mui/material/ListItemIcon";
import Menu from "@mui/material/Menu";
import MenuItem from "@mui/material/MenuItem";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import Link from "next/link";
import { useMemo, useState } from "react";
import { isDebtAccount, nextPayment } from "@core/utils/debts";
import { accountsRepo } from "@core/services/finance";
import type { Account, AccountType } from "@core/types/finance";
import { accountBalances, accountInUse, amountInput, toMinorUnits } from "@core/utils/money";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { EmptyState } from "@/components/ui/EmptyState";
import { FormDialog } from "@/components/ui/FormDialog";
import { PageHeader } from "@/components/ui/PageHeader";
import { useFinance } from "@/features/data/FinanceDataProvider";
import { SharedAccountsSection } from "@/features/shared/SharedAccountsSection";
import { useT } from "@/features/preferences/PreferencesProvider";
import { useTransactionDialog } from "@/features/transactions/TransactionDialogProvider";
import { saveErrorMessage } from "@/lib/errors";
import { firestore } from "@/lib/firebase/client";
import { AmountField } from "@/components/ui/AmountField";

const TYPES: AccountType[] = ["cash", "bank", "credit_card", "loan", "savings", "investment", "other"];
const TYPE_ICON = {
  cash: PaymentsRounded,
  bank: AccountBalanceRounded,
  credit_card: CreditCardRounded,
  loan: RequestQuoteRounded,
  savings: SavingsRounded,
  investment: TrendingUpRounded,
  other: WalletRounded,
} as const;

export default function AccountsPage() {
  const t = useT();
  const { uid, accounts, transactions, recurring, savings, money, currency, numLocale } = useFinance();
  const locale = numLocale;
  const { openNew: openTransaction } = useTransactionDialog();

  const balances = useMemo(() => accountBalances(accounts, transactions), [accounts, transactions]);
  // Las compartidas se muestran aparte (se administran distinto).
  const active = accounts.filter((a) => !a.archived && !a.sharedId);
  const archived = accounts.filter((a) => a.archived && !a.sharedId);
  const total = accounts.filter((a) => !a.archived).reduce((s, a) => s + (balances[a.id] ?? 0), 0);

  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Account | null>(null);
  const [name, setName] = useState("");
  const [type, setType] = useState<AccountType>("bank");
  const [initial, setInitial] = useState("0");
  // Datos de tarjetas y préstamos.
  const [limit, setLimit] = useState("");
  const [statementDay, setStatementDay] = useState("");
  const [dueDay, setDueDay] = useState("");
  const [rate, setRate] = useState("");
  const [minPay, setMinPay] = useState("");
  const [fieldErr, setFieldErr] = useState<{ name?: boolean; initial?: boolean; limit?: boolean; statementDay?: boolean; dueDay?: boolean; rate?: boolean; minPay?: boolean }>({});
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [menu, setMenu] = useState<{ el: HTMLElement; account: Account } | null>(null);
  const [toDelete, setToDelete] = useState<Account | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  function openNew() {
    setEditing(null);
    setName("");
    setType("bank");
    setInitial("0");
    setLimit("");
    setStatementDay("");
    setDueDay("");
    setRate("");
    setMinPay("");
    setOpen(true);
  }
  function openEdit(a: Account) {
    setEditing(a);
    setName(a.name);
    setType(a.type);
    setInitial(amountInput(a.initialBalance, numLocale));
    setLimit(a.creditLimit !== undefined ? amountInput(a.creditLimit, numLocale) : "");
    setStatementDay(a.statementDay ? String(a.statementDay) : "");
    setDueDay(a.dueDay ? String(a.dueDay) : "");
    setRate(a.interestRate !== undefined ? String(a.interestRate) : "");
    setMinPay(a.minPayment !== undefined ? amountInput(a.minPayment, numLocale) : "");
    setOpen(true);
  }

  async function submit() {
    setError(null);
    let minor: number | undefined;
    try {
      minor = toMinorUnits(initial || "0", numLocale);
    } catch {
      minor = undefined;
    }
    const optMoney = (v: string): number | null | false => {
      if (!v.trim()) return null;
      try {
        const m = toMinorUnits(v, numLocale);
        return m >= 0 ? m : false;
      } catch {
        return false;
      }
    };
    const optDay = (v: string): number | null | false => {
      if (!v.trim()) return null;
      const n = Number(v);
      return Number.isInteger(n) && n >= 1 && n <= 31 ? n : false;
    };
    const debt = isDebtAccount({ type });
    const card = type === "credit_card";
    const lim = card ? optMoney(limit) : null;
    const sDay = card ? optDay(statementDay) : null;
    const dDay = debt ? optDay(dueDay) : null;
    const mp = debt ? optMoney(minPay) : null;
    const r = debt && rate.trim() ? Number(rate.replace(",", ".")) : null;
    const errs = {
      name: !name.trim(),
      initial: minor === undefined,
      limit: lim === false,
      statementDay: sDay === false,
      dueDay: dDay === false,
      minPay: mp === false,
      rate: r !== null && !(Number.isFinite(r) && r >= 0 && r <= 1000),
    };
    setFieldErr(errs);
    if (Object.values(errs).some(Boolean)) return;
    setSaving(true);
    try {
      // null borra el campo al editar; en una cuenta nueva simplemente no se envía.
      const extra = { creditLimit: lim, statementDay: sDay, dueDay: dDay, interestRate: r, minPayment: mp } as Record<string, number | null>;
      const data = {
        name: name.trim(),
        type,
        initialBalance: minor!,
        ...(editing ? extra : Object.fromEntries(Object.entries(extra).filter(([, v]) => v !== null))),
      };
      if (editing) await accountsRepo.update(firestore(), uid, editing.id, data);
      else await accountsRepo.create(firestore(), uid, { ...data, currency, archived: false });
      setOpen(false);
    } catch (e) {
      console.error(e);
      setError(saveErrorMessage(e, t));
    } finally {
      setSaving(false);
    }
  }

  function requestDelete(a: Account) {
    const used = accountInUse(a.id, { transactions, recurring, savings });
    if (used) setNotice(t(used === "rules" ? "accounts.usedByRules" : "accounts.cantDelete"));
    else setToDelete(a);
  }

  const dayFmt = new Intl.DateTimeFormat(locale, { day: "numeric", month: "short" });
  const hasDebts = active.some(isDebtAccount);

  const card = (a: Account) => {
    const Icon = TYPE_ICON[a.type];
    const bal = balances[a.id] ?? 0;
    return (
      <Card key={a.id} sx={{ p: 2.5, display: "flex", alignItems: "center", gap: 2, opacity: a.archived ? 0.6 : 1 }}>
        <Box
          aria-hidden
          sx={{ width: 44, height: 44, borderRadius: 2.5, display: "grid", placeItems: "center", bgcolor: "action.hover", color: "text.secondary" }}
        >
          <Icon fontSize="small" />
        </Box>
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Typography noWrap sx={{ fontWeight: 500 }}>
            {a.name}
          </Typography>
          <Typography variant="body2" color="text.secondary">
            {t(`accounts.type.${a.type}`)}
            {(() => {
              const p = nextPayment(a, balances[a.id] ?? 0, transactions);
              return p ? ` · ${p.overdue ? t("debts.overdue") : t("debts.payAmountBy", { amount: money(p.amount), date: dayFmt.format(p.date) })}` : "";
            })()}
          </Typography>
          {a.type === "credit_card" && a.creditLimit ? (
            <Box sx={{ mt: 1 }}>
              <LinearProgress
                variant="determinate"
                value={Math.min(100, (Math.max(0, -bal) / a.creditLimit) * 100)}
                color={-bal / a.creditLimit > 0.8 ? "error" : -bal / a.creditLimit > 0.3 ? "warning" : "primary"}
                aria-label={t("debts.used")}
                sx={{ height: 6, borderRadius: 3 }}
              />
              <Typography variant="caption" color="text.secondary">
                {t("debts.available", { amount: money(Math.max(0, a.creditLimit + bal)), limit: money(a.creditLimit) })}
              </Typography>
            </Box>
          ) : null}
        </Box>
        <Typography sx={{ fontWeight: 600, color: bal < 0 ? "error.main" : "text.primary", whiteSpace: "nowrap" }}>
          {money(bal)}
        </Typography>
        <IconButton aria-label={`${t("common.edit")}: ${a.name}`} onClick={(e) => setMenu({ el: e.currentTarget, account: a })}>
          <MoreVertRounded />
        </IconButton>
      </Card>
    );
  };

  return (
    <>
      <PageHeader
        title={t("nav.accounts")}
        actions={
          <>
            {hasDebts && (
              <Button component={Link} href="/debts" variant="outlined" color="inherit" startIcon={<RequestQuoteRounded />} sx={{ borderColor: "divider" }}>
                {t("debts.plan")}
              </Button>
            )}
            <Button
              variant="outlined"
              color="inherit"
              startIcon={<SwapHorizRounded />}
              onClick={() => openTransaction({ type: "transfer" })}
              disabled={accounts.filter((x) => !x.archived).length < 2}
              sx={{ borderColor: "divider" }}
            >
              {t("accounts.transfer")}
            </Button>
            <Button variant="contained" startIcon={<AddRounded />} onClick={openNew}>
              {t("accounts.new")}
            </Button>
          </>
        }
      />

      <Card sx={{ p: 3, mb: 3 }}>
        <Typography variant="subtitle2" color="text.secondary" component="p">
          {t("accounts.total")}
        </Typography>
        <Typography sx={{ mt: 1, fontSize: "2rem", fontWeight: 600, letterSpacing: "-0.02em" }}>{money(total)}</Typography>
      </Card>

      {notice && (
        <Alert severity="info" variant="outlined" onClose={() => setNotice(null)} sx={{ mb: 2 }}>
          {notice}
        </Alert>
      )}

      {active.length === 0 ? (
        <Card>
          <EmptyState title={t("accounts.emptyTitle")} description={t("accounts.emptyDesc")} />
        </Card>
      ) : (
        <Box sx={{ display: "grid", gap: 1.5, gridTemplateColumns: { xs: "1fr", md: "1fr 1fr" } }}>{active.map(card)}</Box>
      )}

      <SharedAccountsSection balances={balances} />

      {archived.length > 0 && (
        <>
          <Typography variant="overline" color="text.secondary" component="h2" sx={{ display: "block", mt: 4, mb: 1 }}>
            {t("accounts.archived")}
          </Typography>
          <Box sx={{ display: "grid", gap: 1.5, gridTemplateColumns: { xs: "1fr", md: "1fr 1fr" } }}>{archived.map(card)}</Box>
        </>
      )}

      <Menu
        anchorEl={menu?.el}
        open={Boolean(menu)}
        onClose={() => setMenu(null)}
        anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
        transformOrigin={{ vertical: "top", horizontal: "right" }}
      >
        <MenuItem onClick={() => { openEdit(menu!.account); setMenu(null); }}>
          <ListItemIcon><EditOutlined fontSize="small" /></ListItemIcon>
          {t("common.edit")}
        </MenuItem>
        <MenuItem
          onClick={() => {
            const a = menu!.account;
            setMenu(null);
            void accountsRepo.update(firestore(), uid, a.id, { archived: !a.archived });
          }}
        >
          <ListItemIcon>{menu?.account.archived ? <UnarchiveOutlined fontSize="small" /> : <ArchiveOutlined fontSize="small" />}</ListItemIcon>
          {menu?.account.archived ? t("accounts.unarchive") : t("accounts.archive")}
        </MenuItem>
        <MenuItem onClick={() => { requestDelete(menu!.account); setMenu(null); }} sx={{ color: "error.main" }}>
          <ListItemIcon><DeleteOutlineRounded fontSize="small" color="error" /></ListItemIcon>
          {t("common.delete")}
        </MenuItem>
      </Menu>

      <FormDialog
        open={open}
        title={editing ? t("accounts.edit") : t("accounts.new")}
        saving={saving}
        error={error}
        onClose={() => setOpen(false)}
        onSubmit={submit}
        onExited={() => { setFieldErr({}); setError(null); }}
      >
        <Stack spacing={2.5}>
          <TextField
            label={t("accounts.name")}
            value={name}
            onChange={(e) => setName(e.target.value)}
            error={fieldErr.name}
            helperText={fieldErr.name ? t("common.required") : undefined}
            required
            autoFocus
            fullWidth
            size="medium"
          />
          <TextField select label={t("accounts.type")} value={type} onChange={(e) => setType(e.target.value as AccountType)} fullWidth size="medium">
            {TYPES.map((k) => (
              <MenuItem key={k} value={k}>
                {t(`accounts.type.${k}`)}
              </MenuItem>
            ))}
          </TextField>
          <AmountField
            label={t("accounts.initialBalance")}
            value={initial}
            onValueChange={(v) => setInitial(v)}
            error={fieldErr.initial}
            helperText={fieldErr.initial ? t("tx.invalidAmount") : isDebtAccount({ type }) ? t("debts.initialHelp") : t("accounts.initialBalanceHelp")}
            fullWidth
            size="medium"
            slotProps={{
              htmlInput: { inputMode: "decimal" },
              input: { startAdornment: <InputAdornment position="start">{currency}</InputAdornment> },
            }}
          />
          {isDebtAccount({ type }) && (
            <Box sx={{ display: "grid", gap: 2, gridTemplateColumns: "1fr 1fr" }}>
              {type === "credit_card" && (
                <>
                  <AmountField
                    label={t("debts.limit")}
                    value={limit}
                    onValueChange={(v) => setLimit(v)}
                    error={fieldErr.limit}
                    helperText={fieldErr.limit ? t("tx.invalidAmount") : t("common.optional")}
                    sx={{ gridColumn: "1 / -1" }}
                    slotProps={{ htmlInput: { inputMode: "decimal" }, input: { startAdornment: <InputAdornment position="start">{currency}</InputAdornment> } }}
                  />
                  <TextField
                    label={t("debts.statementDay")}
                    value={statementDay}
                    onChange={(e) => setStatementDay(e.target.value)}
                    error={fieldErr.statementDay}
                    helperText={fieldErr.statementDay ? t("debts.dayInvalid") : t("debts.dayHelp")}
                    slotProps={{ htmlInput: { inputMode: "numeric" } }}
                  />
                </>
              )}
              <TextField
                label={t("debts.dueDay")}
                value={dueDay}
                onChange={(e) => setDueDay(e.target.value)}
                error={fieldErr.dueDay}
                helperText={fieldErr.dueDay ? t("debts.dayInvalid") : t("debts.dayHelp")}
                slotProps={{ htmlInput: { inputMode: "numeric" } }}
              />
              <TextField
                label={t("debts.rate")}
                value={rate}
                onChange={(e) => setRate(e.target.value)}
                error={fieldErr.rate}
                helperText={fieldErr.rate ? t("tx.invalidAmount") : t("debts.rateHelp")}
                slotProps={{ htmlInput: { inputMode: "decimal" }, input: { endAdornment: <InputAdornment position="end">%</InputAdornment> } }}
              />
              <AmountField
                label={t("debts.minPayment")}
                value={minPay}
                onValueChange={(v) => setMinPay(v)}
                error={fieldErr.minPay}
                helperText={fieldErr.minPay ? t("tx.invalidAmount") : t("common.optional")}
                slotProps={{ htmlInput: { inputMode: "decimal" }, input: { startAdornment: <InputAdornment position="start">{currency}</InputAdornment> } }}
              />
            </Box>
          )}
        </Stack>
      </FormDialog>

      <ConfirmDialog
        open={Boolean(toDelete)}
        title={t("common.delete")}
        message={t("common.confirmDelete", { name: toDelete?.name ?? "" })}
        onConfirm={() => accountsRepo.remove(firestore(), uid, toDelete!.id)}
        onClose={() => setToDelete(null)}
      />
    </>
  );
}
