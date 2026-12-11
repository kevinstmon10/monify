"use client";

import ArrowForwardRounded from "@mui/icons-material/ArrowForwardRounded";
import Box from "@mui/material/Box";
import Card from "@mui/material/Card";
import Typography from "@mui/material/Typography";
import Link from "next/link";
import { useMemo, useState } from "react";
import { endOfMonth, startOfMonth, toDateInput } from "@core/utils/dates";
import { monthReport, tagSummaries } from "@core/utils/reports";
import { CategoryAvatar } from "@/components/ui/CategoryAvatar";
import { EmptyState } from "@/components/ui/EmptyState";
import { MonthSwitcher } from "@/components/ui/MonthSwitcher";
import { PageHeader } from "@/components/ui/PageHeader";
import { useFinance } from "@/features/data/FinanceDataProvider";
import { usePreferences } from "@/features/preferences/PreferencesProvider";
import { DeltaChip, NetWorthChart, ProjectionSummary, StatCard } from "@/features/reports/ReportParts";

export default function ReportsPage() {
  const { t, locale } = usePreferences();
  const { transactions, categoryById, money } = useFinance();
  const [month, setMonth] = useState(startOfMonth());
  const r = useMemo(() => monthReport(transactions, month, categoryById), [transactions, month, categoryById]);
  const isCurrent = month === startOfMonth();
  const pct = (x: number | null) => (x === null ? "—" : `${Math.round(x * 100)}%`);
  const maxCat = Math.max(1, ...r.expenseChanges.map((c) => Math.max(c.current, c.previous)));
  const tags = useMemo(() => tagSummaries(transactions), [transactions]);
  const shortFmt = new Intl.DateTimeFormat(locale, { day: "numeric", month: "short", year: "numeric" });
  const range = `from=${toDateInput(month)}&to=${toDateInput(endOfMonth(month))}`;

  return (
    <>
      <PageHeader title={t("nav.reports")} actions={<MonthSwitcher value={month} onChange={setMonth} />} />

      <Box sx={{ display: "grid", gap: 2, gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr", lg: "repeat(4, 1fr)" }, mb: 2 }}>
        <StatCard label={t("dashboard.income")} value={`+${money(r.income)}`} color="success.main">
          <DeltaChip current={r.income} previous={r.previous.income} goodWhenUp />
        </StatCard>
        <StatCard label={t("dashboard.expenses")} value={`−${money(r.expense)}`}>
          <DeltaChip current={r.expense} previous={r.previous.expense} goodWhenUp={false} />
        </StatCard>
        <StatCard label={t("reports.saved")} value={`${r.net < 0 ? "−" : ""}${money(Math.abs(r.net))}`} color={r.net < 0 ? "error.main" : undefined}>
          <DeltaChip current={r.net} previous={r.previous.net} goodWhenUp />
        </StatCard>
        <StatCard label={t("reports.savingsRate")} value={pct(r.savingsRate)} color={r.savingsRate !== null && r.savingsRate < 0 ? "error.main" : "secondary.dark"}>
          <Typography variant="caption" color="text.secondary">
            {t("reports.savingsRateHint", { prev: pct(r.previousSavingsRate) })}
          </Typography>
        </StatCard>
      </Box>

      <Box sx={{ display: "grid", gap: 2, gridTemplateColumns: { xs: "1fr", md: isCurrent ? "3fr 2fr" : "1fr" }, mb: 2 }}>
        <Card component="section" aria-labelledby="changes-title" sx={{ p: 3 }}>
          <Typography id="changes-title" variant="h2" sx={{ mb: 0.5 }}>
            {t("reports.whatChanged")}
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
            {t("reports.whatChangedDesc")}
          </Typography>
          {r.expenseChanges.length === 0 ? (
            <EmptyState title={t("reports.noExpenses")} />
          ) : (
            <Box component="ul" sx={{ listStyle: "none", p: 0, m: 0, display: "grid", gap: 1.75 }}>
              {r.expenseChanges.slice(0, 8).map((c) => {
                const cat = c.categoryId ? categoryById.get(c.categoryId) : undefined;
                const href = `/transactions?type=expense&category=${c.categoryId || "none"}&${range}`;
                return (
                  <Box component="li" key={c.categoryId || "none"}>
                    <Box
                      component={Link}
                      href={href}
                      sx={{ display: "flex", alignItems: "center", gap: 1.5, color: "inherit", textDecoration: "none", borderRadius: 2, "&:hover .go": { opacity: 1 } }}
                    >
                      <CategoryAvatar category={cat} size={32} />
                      <Box sx={{ flex: 1, minWidth: 0 }}>
                        <Box sx={{ display: "flex", justifyContent: "space-between", gap: 1 }}>
                          <Typography variant="body2" noWrap sx={{ fontWeight: 500 }}>
                            {cat?.name ?? t("common.noCategory")}
                          </Typography>
                          <Typography variant="body2" sx={{ fontWeight: 600, whiteSpace: "nowrap" }}>
                            {money(c.current)}
                          </Typography>
                        </Box>
                        {/* Barra de este mes sobre una barra gris con el mes anterior. */}
                        <Box
                          role="img"
                          aria-label={`${cat?.name ?? t("common.noCategory")}: ${money(c.current)}; ${t("reports.prevMonth", { amount: money(c.previous) })}`}
                          sx={{ position: "relative", my: 0.75, height: 6, borderRadius: 3, bgcolor: "action.hover", overflow: "hidden" }}
                        >
                          <Box sx={{ position: "absolute", inset: 0, width: `${(c.previous / maxCat) * 100}%`, bgcolor: "action.disabledBackground", borderRadius: 3 }} />
                          <Box sx={{ position: "absolute", top: 0, bottom: 0, left: 0, width: `${(c.current / maxCat) * 100}%`, bgcolor: "primary.main", borderRadius: 3 }} />
                        </Box>
                        <Typography variant="caption" color="text.secondary">
                          {t("reports.prevMonth", { amount: money(c.previous) })}
                          {"  "}
                          <Box component="span" sx={{ fontWeight: 600, color: c.delta > 0 ? "error.main" : c.delta < 0 ? "success.main" : "text.secondary" }}>
                            {c.delta > 0 ? "▲ +" : c.delta < 0 ? "▼ −" : ""}
                            {c.delta !== 0 && money(Math.abs(c.delta))}
                          </Box>
                        </Typography>
                      </Box>
                      <ArrowForwardRounded className="go" fontSize="small" sx={{ opacity: 0.35, transition: "opacity 120ms" }} />
                    </Box>
                  </Box>
                );
              })}
            </Box>
          )}
          {r.biggestExpense && (
            <Typography variant="body2" color="text.secondary" sx={{ mt: 2.5 }}>
              {t("reports.biggest", {
                amount: money(r.biggestExpense.amount),
                what: r.biggestExpense.note || categoryById.get(r.biggestExpense.categoryId ?? "")?.name || t("type.expense"),
              })}
            </Typography>
          )}
        </Card>

        {isCurrent && (
          <Card component="section" aria-label={t("reports.projection")} sx={{ p: 3 }}>
            <Typography variant="h2" sx={{ mb: 2 }}>
              {t("reports.projection")}
            </Typography>
            <ProjectionSummary />
          </Card>
        )}
      </Box>

      {tags.length > 0 && (
        <Card component="section" aria-labelledby="tags-title" sx={{ p: 3, mb: 2 }}>
          <Typography id="tags-title" variant="h2" sx={{ mb: 0.5 }}>
            {t("tags.title")}
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
            {t("tags.titleDesc")}
          </Typography>
          <Box sx={{ display: "grid", gap: 1.5, gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr", lg: "repeat(3, 1fr)" } }}>
            {tags.map((tg) => (
              <Box
                key={tg.tag}
                component={Link}
                href={`/transactions?tag=${encodeURIComponent(tg.tag)}`}
                sx={{ p: 2, borderRadius: 3, border: 1, borderColor: "divider", color: "inherit", textDecoration: "none", "&:hover": { borderColor: "primary.main" } }}
              >
                <Typography sx={{ fontWeight: 600, color: "primary.main" }}>#{tg.tag}</Typography>
                <Typography sx={{ fontSize: "1.25rem", fontWeight: 700 }}>{money(tg.expense)}</Typography>
                <Typography variant="caption" color="text.secondary">
                  {t("tags.count", { n: tg.count })} · {shortFmt.format(tg.first)}
                  {tg.last !== tg.first ? ` – ${shortFmt.format(tg.last)}` : ""}
                </Typography>
              </Box>
            ))}
          </Box>
        </Card>
      )}

      <Card component="section" aria-labelledby="nw-title" sx={{ p: 3 }}>
        <Typography id="nw-title" variant="h2" sx={{ mb: 0.5 }}>
          {t("reports.netWorth")}
        </Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
          {t("reports.netWorthDesc")}
        </Typography>
        <NetWorthChart months={12} height={280} />
      </Card>
    </>
  );
}
