"use client";

import ArrowDownwardRounded from "@mui/icons-material/ArrowDownwardRounded";
import ArrowUpwardRounded from "@mui/icons-material/ArrowUpwardRounded";
import ArrowForwardRounded from "@mui/icons-material/ArrowForwardRounded";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Card from "@mui/material/Card";
import Divider from "@mui/material/Divider";
import LinearProgress from "@mui/material/LinearProgress";
import Skeleton from "@mui/material/Skeleton";
import Typography from "@mui/material/Typography";
import Link from "next/link";
import { useMemo } from "react";
import type { DashboardWidget } from "@core/types/dashboard";
import { categoryPath, categoryWithChildren } from "@core/utils/categories";
import { cumulativeDaily } from "@core/utils/charts";
import { addMonths, startOfMonth } from "@core/utils/dates";
import { accountBalances, budgetProgress, fromMinorUnits, inMonth, summarize } from "@core/utils/money";
import { separateExpense } from "@core/utils/spending";
import { CategoryAvatar } from "@/components/ui/CategoryAvatar";
import { EmptyState } from "@/components/ui/EmptyState";
import { useFinance } from "@/features/data/FinanceDataProvider";
import { usePreferences } from "@/features/preferences/PreferencesProvider";
import { TransactionList } from "@/features/transactions/TransactionList";
import { capitalize } from "@/lib/text";
import { useIsDark, VIZ } from "@/theme/useIsDark";
import { currencySymbol, moneyAxis, PlotlyChart } from "@/components/charts/PlotlyChart";
import { CustomChart } from "./CustomChart";
import { NetWorthWidget, ProjectionWidget, StatWidget, UpcomingSavingsWidget } from "./moreWidgets";
import { MonthlyTrend } from "./MonthlyTrend";
import { SpendingByCategory } from "./SpendingByCategory";
import { WidgetCard } from "./WidgetCard";

/** Dibuja el widget que corresponde a su tipo. */
export function WidgetView({ widget }: { widget: DashboardWidget }) {
  switch (widget.type) {
    case "summary":
      return <SummaryWidget />;
    case "byCategory":
      return <ByCategoryWidget />;
    case "trend":
      return <TrendWidget />;
    case "recent":
      return <RecentWidget />;
    case "balances":
      return <BalancesWidget />;
    case "budgets":
      return <BudgetsWidget />;
    case "upcoming":
      return <UpcomingWidget />;
    case "topExpenses":
      return <TopExpensesWidget />;
    case "dailySpending":
      return <DailySpendingWidget />;
    case "upcomingSavings":
      return <UpcomingSavingsWidget />;
    case "netWorth":
      return <NetWorthWidget />;
    case "projection":
      return <ProjectionWidget />;
    case "custom":
      return widget.custom ? (
        <WidgetCard title={widget.custom.title}>
          <CustomChart config={widget.custom} />
        </WidgetCard>
      ) : null;
    case "stat":
      return widget.stat ? <StatWidget config={widget.stat} /> : null;
  }
}

export function SeeAll({ href }: { href: string }) {
  const { t } = usePreferences();
  return (
    <Button component={Link} href={href} endIcon={<ArrowForwardRounded />} size="small" sx={{ minHeight: 36, flexShrink: 0 }}>
      {t("dashboard.seeAll")}
    </Button>
  );
}

function useMonthItems() {
  const { transactions } = useFinance();
  const month = startOfMonth();
  return useMemo(() => inMonth(transactions, month), [transactions, month]);
}

function SummaryWidget() {
  const { t, locale } = usePreferences();
  const { loading, money, budgets, categories } = useFinance();
  const items = useMonthItems();
  // Los gastos de presupuestos "aparte" salen de dinero ya apartado: no cuentan en el balance del mes.
  const isSeparate = useMemo(() => separateExpense(budgets, categories), [budgets, categories]);
  const { income, expense, net } = summarize(items.filter((x) => !isSeparate(x)));
  const apart = items.filter(isSeparate).reduce((sum, x) => sum + x.amount, 0);
  const month = new Intl.DateTimeFormat(locale, { month: "long" }).format(new Date());
  return (
    <Box
      component="section"
      aria-label={t("dashboard.monthSummary")}
      sx={{
        height: "100%",
        borderRadius: "20px",
        p: { xs: 2.5, sm: 3 },
        // Verde profundo del logo en claro y oscuro: texto blanco a 7.6:1.
        bgcolor: "#05603F",
        color: "#FFFFFF",
        display: "flex",
        flexDirection: { xs: "column", sm: "row" },
        alignItems: { xs: "stretch", sm: "flex-end" },
        justifyContent: "space-between",
        gap: 2,
      }}
    >
      <Box>
        <Typography variant="body2" sx={{ color: "#C7F2DE", fontWeight: 500 }}>
          {t("dashboard.balanceOf", { month })}
        </Typography>
        <Typography sx={{ mt: 0.5, fontSize: { xs: "2rem", sm: "2.25rem" }, fontWeight: 700, letterSpacing: "-0.02em", lineHeight: 1.15 }}>
          {loading ? <Skeleton width={180} sx={{ bgcolor: "rgba(255,255,255,0.15)" }} /> : `${net < 0 ? "−" : ""}${money(Math.abs(net))}`}
        </Typography>
        {apart > 0 && (
          <Typography variant="caption" sx={{ color: "#C7F2DE", display: "block", mt: 0.5 }}>
            {t("dashboard.withoutSeparate", { amount: money(apart) })}
          </Typography>
        )}
      </Box>
      <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap" }}>
        <SummaryPill label={t("dashboard.income")} value={money(income)} icon={<ArrowUpwardRounded sx={{ fontSize: 16 }} />} color="#C7F2DE" loading={loading} />
        <SummaryPill label={t("dashboard.expenses")} value={money(expense)} icon={<ArrowDownwardRounded sx={{ fontSize: 16 }} />} color="#FECACA" loading={loading} />
      </Box>
    </Box>
  );
}

function SummaryPill({ label, value, icon, color, loading }: { label: string; value: string; icon: React.ReactNode; color: string; loading: boolean }) {
  return (
    <Box sx={{ flex: { xs: 1, sm: "none" }, minWidth: 0, px: 1.75, py: 1, borderRadius: "12px", bgcolor: "rgba(255,255,255,0.1)" }}>
      <Typography variant="caption" sx={{ color: "#C7F2DE", display: "block" }}>
        {label}
      </Typography>
      <Typography sx={{ display: "flex", alignItems: "center", gap: 0.5, fontWeight: 600, color, whiteSpace: "nowrap" }}>
        {icon}
        {loading ? <Skeleton width={70} sx={{ bgcolor: "rgba(255,255,255,0.15)" }} /> : value}
      </Typography>
    </Box>
  );
}

function ByCategoryWidget() {
  return (
    <Box sx={{ height: "100%", "& > .MuiCard-root": { height: "100%" } }}>
      <SpendingByCategory items={useMonthItems()} />
    </Box>
  );
}

function TrendWidget() {
  const { transactions } = useFinance();
  return (
    <Box sx={{ height: "100%", "& > .MuiCard-root": { height: "100%" } }}>
      <MonthlyTrend transactions={transactions} />
    </Box>
  );
}

function RecentWidget() {
  const { t } = usePreferences();
  const { transactions, loading, error } = useFinance();
  return (
    <WidgetCard title={t("dashboard.recent")} action={<SeeAll href="/transactions" />} padded={false}>
      <Divider />
      {loading ? (
        <Box sx={{ p: 3 }}>
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} height={48} />
          ))}
        </Box>
      ) : error ? (
        <EmptyState title={t("common.errorLoad")} />
      ) : transactions.length === 0 ? (
        <EmptyState title={t("dashboard.emptyTitle")} description={t("dashboard.emptyDesc")} />
      ) : (
        <TransactionList items={transactions.slice(0, 5)} />
      )}
    </WidgetCard>
  );
}

function TopExpensesWidget() {
  const { t } = usePreferences();
  const items = useMonthItems();
  const top = useMemo(
    () => items.filter((tx) => tx.type === "expense").sort((a, b) => b.amount - a.amount).slice(0, 5),
    [items],
  );
  return (
    <WidgetCard title={t("widgets.topExpenses")} padded={false}>
      <Divider />
      {top.length ? <TransactionList items={top} /> : <EmptyState title={t("dashboard.noExpenses")} />}
    </WidgetCard>
  );
}

function BalancesWidget() {
  const { t } = usePreferences();
  const { accounts, transactions, money } = useFinance();
  const active = accounts.filter((a) => !a.archived);
  const balances = accountBalances(active, transactions);
  const total = active.reduce((s, a) => s + (balances[a.id] ?? 0), 0);
  return (
    <WidgetCard title={t("widgets.balances")} action={<SeeAll href="/accounts" />}>
      <Typography sx={{ fontSize: "1.5rem", fontWeight: 600, color: total < 0 ? "error.main" : "text.primary" }}>
        {money(total)}
      </Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
        {t("accounts.total")}
      </Typography>
      <Box component="ul" sx={{ listStyle: "none", p: 0, m: 0, display: "grid", gap: 1.25 }}>
        {active.map((a) => (
          <Box component="li" key={a.id} sx={{ display: "flex", justifyContent: "space-between", gap: 2 }}>
            <Typography variant="body2" noWrap>
              {a.name}
            </Typography>
            <Typography variant="body2" sx={{ fontWeight: 500, whiteSpace: "nowrap", color: balances[a.id] < 0 ? "error.main" : undefined }}>
              {money(balances[a.id] ?? 0)}
            </Typography>
          </Box>
        ))}
      </Box>
    </WidgetCard>
  );
}

function BudgetsWidget() {
  const { t } = usePreferences();
  const { budgets, categories, categoryById, transactions, money } = useFinance();
  const month = startOfMonth();
  const rows = budgets
    .filter((b) => categoryById.has(b.categoryId))
    .map((b) => ({
      budget: b,
      category: categoryById.get(b.categoryId)!,
      ...budgetProgress(b, transactions, month, categoryWithChildren(b.categoryId, categories)),
    }))
    .sort((a, b) => b.ratio - a.ratio);
  return (
    <WidgetCard title={t("nav.budgets")} action={<SeeAll href="/budgets" />}>
      {rows.length === 0 ? (
        <EmptyState title={t("budgets.emptyTitle")} />
      ) : (
        <Box component="ul" sx={{ listStyle: "none", p: 0, m: 0, display: "grid", gap: 2 }}>
          {rows.slice(0, 6).map(({ budget, category, spent, limit, ratio, status }) => (
            <Box component="li" key={budget.id} sx={{ display: "flex", alignItems: "center", gap: 1.5 }}>
              <CategoryAvatar category={category} size={32} />
              <Box sx={{ flex: 1, minWidth: 0 }}>
                <Box sx={{ display: "flex", justifyContent: "space-between", gap: 1, mb: 0.75 }}>
                  <Typography variant="body2" noWrap sx={{ fontWeight: 500 }}>
                    {categoryPath(category, categoryById)}
                  </Typography>
                  <Typography variant="body2" color="text.secondary" sx={{ whiteSpace: "nowrap" }}>
                    {t("budgets.spentOf", { spent: money(spent), limit: money(limit) })}
                  </Typography>
                </Box>
                <LinearProgress
                  variant="determinate"
                  value={Math.min(ratio * 100, 100)}
                  color={status === "over" ? "error" : status === "warning" ? "warning" : "primary"}
                  aria-label={categoryPath(category, categoryById)}
                  sx={{ height: 6, borderRadius: 1 }}
                />
              </Box>
            </Box>
          ))}
        </Box>
      )}
    </WidgetCard>
  );
}

function UpcomingWidget() {
  const { t, locale } = usePreferences();
  const { recurring, categoryById, money } = useFinance();
  const fmt = new Intl.DateTimeFormat(locale, { day: "numeric", month: "short" });
  const next = recurring.filter((r) => r.active).slice(0, 5);
  return (
    <WidgetCard title={t("widgets.upcoming")} action={<SeeAll href="/recurring" />}>
      {next.length === 0 ? (
        <EmptyState title={t("widgets.noUpcoming")} />
      ) : (
        <Box component="ul" sx={{ listStyle: "none", p: 0, m: 0, display: "grid", gap: 1.5 }}>
          {next.map((r) => {
            const c = categoryById.get(r.categoryId ?? "");
            const title = r.note || (r.type === "transfer" ? t("type.transfer") : (c?.name ?? t(`type.${r.type}`)));
            return (
              <Box component="li" key={r.id} sx={{ display: "flex", alignItems: "center", gap: 1.5 }}>
                <CategoryAvatar category={c} transfer={r.type === "transfer"} size={32} />
                <Box sx={{ flex: 1, minWidth: 0 }}>
                  <Typography variant="body2" noWrap sx={{ fontWeight: 500 }}>
                    {title}
                  </Typography>
                  <Typography variant="caption" color="text.secondary">
                    {fmt.format(r.nextRun)}
                  </Typography>
                </Box>
                <Typography
                  variant="body2"
                  sx={{ fontWeight: 500, whiteSpace: "nowrap", color: r.type === "income" ? "success.main" : undefined }}
                >
                  {r.type === "expense" ? "−" : r.type === "income" ? "+" : ""}
                  {money(r.amount)}
                </Typography>
              </Box>
            );
          })}
        </Box>
      )}
    </WidgetCard>
  );
}

/** Gasto acumulado este mes frente al mes anterior. */
function DailySpendingWidget() {
  const { t, locale } = usePreferences();
  const { transactions, money, currency, numLocale } = useFinance();
  const dark = useIsDark();
  const viz = VIZ[dark ? "dark" : "light"];
  const month = startOfMonth();
  const prev = addMonths(month, -1);
  const current = cumulativeDaily(transactions, month);
  const previous = cumulativeDaily(transactions, prev);
  const today = new Date().getDate();
  const monthFmt = new Intl.DateTimeFormat(locale, { month: "long" });
  const fmt = (v: number | null) => (v === null ? "—" : money(Math.round(v * 100)));

  return (
    <WidgetCard title={t("widgets.dailySpending")}>
      <PlotlyChart
        ariaLabel={t("widgets.dailySpending")}
        height={240}
        layout={{ yaxis: moneyAxis(currencySymbol(numLocale, currency)), xaxis: { dtick: 5, tick0: 1 }, hovermode: "x unified", margin: { l: 8, r: 8, t: 36, b: 8 } }}
        data={[
          {
            type: "scatter",
            mode: "lines",
            name: capitalize(monthFmt.format(prev)),
            x: Array.from({ length: previous.length }, (_, i) => i + 1),
            y: previous.map(fromMinorUnits),
            line: { color: "#94A3B8", width: 2, dash: "dot", shape: "spline", smoothing: 0.4 },
            hovertemplate: "%{customdata}<extra>%{fullData.name}</extra>",
            customdata: previous.map((v) => fmt(fromMinorUnits(v))),
          },
          {
            type: "scatter",
            mode: "lines",
            name: capitalize(monthFmt.format(month)),
            // Solo hasta hoy: el futuro no tiene datos.
            x: Array.from({ length: Math.min(today, current.length) }, (_, i) => i + 1),
            y: current.slice(0, today).map(fromMinorUnits),
            line: { color: viz.expense, width: 2.5, shape: "spline", smoothing: 0.4 },
            fill: "tozeroy",
            fillcolor: dark ? "rgba(231,102,36,0.18)" : "rgba(244,114,48,0.12)",
            hovertemplate: "%{customdata}<extra>%{fullData.name}</extra>",
            customdata: current.slice(0, today).map((v) => fmt(fromMinorUnits(v))),
          },
        ]}
      />
    </WidgetCard>
  );
}
