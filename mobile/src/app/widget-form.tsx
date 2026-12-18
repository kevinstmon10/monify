import { router, Stack, useLocalSearchParams } from "expo-router";
import { useMemo, useState } from "react";
import { KeyboardAvoidingView, View } from "react-native";
import type { ChartGroupBy, ChartKind, ChartMetric, ChartPeriod, CustomChartConfig, StatConfig, StatMetric } from "@core/types/dashboard";
import { flattenTree } from "@core/utils/categories";
import { chartKindsFor, newWidgetId, WIDGET_DEFAULT_SIZE } from "@core/utils/charts";
import { updateDashboard } from "@core/services/users";
import { AS_CUSTOM, getDraft, setDraft, useDraft } from "../dashboardDraft";
import { db } from "../lib/firebase";
import { accountOption } from "../rows";
import { useFinance } from "../finance";
import { Button, Chips, Field, Label, Screen, SelectField, showSaveError } from "../ui";
import { chartTitle, CustomChartCard, statTitle, StatCard } from "../widgets";

const METRICS: ChartMetric[] = ["expense", "income", "net"];
const GROUPS: ChartGroupBy[] = ["category", "subcategory", "account", "month", "day", "weekday"];
const PERIODS: ChartPeriod[] = ["thisMonth", "lastMonth", "last3", "last6", "last12", "thisYear"];
const STAT_METRICS: StatMetric[] = ["expense", "income", "net", "savingsRate", "avgDaily", "count", "balance"];

/** Crear o editar una tarjeta de dato o una gráfica personalizada del Resumen (solo cambia el borrador; se guarda en "Editar resumen"). */
export default function WidgetForm() {
  const { kind, id, save } = useLocalSearchParams<{ kind: "stat" | "custom"; id?: string; save?: string }>();
  const { uid, categoryTree, accounts, t } = useFinance();
  const existing = useDraft().find((w) => w.id === id);
  const [chart, setChart] = useState<CustomChartConfig>(existing?.custom ?? (existing && AS_CUSTOM[existing.type]) ?? { title: "", metric: "expense", groupBy: "category", chart: "pie", period: "thisMonth" });
  const [stat, setStat] = useState<StatConfig>(existing?.stat ?? { title: "", metric: "expense", period: "thisMonth" });
  const isStat = kind === "stat";

  const catOptions = useMemo(
    () => flattenTree(categoryTree).map(({ category: c, depth }) => ({ value: c.id, label: c.name, depth, icon: c.icon, color: c.color })),
    [categoryTree],
  );
  const accOptions = accounts.filter((a) => !a.archived).map((a) => accountOption(a));

  const setC = (patch: Partial<CustomChartConfig>) =>
    setChart((prev) => {
      const next = { ...prev, ...patch };
      // Si el tipo de gráfica ya no aplica a la nueva combinación, se usa el primero válido.
      const valid: ChartKind[] = chartKindsFor(next.groupBy, next.metric).filter((k) => k !== "treemap" && k !== "waterfall");
      return valid.includes(next.chart) ? next : { ...next, chart: valid[0] };
    });
  const setS = (patch: Partial<StatConfig>) => setStat((prev) => ({ ...prev, ...patch }));

  function done() {
    // Firestore no acepta undefined: los filtros vacíos se quitan.
    const clean = <T extends { categoryId?: string; accountId?: string }>(c: T): T => ({ ...c, categoryId: c.categoryId || undefined, accountId: c.accountId || undefined });
    const patch = isStat ? { type: "stat" as const, stat: clean(stat), custom: undefined } : { type: "custom" as const, custom: clean(chart), stat: undefined };
    setDraft((d) => (existing ? d.map((w) => (w.id === existing.id ? { ...w, ...patch } : w)) : [...d, { id: newWidgetId(), size: WIDGET_DEFAULT_SIZE[patch.type], ...patch }]));
    // Abierto desde el Resumen (mantener presionada una tarjeta): no hay "Editar resumen" que guarde después.
    if (save) updateDashboard(db, uid, getDraft()).catch((e: unknown) => showSaveError(e, t));
    router.back();
  }

  const preview: StatConfig | CustomChartConfig = isStat ? stat : chart;
  return (
    <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
      <Stack.Screen options={{ title: isStat ? (existing ? t("stat.edit") : t("stat.create")) : existing?.type === "custom" ? t("charts.edit") : existing ? t("widgets.changeChart") : t("charts.create") }} />
      <Screen>
        <Label>{t("charts.preview")}</Label>
        <View style={isStat ? { width: "60%" } : undefined}>{isStat ? <StatCard cfg={stat} /> : <CustomChartCard cfg={chart} />}</View>

        <Field
          label={t("charts.title")}
          value={preview.title}
          placeholder={isStat ? statTitle({ ...stat, title: "" }, t) : chartTitle({ ...chart, title: "" }, t)}
          onChangeText={(title) => (isStat ? setS({ title }) : setC({ title }))}
          maxLength={60}
        />
        {isStat ? (
          <>
            <Label>{t("stat.metricLabel")}</Label>
            <Chips items={STAT_METRICS.map((m) => ({ value: m, label: t(`stat.metric.${m}`) }))} value={stat.metric} onChange={(metric) => setS({ metric })} />
            {stat.metric !== "balance" && (
              <>
                <Label>{t("charts.period")}</Label>
                <Chips items={PERIODS.map((p) => ({ value: p, label: t(`charts.period.${p}`) }))} value={stat.period} onChange={(period) => setS({ period })} />
                <SelectField label={t("charts.filterCategory")} value={stat.categoryId ?? ""} options={catOptions} noneLabel={t("common.allF")} onChange={(categoryId) => setS({ categoryId })} searchable />
              </>
            )}
            <SelectField label={t("charts.filterAccount")} value={stat.accountId ?? ""} options={accOptions} noneLabel={t("stat.allAccounts")} onChange={(accountId) => setS({ accountId })} />
          </>
        ) : (
          <>
            <Label>{t("charts.measure")}</Label>
            <Chips items={METRICS.map((m) => ({ value: m, label: t(`charts.metric.${m}`) }))} value={chart.metric} onChange={(metric) => setC({ metric })} />
            <Label>{t("charts.groupByLabel")}</Label>
            <Chips items={GROUPS.map((g) => ({ value: g, label: t(`charts.groupBy.${g}`) }))} value={chart.groupBy} onChange={(groupBy) => setC({ groupBy })} />
            <Label>{t("charts.type")}</Label>
            <Chips items={chartKindsFor(chart.groupBy, chart.metric).filter((k) => k !== "treemap" && k !== "waterfall").map((k) => ({ value: k, label: t(`charts.kind.${k}`) }))} value={chart.chart} onChange={(c) => setC({ chart: c })} />
            <Label>{t("charts.period")}</Label>
            <Chips items={PERIODS.map((p) => ({ value: p, label: t(`charts.period.${p}`) }))} value={chart.period} onChange={(period) => setC({ period })} />
            <SelectField label={t("charts.filterCategory")} value={chart.categoryId ?? ""} options={catOptions} noneLabel={t("common.allF")} onChange={(categoryId) => setC({ categoryId })} searchable />
            <SelectField label={t("charts.filterAccount")} value={chart.accountId ?? ""} options={accOptions} noneLabel={t("stat.allAccounts")} onChange={(accountId) => setC({ accountId })} />
          </>
        )}
        <Button label={t("common.accept")} onPress={done} />
      </Screen>
    </KeyboardAvoidingView>
  );
}
