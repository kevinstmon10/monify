"use client";

import CheckCircleRounded from "@mui/icons-material/CheckCircleRounded";
import CreditCardRounded from "@mui/icons-material/CreditCardRounded";
import PaymentsRounded from "@mui/icons-material/PaymentsRounded";
import RequestQuoteRounded from "@mui/icons-material/RequestQuoteRounded";
import WarningAmberRounded from "@mui/icons-material/WarningAmberRounded";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Card from "@mui/material/Card";
import InputAdornment from "@mui/material/InputAdornment";
import TextField from "@mui/material/TextField";
import ToggleButton from "@mui/material/ToggleButton";
import ToggleButtonGroup from "@mui/material/ToggleButtonGroup";
import Typography from "@mui/material/Typography";
import Link from "next/link";
import { useMemo, useState } from "react";
import { addMonths, startOfMonth } from "@core/utils/dates";
import { debtPlan, debtsFromAccounts, nextPayment, type DebtStrategy } from "@core/utils/debts";
import { accountBalances, amountInput, toMinorUnits } from "@core/utils/money";
import { EmptyState } from "@/components/ui/EmptyState";
import { PageHeader } from "@/components/ui/PageHeader";
import { useFinance } from "@/features/data/FinanceDataProvider";
import { usePreferences } from "@/features/preferences/PreferencesProvider";
import { useTransactionDialog } from "@/features/transactions/TransactionDialogProvider";
import { capitalize } from "@/lib/text";
import { AmountField } from "@/components/ui/AmountField";

export default function DebtsPage() {
  const { t, locale } = usePreferences();
  const { accounts, transactions, money, currency, numLocale } = useFinance();
  const { openNew } = useTransactionDialog();
  const balances = useMemo(() => accountBalances(accounts, transactions), [accounts, transactions]);
  const debts = useMemo(() => debtsFromAccounts(accounts, balances), [accounts, balances]);
  const accountById = useMemo(() => new Map(accounts.map((a) => [a.id, a])), [accounts]);

  const total = debts.reduce((s, d) => s + d.balance, 0);
  const minimums = debts.reduce((s, d) => s + Math.min(d.minPayment, d.balance), 0);
  const [budgetText, setBudgetText] = useState<string | null>(null);
  const [strategy, setStrategy] = useState<DebtStrategy>("avalanche");

  // Por defecto: mínimos + 20 %.
  const budgetInput = budgetText ?? amountInput(Math.round((minimums * 1.2) / 100) * 100, numLocale);
  let budget = 0;
  try {
    budget = toMinorUnits(budgetInput || "0", numLocale);
  } catch {
    budget = 0;
  }
  const plan = useMemo(() => debtPlan(debts, budget, strategy), [debts, budget, strategy]);
  const other = useMemo(() => debtPlan(debts, budget, strategy === "avalanche" ? "snowball" : "avalanche"), [debts, budget, strategy]);
  const onlyMin = useMemo(() => debtPlan(debts, minimums, strategy), [debts, minimums, strategy]);

  const monthFmt = new Intl.DateTimeFormat(locale, { month: "long", year: "numeric" });
  const dayFmt = new Intl.DateTimeFormat(locale, { weekday: "short", day: "numeric", month: "short" });
  const freeDate = (months: number) => capitalize(monthFmt.format(addMonths(startOfMonth(), months)));
  const missingRate = debts.some((d) => !accountById.get(d.id)?.interestRate);

  const upcoming = accounts
    .flatMap((a) => {
      const p = nextPayment(a, balances[a.id] ?? 0, transactions);
      return p ? [{ a, p, date: p.date }] : [];
    })
    .sort((x, y) => x.date - y.date);
  const hasDueDays = accounts.some((a) => !a.archived && a.dueDay && (balances[a.id] ?? 0) < 0);

  return (
    <>
      <PageHeader title={t("debts.title")} overline={t("nav.accounts")} />

      {debts.length === 0 ? (
        <Card>
          <EmptyState
            title={t("debts.emptyTitle")}
            description={t("debts.emptyDesc")}
            action={
              <Button component={Link} href="/accounts" variant="contained">
                {t("debts.goAccounts")}
              </Button>
            }
          />
        </Card>
      ) : (
        <>
          <Box sx={{ display: "grid", gap: 2, gridTemplateColumns: { xs: "1fr", md: "1fr 1fr" }, mb: 2 }}>
            <Card sx={{ p: 3 }}>
              <Typography variant="body2" color="text.secondary">
                {t("debts.total")}
              </Typography>
              <Typography sx={{ fontSize: "2rem", fontWeight: 700, letterSpacing: "-0.02em", color: "error.main" }}>{money(total)}</Typography>
              <Typography variant="body2" color="text.secondary">
                {t("debts.minimums", { amount: money(minimums) })}
              </Typography>
            </Card>
            <Card sx={{ p: 3 }}>
              <Typography variant="h2" sx={{ mb: 1.5 }}>
                {t("debts.nextPayments")}
              </Typography>
              {upcoming.length === 0 ? (
                <Typography variant="body2" color="text.secondary">
                  {t(hasDueDays ? "debts.allPaid" : "debts.noDueDays")}
                </Typography>
              ) : (
                <Box component="ul" sx={{ listStyle: "none", p: 0, m: 0, display: "grid", gap: 1.25 }}>
                  {upcoming.map(({ a, p, date }) => {
                    const soon = p.overdue || date - Date.now() < 4 * 24 * 3600 * 1000;
                    return (
                      <Box component="li" key={a.id} sx={{ display: "flex", alignItems: "center", gap: 1.5 }}>
                        <CreditCardRounded fontSize="small" color={soon ? "warning" : "action"} />
                        <Box sx={{ flex: 1, minWidth: 0 }}>
                          <Typography variant="body2" noWrap sx={{ fontWeight: 500 }}>
                            {a.name}
                          </Typography>
                          <Typography variant="caption" sx={{ color: soon ? "warning.main" : "text.secondary", fontWeight: soon ? 600 : 400 }}>
                            {soon && <WarningAmberRounded sx={{ fontSize: 14, verticalAlign: "-2px", mr: 0.5 }} />}
                            {p.overdue ? t("debts.overdue") : t("debts.payAmountBy", { amount: money(p.amount), date: dayFmt.format(date) })}
                            {p.statement ? ` · ${t("debts.noInterestShort")}` : ""}
                          </Typography>
                        </Box>
                        <Button size="small" startIcon={<PaymentsRounded />} onClick={() => openNew({ type: "transfer", toAccountId: a.id })}>
                          {t("debts.pay")}
                        </Button>
                      </Box>
                    );
                  })}
                </Box>
              )}
            </Card>
          </Box>

          <Card component="section" aria-labelledby="plan-title" sx={{ p: 3 }}>
            <Typography id="plan-title" variant="h2" sx={{ mb: 0.5 }}>
              {t("debts.planTitle")}
            </Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 2.5 }}>
              {t("debts.planDesc")}
            </Typography>

            <Box sx={{ display: "flex", gap: 2, flexWrap: "wrap", alignItems: "flex-start", mb: 3 }}>
              <AmountField
                label={t("debts.budget")}
                value={budgetInput}
                onValueChange={(v) => setBudgetText(v)}
                helperText={t("debts.budgetHelp", { amount: money(minimums) })}
                sx={{ width: { xs: "100%", sm: 260 } }}
                slotProps={{ htmlInput: { inputMode: "decimal" }, input: { startAdornment: <InputAdornment position="start">{currency}</InputAdornment> } }}
              />
              <Box>
                <Typography variant="body2" color="text.secondary" sx={{ mb: 0.75 }}>
                  {t("debts.strategy")}
                </Typography>
                <ToggleButtonGroup exclusive size="small" value={strategy} onChange={(_, v: DebtStrategy | null) => v && setStrategy(v)}>
                  <ToggleButton value="avalanche">{t("debts.avalanche")}</ToggleButton>
                  <ToggleButton value="snowball">{t("debts.snowball")}</ToggleButton>
                </ToggleButtonGroup>
                <Typography variant="caption" color="text.secondary" component="p" sx={{ mt: 0.75, maxWidth: 360 }}>
                  {t(strategy === "avalanche" ? "debts.avalancheHelp" : "debts.snowballHelp")}
                </Typography>
              </Box>
            </Box>

            {missingRate && (
              <Alert severity="info" variant="outlined" sx={{ mb: 2 }}>
                {t("debts.missingRate")}
              </Alert>
            )}

            {!plan.feasible ? (
              <Alert severity="warning" icon={<WarningAmberRounded />}>
                {budget < plan.minimumTotal ? t("debts.notEnough", { amount: money(plan.minimumTotal) }) : t("debts.growing")}
              </Alert>
            ) : (
              <>
                <Box
                  sx={{
                    p: 2.5,
                    mb: 2.5,
                    borderRadius: 3,
                    bgcolor: "rgba(var(--mui-palette-primary-mainChannel) / 0.08)",
                    display: "flex",
                    gap: 2,
                    alignItems: "center",
                    flexWrap: "wrap",
                  }}
                >
                  <CheckCircleRounded color="primary" sx={{ fontSize: 36 }} />
                  <Box sx={{ flex: 1, minWidth: 220 }}>
                    <Typography sx={{ fontWeight: 700, fontSize: "1.125rem" }}>
                      {t("debts.freeBy", { date: freeDate(plan.months), months: plan.months })}
                    </Typography>
                    <Typography variant="body2" color="text.secondary">
                      {t("debts.interestTotal", { amount: money(plan.totalInterest) })}
                      {onlyMin.feasible && onlyMin.months > plan.months && (
                        <>
                          {" "}
                          {t("debts.vsMinimum", { months: onlyMin.months - plan.months, amount: money(Math.max(0, onlyMin.totalInterest - plan.totalInterest)) })}
                        </>
                      )}
                      {!onlyMin.feasible && <> {t("debts.minimumNever")}</>}
                    </Typography>
                    {other.feasible && other.totalInterest !== plan.totalInterest && (
                      <Typography variant="caption" color="text.secondary" component="p" sx={{ mt: 0.5 }}>
                        {t("debts.otherStrategy", {
                          name: t(strategy === "avalanche" ? "debts.snowball" : "debts.avalanche"),
                          months: other.months,
                          amount: money(other.totalInterest),
                        })}
                      </Typography>
                    )}
                  </Box>
                </Box>

                <Typography variant="subtitle2" sx={{ mb: 1 }}>
                  {t("debts.order")}
                </Typography>
                <Box component="ol" sx={{ p: 0, m: 0, listStyle: "none", display: "grid", gap: 1 }}>
                  {plan.payoff.map((p, i) => {
                    const d = debts.find((x) => x.id === p.id)!;
                    return (
                      <Box
                        component="li"
                        key={p.id}
                        sx={{ display: "flex", alignItems: "center", gap: 1.5, p: 1.5, borderRadius: 2, border: 1, borderColor: "divider" }}
                      >
                        <Box
                          sx={{ width: 28, height: 28, borderRadius: "50%", display: "grid", placeItems: "center", bgcolor: "primary.main", color: "primary.contrastText", fontWeight: 700, fontSize: 13, flexShrink: 0 }}
                        >
                          {i + 1}
                        </Box>
                        <RequestQuoteRounded fontSize="small" color="action" />
                        <Box sx={{ flex: 1, minWidth: 0 }}>
                          <Typography variant="body2" noWrap sx={{ fontWeight: 600 }}>
                            {p.name}
                          </Typography>
                          <Typography variant="caption" color="text.secondary">
                            {money(d.balance)} · {d.rate ? `${d.rate}%` : t("debts.noRate")} · {t("debts.minShort", { amount: money(d.minPayment) })}
                          </Typography>
                        </Box>
                        <Typography variant="body2" sx={{ textAlign: "right", whiteSpace: "nowrap" }}>
                          <Box component="span" sx={{ display: "block", fontWeight: 600 }}>
                            {freeDate(p.month)}
                          </Box>
                          <Box component="span" sx={{ color: "text.secondary", fontSize: 12 }}>
                            {t("debts.interestShort", { amount: money(p.interest) })}
                          </Box>
                        </Typography>
                      </Box>
                    );
                  })}
                </Box>
              </>
            )}
          </Card>
        </>
      )}
    </>
  );
}
