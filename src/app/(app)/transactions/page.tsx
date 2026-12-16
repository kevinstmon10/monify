"use client";

import AddRounded from "@mui/icons-material/AddRounded";
import CloseRounded from "@mui/icons-material/CloseRounded";
import SearchRounded from "@mui/icons-material/SearchRounded";
import TuneRounded from "@mui/icons-material/TuneRounded";
import Badge from "@mui/material/Badge";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Card from "@mui/material/Card";
import Collapse from "@mui/material/Collapse";
import IconButton from "@mui/material/IconButton";
import InputAdornment from "@mui/material/InputAdornment";
import MenuItem from "@mui/material/MenuItem";
import Skeleton from "@mui/material/Skeleton";
import TextField from "@mui/material/TextField";
import ToggleButton from "@mui/material/ToggleButton";
import ToggleButtonGroup from "@mui/material/ToggleButtonGroup";
import Tooltip from "@mui/material/Tooltip";
import Typography from "@mui/material/Typography";
import { useEffect, useMemo, useState } from "react";
import type { TransactionType } from "@core/types/finance";
import { endOfMonth, fromDateInput, startOfMonth, toDateInput } from "@core/utils/dates";
import { allTags, filterTransactions, normalizeTag, type TransactionFilter } from "@core/utils/filters";
import { summarize, toMinorUnits } from "@core/utils/money";
import { categoryMenuItems } from "@/components/ui/categoryMenuItems";
import { EmptyState } from "@/components/ui/EmptyState";
import { MonthSwitcher } from "@/components/ui/MonthSwitcher";
import { PageHeader } from "@/components/ui/PageHeader";
import { useFinance } from "@/features/data/FinanceDataProvider";
import { useT } from "@/features/preferences/PreferencesProvider";
import { TransactionsToolbarActions } from "@/features/transactions/TransactionsToolbarActions";
import { useTransactionDialog } from "@/features/transactions/TransactionDialogProvider";
import { TransactionList } from "@/features/transactions/TransactionList";
import { AmountField } from "@/components/ui/AmountField";

type Period = "month" | "range" | "all";
const DAY = 24 * 3600 * 1000;

export default function TransactionsPage() {
  const t = useT();
  const { transactions, accounts, categories, categoryTree, categoryById, accountById, loading, money, numLocale } = useFinance();
  const { openNew } = useTransactionDialog();

  const [period, setPeriod] = useState<Period>("month");
  const [month, setMonth] = useState(startOfMonth());
  const [from, setFrom] = useState(toDateInput(startOfMonth()));
  const [to, setTo] = useState(toDateInput(Date.now()));
  const [type, setType] = useState<TransactionType | "">("");
  const [accountId, setAccountId] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [tag, setTag] = useState("");
  const [minAmount, setMinAmount] = useState("");
  const [maxAmount, setMaxAmount] = useState("");
  const [query, setQuery] = useState("");
  const [moreOpen, setMoreOpen] = useState(false);

  // Enlaces directos desde reportes y etiquetas: /transactions?tag=boda&category=...&from=2026-12-01&to=2026-12-31
  useEffect(() => {
    const p = new URLSearchParams(window.location.search);
    if (p.get("category")) setCategoryId(p.get("category")!);
    if (p.get("tag")) setTag(normalizeTag(p.get("tag")!));
    if (p.get("account")) setAccountId(p.get("account")!);
    if (p.get("type")) setType(p.get("type") as TransactionType);
    if (p.get("q")) setQuery(p.get("q")!);
    if (p.get("from") || p.get("to")) {
      setPeriod("range");
      if (p.get("from")) setFrom(p.get("from")!);
      if (p.get("to")) setTo(p.get("to")!);
    } else if (p.get("tag")) setPeriod("all");
    if (p.get("tag") || p.get("from")) setMoreOpen(true);
  }, []);

  const tags = useMemo(() => allTags(transactions), [transactions]);

  const parseAmount = (s: string): number | undefined => {
    if (!s.trim()) return undefined;
    const v = toMinorUnits(s, numLocale);
    return Number.isFinite(v) ? v : undefined;
  };

  const filter: TransactionFilter = useMemo(() => {
    const range =
      period === "month"
        ? { from: month, to: endOfMonth(month) }
        : period === "range"
          ? { from: from ? fromDateInput(from) : undefined, to: to ? fromDateInput(to) + DAY - 1 : undefined }
          : {};
    return {
      ...range,
      type: type || undefined,
      accountId: accountId || undefined,
      categoryId: categoryId || undefined,
      tag: tag || undefined,
      minAmount: parseAmount(minAmount),
      maxAmount: parseAmount(maxAmount),
      query,
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [period, month, from, to, type, accountId, categoryId, tag, minAmount, maxAmount, query, numLocale]);

  const filtered = useMemo(
    () => filterTransactions(transactions, filter, { categories, categoryById, accountById }),
    [transactions, filter, categories, categoryById, accountById],
  );
  const totals = summarize(filtered);

  const extraCount = [type, accountId, categoryId, tag, minAmount, maxAmount].filter(Boolean).length + (period !== "month" ? 1 : 0);
  const anyFilter = extraCount > 0 || query.trim() !== "";

  function clearAll() {
    setPeriod("month");
    setMonth(startOfMonth());
    setType("");
    setAccountId("");
    setCategoryId("");
    setTag("");
    setMinAmount("");
    setMaxAmount("");
    setQuery("");
    if (window.location.search) window.history.replaceState(null, "", window.location.pathname);
  }

  return (
    <>
      <PageHeader
        title={t("nav.transactions")}
        actions={
          <>
            <TransactionsToolbarActions filtered={filtered} />
            <Button variant="contained" startIcon={<AddRounded />} onClick={() => openNew()}>
              {t("tx.new")}
            </Button>
          </>
        }
      />

      <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 1.5, mb: 2 }}>
        <ToggleButtonGroup exclusive size="small" value={period} onChange={(_, v: Period | null) => v && setPeriod(v)} aria-label={t("filters.period")}>
          <ToggleButton value="month">{t("filters.month")}</ToggleButton>
          <ToggleButton value="range">{t("filters.range")}</ToggleButton>
          <ToggleButton value="all">{t("filters.all")}</ToggleButton>
        </ToggleButtonGroup>
        {period === "month" && <MonthSwitcher value={month} onChange={setMonth} />}
        {period === "range" && (
          <Box sx={{ display: "flex", gap: 1, alignItems: "center", flexWrap: "wrap" }}>
            <TextField
              type="date"
              size="small"
              label={t("filters.from")}
              value={from}
              onChange={(e) => setFrom(e.target.value)}
              slotProps={{ inputLabel: { shrink: true }, htmlInput: { max: to || undefined } }}
            />
            <TextField
              type="date"
              size="small"
              label={t("filters.to")}
              value={to}
              onChange={(e) => setTo(e.target.value)}
              slotProps={{ inputLabel: { shrink: true }, htmlInput: { min: from || undefined } }}
            />
          </Box>
        )}
      </Box>

      <Box sx={{ display: "flex", gap: 1, mb: 1.5 }}>
        <TextField
          fullWidth
          placeholder={t("tx.searchPlaceholder")}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          slotProps={{
            htmlInput: { "aria-label": t("common.search") },
            input: {
              startAdornment: (
                <InputAdornment position="start">
                  <SearchRounded fontSize="small" />
                </InputAdornment>
              ),
              endAdornment: query ? (
                <InputAdornment position="end">
                  <IconButton size="small" aria-label={t("filters.clearSearch")} onClick={() => setQuery("")}>
                    <CloseRounded fontSize="small" />
                  </IconButton>
                </InputAdornment>
              ) : undefined,
            },
          }}
        />
        <Tooltip title={t("filters.more")}>
          <Button
            variant={moreOpen ? "contained" : "outlined"}
            onClick={() => setMoreOpen((o) => !o)}
            aria-expanded={moreOpen}
            sx={{ minWidth: 56, flexShrink: 0 }}
            aria-label={t("filters.more")}
          >
            <Badge color="secondary" badgeContent={extraCount - (period !== "month" ? 1 : 0)} invisible={!(extraCount - (period !== "month" ? 1 : 0))}>
              <TuneRounded />
            </Badge>
          </Button>
        </Tooltip>
      </Box>

      <Collapse in={moreOpen}>
        <Box
          sx={{
            display: "grid",
            gap: 1.5,
            mb: 2,
            gridTemplateColumns: { xs: "1fr 1fr", md: "repeat(3, 1fr) 1fr 1fr" },
          }}
        >
          <TextField select label={t("type.label")} value={type} onChange={(e) => setType(e.target.value as TransactionType | "")}>
            <MenuItem value="">{t("common.all")}</MenuItem>
            <MenuItem value="expense">{t("type.expense")}</MenuItem>
            <MenuItem value="income">{t("type.income")}</MenuItem>
            <MenuItem value="transfer">{t("type.transfer")}</MenuItem>
          </TextField>
          <TextField select label={t("tx.account")} value={accountId} onChange={(e) => setAccountId(e.target.value)}>
            <MenuItem value="">{t("common.allF")}</MenuItem>
            {accounts.map((a) => (
              <MenuItem key={a.id} value={a.id}>
                {a.name}
              </MenuItem>
            ))}
          </TextField>
          <TextField select label={t("tx.category")} value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
            <MenuItem value="">{t("common.allF")}</MenuItem>
            <MenuItem value="none">{t("common.noCategory")}</MenuItem>
            {categoryMenuItems(categoryTree, { avatars: false })}
          </TextField>
          <AmountField
            label={t("filters.minAmount")}
            value={minAmount}
            onValueChange={(v) => setMinAmount(v)}
            slotProps={{ htmlInput: { inputMode: "decimal" }, input: { startAdornment: <InputAdornment position="start">$</InputAdornment> } }}
          />
          <AmountField
            label={t("filters.maxAmount")}
            value={maxAmount}
            onValueChange={(v) => setMaxAmount(v)}
            slotProps={{ htmlInput: { inputMode: "decimal" }, input: { startAdornment: <InputAdornment position="start">$</InputAdornment> } }}
          />
          <TextField
            select
            label={t("tags.label")}
            value={tag}
            onChange={(e) => setTag(e.target.value)}
            disabled={tags.length === 0 && !tag}
            helperText={tags.length === 0 ? t("tags.none") : undefined}
            sx={{ gridColumn: { xs: "1 / -1", md: "span 2" } }}
          >
            <MenuItem value="">{t("common.allF")}</MenuItem>
            {(tag && !tags.includes(tag) ? [tag, ...tags] : tags).map((tg) => (
              <MenuItem key={tg} value={tg}>
                #{tg}
              </MenuItem>
            ))}
          </TextField>
        </Box>
      </Collapse>

      <Box
        role="status"
        sx={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          flexWrap: "wrap",
          gap: 1,
          mb: 1.5,
          px: 2,
          py: 1.25,
          borderRadius: 3,
          bgcolor: "background.paper",
          border: 1,
          borderColor: "divider",
        }}
      >
        <Typography variant="body2" color="text.secondary">
          {t("filters.count", { n: filtered.length })}
          {"  ·  "}
          <Box component="span" sx={{ color: "success.main", fontWeight: 600 }}>
            +{money(totals.income)}
          </Box>
          {"  ·  "}
          <Box component="span" sx={{ fontWeight: 600, color: "text.primary" }}>
            −{money(totals.expense)}
          </Box>
          {"  ·  "}
          <Box component="span" sx={{ fontWeight: 600, color: totals.net < 0 ? "error.main" : "text.primary" }}>
            = {totals.net < 0 ? "−" : ""}
            {money(Math.abs(totals.net))}
          </Box>
        </Typography>
        {anyFilter && (
          <Button size="small" startIcon={<CloseRounded />} onClick={clearAll}>
            {t("filters.clear")}
          </Button>
        )}
      </Box>

      <Card>
        {loading ? (
          <Box sx={{ p: 3 }}>
            {[0, 1, 2, 3].map((i) => (
              <Skeleton key={i} height={48} />
            ))}
          </Box>
        ) : filtered.length === 0 ? (
          <EmptyState
            title={t("tx.noResults")}
            description={t("tx.noResultsDesc")}
            action={
              anyFilter ? (
                <Button onClick={clearAll} startIcon={<CloseRounded />}>
                  {t("filters.clear")}
                </Button>
              ) : undefined
            }
          />
        ) : (
          <Box sx={{ py: 1 }}>
            <TransactionList items={filtered} groupByDay />
          </Box>
        )}
      </Card>
    </>
  );
}
