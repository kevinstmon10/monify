import { router, Stack } from "expo-router";
import { useState } from "react";
import { Pressable, Text, View, type ColorValue } from "react-native";
import type { MessageKey } from "@core/i18n";
import { updateDashboard } from "@core/services/users";
import type { DashboardWidget, WidgetSize, WidgetType } from "@core/types/dashboard";
import { DEFAULT_DASHBOARD, newWidgetId, WIDGET_DEFAULT_SIZE } from "@core/utils/charts";
import { AS_CUSTOM, setDraft, useDraft } from "../dashboardDraft";
import { useFinance } from "../finance";
import { db } from "../lib/firebase";
import { colors } from "../theme";
import { actionSheet, Button, Card, Chips, Help, Icon, type IconName, Screen, showSaveError } from "../ui";
import { chartTitle, statTitle } from "../widgets";

type Preset = Exclude<WidgetType, "custom" | "stat">;

/** Icono y nombre de cada tarjeta predefinida (mismo catálogo que la web). */
const META: Record<Preset, { icon: IconName; title: MessageKey }> = {
  summary: { icon: "dashboard", title: "widgets.summary" },
  byCategory: { icon: "donut-large", title: "dashboard.byCategory" },
  trend: { icon: "bar-chart", title: "dashboard.trend" },
  recent: { icon: "receipt-long", title: "dashboard.recent" },
  balances: { icon: "account-balance-wallet", title: "widgets.balances" },
  budgets: { icon: "pie-chart", title: "nav.budgets" },
  upcoming: { icon: "event-repeat", title: "widgets.upcoming" },
  topExpenses: { icon: "trending-down", title: "widgets.topExpenses" },
  dailySpending: { icon: "show-chart", title: "widgets.dailySpending" },
  upcomingSavings: { icon: "savings", title: "widgets.upcomingSavings" },
  netWorth: { icon: "trending-up", title: "reports.netWorth" },
  projection: { icon: "query-stats", title: "reports.projection" },
};

const SIZES: WidgetSize[] = ["small", "medium", "large"];

/** Editar el Resumen: ordenar, cambiar tamaño, quitar y agregar tarjetas. Se guarda en el perfil (igual que la web). */
export default function DashboardEdit() {
  const { uid, profile, t } = useFinance();
  // El borrador arranca con el panel guardado; el formulario de cada tarjeta lo modifica.
  useState(() => setDraft(profile?.dashboard ?? DEFAULT_DASHBOARD));
  const draft = useDraft();
  const [saving, setSaving] = useState(false);

  const update = (id: string, patch: Partial<DashboardWidget>) => setDraft((d) => d.map((w) => (w.id === id ? { ...w, ...patch } : w)));
  const move = (i: number, by: number) =>
    setDraft((d) => {
      const next = [...d];
      [next[i], next[i + by]] = [next[i + by], next[i]];
      return next;
    });
  const title = (w: DashboardWidget) => (w.type === "custom" ? (w.custom ? chartTitle(w.custom, t) : "") : w.type === "stat" ? (w.stat ? statTitle(w.stat, t) : "") : t(META[w.type].title));
  const icon = (w: DashboardWidget): IconName => (w.type === "custom" ? "insert-chart" : w.type === "stat" ? "numbers" : META[w.type].icon);

  function add() {
    const present = new Set(draft.map((w) => w.type));
    actionSheet(
      t("widgets.addCard"),
      [
        { label: t("stat.create"), onPress: () => router.push({ pathname: "/widget-form", params: { kind: "stat" } }) },
        { label: t("charts.create"), onPress: () => router.push({ pathname: "/widget-form", params: { kind: "custom" } }) },
        ...(Object.keys(META) as Preset[])
          .filter((type) => !present.has(type))
          .map((type) => ({ label: t(META[type].title), onPress: () => setDraft((d) => [...d, { id: newWidgetId(), type, size: WIDGET_DEFAULT_SIZE[type] }]) })),
      ],
      t("common.cancel"),
    );
  }

  async function save() {
    setSaving(true);
    try {
      await updateDashboard(db, uid, draft);
      router.back();
    } catch (e) {
      showSaveError(e, t);
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <Stack.Screen options={{ title: t("dashboard.edit") }} />
      <Screen>
        <Help>{t("dashboard.editHint")}</Help>
        {draft.map((w, i) => {
          const editable = w.type === "custom" || w.type === "stat" || AS_CUSTOM[w.type];
          return (
            <Card key={w.id} style={{ gap: 10 }}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
                <Icon name={icon(w)} size={22} color={colors.primary} />
                <Text style={{ flex: 1, fontSize: 16, fontWeight: "600", color: colors.text }} numberOfLines={2}>
                  {title(w)}
                </Text>
                <IconButton icon="arrow-upward" label={t("widgets.moveUp")} disabled={i === 0} onPress={() => move(i, -1)} />
                <IconButton icon="arrow-downward" label={t("widgets.moveDown")} disabled={i === draft.length - 1} onPress={() => move(i, 1)} />
                <IconButton icon="close" label={t("widgets.remove")} color={colors.expense} onPress={() => setDraft((d) => d.filter((x) => x.id !== w.id))} />
              </View>
              <Chips
                items={SIZES.map((size) => ({ value: size, label: t(`widgets.mobileSize.${size}` as MessageKey) }))}
                value={w.size === "wide" ? "medium" : w.size}
                onChange={(size) => update(w.id, { size })}
              />
              {editable && (
                <Pressable
                  accessibilityRole="button"
                  onPress={() => router.push({ pathname: "/widget-form", params: { kind: w.type === "stat" ? "stat" : "custom", id: w.id } })}
                  hitSlop={6}
                  style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 6, minHeight: 32, opacity: pressed ? 0.5 : 1 })}
                >
                  <Icon name={w.type === "stat" || w.type === "custom" ? "edit" : "insert-chart"} size={18} color={colors.primary} />
                  <Text style={{ color: colors.primary, fontWeight: "600" }}>{w.type === "stat" || w.type === "custom" ? t("widgets.editCard") : t("widgets.changeChart")}</Text>
                </Pressable>
              )}
            </Card>
          );
        })}
        <Button kind="secondary" icon="add" label={t("widgets.addCard")} onPress={add} />
        <Button kind="secondary" icon="restart-alt" label={t("widgets.reset")} onPress={() => setDraft(DEFAULT_DASHBOARD)} />
        <Button label={saving ? t("common.saving") : t("common.save")} onPress={save} disabled={saving} />
      </Screen>
    </>
  );
}

function IconButton({ icon, label, onPress, disabled, color = colors.primary }: { icon: IconName; label: string; onPress: () => void; disabled?: boolean; color?: ColorValue }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => ({ width: 36, height: 44, alignItems: "center", justifyContent: "center", opacity: disabled ? 0.25 : pressed ? 0.5 : 1 })}
    >
      <Icon name={icon} size={22} color={color} />
    </Pressable>
  );
}
