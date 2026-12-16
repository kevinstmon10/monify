"use client";

import EventRepeatRounded from "@mui/icons-material/EventRepeatRounded";
import SavingsRounded from "@mui/icons-material/SavingsRounded";
import Avatar from "@mui/material/Avatar";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import { useMemo } from "react";
import type { StatConfig } from "@core/types/dashboard";
import { computeStat, statDelta, statUpIsGood } from "@core/utils/charts";
import { upcomingSavings } from "@core/utils/savings";
import { EmptyState } from "@/components/ui/EmptyState";
import { NetWorthChart, ProjectionSummary } from "@/features/reports/ReportParts";
import { useFinance } from "@/features/data/FinanceDataProvider";
import { usePreferences } from "@/features/preferences/PreferencesProvider";
import { WidgetCard } from "./WidgetCard";
import { SeeAll } from "./widgets";

/** Siguientes apartados de ahorro, haya o no algo por confirmar. */
export function UpcomingSavingsWidget() {
  const { t, locale } = usePreferences();
  const { savings, accountById, categoryById, money } = useFinance();
  const items = useMemo(() => upcomingSavings(savings, Date.now(), 2).slice(0, 6), [savings]);
  const fmt = new Intl.DateTimeFormat(locale, { weekday: "short", day: "numeric", month: "short" });
  const total = items.filter((i) => i.date !== undefined).reduce((s, i) => s + i.amount, 0);

  return (
    <WidgetCard title={t("widgets.upcomingSavings")} action={<SeeAll href="/savings" />}>
      {items.length === 0 ? (
        <EmptyState title={t("widgets.noUpcomingSavings")} />
      ) : (
        <>
          <Box component="ul" sx={{ listStyle: "none", p: 0, m: 0, display: "grid", gap: 1.5 }}>
            {items.map((it) => {
              const to = accountById.get(it.rule.accountId)?.name ?? "—";
              const cat = categoryById.get(it.rule.categoryId);
              return (
                <Box component="li" key={`${it.rule.id}_${it.n}`} sx={{ display: "flex", alignItems: "center", gap: 1.5 }}>
                  <Avatar sx={{ width: 32, height: 32, bgcolor: "rgba(var(--mui-palette-secondary-mainChannel) / 0.18)", color: "secondary.dark" }}>
                    {it.date !== undefined ? <EventRepeatRounded sx={{ fontSize: 18 }} /> : <SavingsRounded sx={{ fontSize: 18 }} />}
                  </Avatar>
                  <Box sx={{ flex: 1, minWidth: 0 }}>
                    <Typography variant="body2" noWrap sx={{ fontWeight: 500 }}>
                      {it.rule.name}
                    </Typography>
                    <Typography variant="caption" color="text.secondary" noWrap component="p">
                      {it.date !== undefined ? fmt.format(it.date) : t("widgets.onNextDeposit", { category: cat?.name ?? "—" })} · {to}
                    </Typography>
                  </Box>
                  <Typography variant="body2" sx={{ fontWeight: 600, whiteSpace: "nowrap" }}>
                    {money(it.amount)}
                  </Typography>
                </Box>
              );
            })}
          </Box>
          {total > 0 && (
            <Typography variant="caption" color="text.secondary" component="p" sx={{ mt: 2 }}>
              {t("widgets.upcomingSavingsTotal", { amount: money(total) })}
            </Typography>
          )}
        </>
      )}
    </WidgetCard>
  );
}

export function NetWorthWidget() {
  const { t } = usePreferences();
  return (
    <WidgetCard title={t("reports.netWorth")} action={<SeeAll href="/reports" />}>
      <NetWorthChart months={6} height={220} />
    </WidgetCard>
  );
}

export function ProjectionWidget() {
  const { t } = usePreferences();
  return (
    <WidgetCard title={t("reports.projection")} action={<SeeAll href="/reports" />}>
      <ProjectionSummary compact />
    </WidgetCard>
  );
}

/** Tarjeta con una sola cifra (se crea desde la app del iPhone). */
export function StatWidget({ config }: { config: StatConfig }) {
  const { t } = usePreferences();
  const { transactions, categories, accounts, money } = useFinance();
  const r = useMemo(() => computeStat(config, transactions, { categories, accounts }), [config, transactions, categories, accounts]);
  const d = statDelta(r);
  const good = d && (d.value > 0) === statUpIsGood(config);
  const value = r.unit === "money" ? money(r.value) : r.unit === "percent" ? `${r.value} %` : String(r.value);
  return (
    <WidgetCard title={config.title}>
      <Typography sx={{ fontSize: 30, fontWeight: 700 }}>{value}</Typography>
      {d && (
        <Typography variant="body2" sx={{ color: d.value === 0 ? "text.secondary" : good ? "success.main" : "error.main" }}>
          {d.value === 0 ? t("stat.same") : t("stat.vsPrevious", { change: `${d.value > 0 ? "+" : "−"}${Math.abs(d.value)}${d.unit === "pct" ? " %" : " pts"}` })}
        </Typography>
      )}
    </WidgetCard>
  );
}
