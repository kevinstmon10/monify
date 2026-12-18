import * as Haptics from "expo-haptics";
import { router, Stack } from "expo-router";
import { useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Alert, Animated, PanResponder, Pressable, View, type GestureResponderEvent, type LayoutRectangle } from "react-native";
import { Text } from "../../../hiddenText";
import { colors, signColor } from "../../../theme";
import type { DashboardWidget } from "@core/types/dashboard";
import { updateDashboard } from "@core/services/users";
import { DEFAULT_DASHBOARD } from "@core/utils/charts";
import { addMonths, startOfMonth } from "@core/utils/dates";
import { monthReport } from "@core/utils/reports";
import { safeToSpend } from "@core/utils/spending";
import { HomeSkeleton } from "../../../skeleton";
import { useFinance } from "../../../finance";
import { Appear, CountUp, ScalePress, useLift } from "../../../motion";
import { db } from "../../../lib/firebase";
import { InsightsCard } from "../../../insights";
import { setPref, useRecapClosed } from "../../../prefs";
import { actionSheet, Button, Card, CardFill, cap, HeaderButton, Icon, Muted, Screen, showSaveError, Stat } from "../../../ui";
import { Invites, Notices, PendingSavings, useMonthBalance, Widget, widgetTitle } from "../../../widgets";
import { AS_CUSTOM, setDraft } from "../../../dashboardDraft";
import type { MessageKey } from "@core/i18n";

const SIZES = ["small", "medium", "large"] as const;

export default function Home() {
  const { profile, loading, t, offline, hidden } = useFinance();
  const widgets = profile?.dashboard ?? DEFAULT_DASHBOARD;
  const [dragging, setDragging] = useState(false);
  return (
    <>
      <Stack.Screen
        options={{
          title: t("nav.dashboard"),
          headerLeft: () => <HeaderButton icon={hidden ? "visibility-off" : "visibility"} label={t(hidden ? "device.showAmounts" : "device.hideAmounts")} onPress={() => void setPref("hidden", !hidden)} />,
          headerRight: () => (
            <View style={{ flexDirection: "row", gap: 16 }}>
              <HeaderButton icon="tune" label={t("dashboard.edit")} onPress={() => router.push("/dashboard-edit")} />
              <HeaderButton icon="add" label={t("tx.new")} onPress={() => router.push("/tx")} />
            </View>
          ),
        }}
      />
      <Screen refreshable scrollEnabled={!dragging}>
        {offline && (
          <View accessibilityRole="alert" style={{ flexDirection: "row", alignItems: "center", gap: 8, alignSelf: "center", paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999, backgroundColor: colors.soft }}>
            <Icon name="cloud-off" size={16} color={colors.warning} />
            <Text style={{ color: colors.warning, fontSize: 13, fontWeight: "500" }}>{t("device.offline")}</Text>
          </View>
        )}
        {!loading && (
          <Appear>
            <HeroCard />
          </Appear>
        )}
        {!loading && <InsightsCard />}
        {!loading && <MonthRecap />}
        <Invites />
        <PendingSavings />
        <Notices />
        {loading ? <HomeSkeleton label={t("common.loading")} /> : <WidgetGrid widgets={widgets} onDragging={setDragging} />}
        {!loading && <Button kind="secondary" icon="tune" label={t("dashboard.edit")} onPress={() => router.push("/dashboard-edit")} />}
      </Screen>
    </>
  );
}

/**
 * Tarjeta principal: "Puedes gastar hoy" en grande y, debajo, el balance del mes. Al tocarla explica el cálculo.
 * Fondo de tarjeta con los montos en verde/rojo del tema (contraste en claro y oscuro) y un ícono de estado.
 */
function HeroCard() {
  const { accounts, transactions, recurring, savings, budgets, categories, money, t, locale } = useFinance();
  const r = useMemo(() => safeToSpend(accounts, transactions, recurring, savings, undefined, { budgets, categories }), [accounts, transactions, recurring, savings, budgets, categories]);
  const m = useMonthBalance();
  const over = r.leftToday < 0;
  const until = new Intl.DateTimeFormat(locale, { day: "numeric", month: "short" }).format(r.until);
  const [now] = useState(() => Date.now());
  const month = new Intl.DateTimeFormat(locale, { month: "long" }).format(now);
  const soft = { color: colors.muted, fontSize: 14 } as const;
  const help = over ? t("today.overHelp", { perDay: money(r.perDay) }) : r.spentToday ? t("today.spent", { spent: money(r.spentToday), perDay: money(r.perDay) }) : t(r.toPayday ? "today.perDayPayday" : "today.perDay", { days: r.daysLeft, date: until });
  return (
    <ScalePress
      accessibilityRole="button"
      accessibilityHint={t("today.how")}
      onPress={() =>
        Alert.alert(
          t("today.how"),
          t("today.explain", {
            cash: money(r.cash),
            incoming: money(r.incoming),
            committed: money(r.committed),
            reserved: money(r.reserved),
            days: r.daysLeft,
            until: t(r.toPayday ? "today.untilPayday" : "today.untilMonth", { date: until }),
            perDay: money(r.perDay),
            spent: money(r.spentToday),
          }),
        )
      }
      style={{ backgroundColor: colors.card, borderRadius: 24, borderCurve: "continuous", padding: 20, gap: 6, overflow: "hidden" }}
    >
      <View pointerEvents="none" style={{ position: "absolute", width: 240, height: 240, borderRadius: 120, right: -80, top: -110, backgroundColor: colors.primarySoft }} />
      <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
        {/* Ícono además del color: el estado no depende solo de verde/rojo. */}
        <Icon name={over ? "warning-amber" : "check-circle-outline"} size={18} color={signColor(r.leftToday)} />
        <Text style={{ ...soft, fontWeight: "600", flex: 1 }}>{over ? t("today.overTitle") : t("today.title")}</Text>
        <Icon name="info-outline" size={20} color={colors.primary} />
      </View>
      <CountUp value={r.leftToday} format={(n) => `${n < 0 ? "−" : ""}${money(Math.abs(n))}`} style={{ color: signColor(r.leftToday), fontSize: 40, fontWeight: "800", letterSpacing: -1, fontVariant: ["tabular-nums"] }} adjustsFontSizeToFit numberOfLines={1} />
      <Text style={soft}>{help}</Text>
      <View style={{ height: 1, backgroundColor: colors.border, marginVertical: 10 }} />
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
        <Text style={{ ...soft, fontWeight: "600" }}>{t("dashboard.balanceOf", { month })}</Text>
        <CountUp value={m.net} format={(n) => `${n < 0 ? "−" : ""}${money(Math.abs(n))}`} style={{ flexShrink: 1, color: signColor(m.net), fontSize: 22, fontWeight: "700", fontVariant: ["tabular-nums"] }} adjustsFontSizeToFit numberOfLines={1} />
      </View>
      <View style={{ flexDirection: "row", gap: 16, flexWrap: "wrap" }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }} accessible accessibilityLabel={`${t("dashboard.income")} ${money(m.income)}`}>
          <Icon name="south-west" size={16} color={colors.income} />
          <Text style={{ ...soft, fontVariant: ["tabular-nums"] }}>{money(m.income)}</Text>
        </View>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }} accessible accessibilityLabel={`${t("dashboard.expenses")} ${money(m.expense)}`}>
          <Icon name="north-east" size={16} color={colors.expense} />
          <Text style={{ ...soft, fontVariant: ["tabular-nums"] }}>{money(m.expense)}</Text>
        </View>
      </View>
      {m.apart > 0 && <Text style={{ ...soft, fontSize: 13 }}>{t("dashboard.withoutSeparate", { amount: money(m.apart) })}</Text>}
    </ScalePress>
  );
}

/** "Tu mes en resumen": la primera semana de cada mes, cómo te fue en el anterior (se puede cerrar). */
function MonthRecap() {
  const { transactions, categoryById, money, t, locale } = useFinance();
  const closed = useRecapClosed();
  const [now] = useState(() => new Date());
  const month = addMonths(startOfMonth(now.getTime()), -1);
  const r = useMemo(() => monthReport(transactions, month, categoryById), [transactions, month, categoryById]);
  if (now.getDate() > 7 || closed === undefined || closed === month || r.count === 0) return null;
  const name = cap(new Intl.DateTimeFormat(locale, { month: "long" }).format(month));
  const change = r.previous.expense ? Math.round(((r.expense - r.previous.expense) / r.previous.expense) * 100) : null;
  const top = [...r.expenseChanges].sort((a, b) => b.current - a.current)[0];
  const topName = top && top.current > 0 ? (categoryById.get(top.categoryId)?.name ?? t("common.noCategory")) : null;
  return (
    <Card>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
        <Icon name="insights" size={22} color={colors.primary} />
        <Text accessibilityRole="header" style={{ flex: 1, fontSize: 17, fontWeight: "600", color: colors.text }}>
          {t("recap.title", { month: name })}
        </Text>
        <Pressable accessibilityRole="button" accessibilityLabel={t("recap.close")} onPress={() => void setPref("recap", month)} hitSlop={8} style={{ width: 44, height: 44, alignItems: "center", justifyContent: "center", marginRight: -10 }}>
          <Icon name="close" size={20} color={colors.muted} />
        </Pressable>
      </View>
      <View style={{ flexDirection: "row", gap: 12 }}>
        <Stat icon={r.net >= 0 ? "savings" : "trending-down"} label={r.net >= 0 ? t("recap.saved") : t("recap.overspent")} value={money(Math.abs(r.net))} color={r.net >= 0 ? colors.income : colors.expense} />
        <Stat icon="shopping-cart" label={t("recap.spent")} value={money(r.expense)} color={colors.expense} />
      </View>
      {change !== null && change !== 0 && (
        <Muted style={{ fontSize: 14 }}>{t(change > 0 ? "recap.more" : "recap.less", { pct: Math.abs(change) })}</Muted>
      )}
      {topName && <Muted style={{ fontSize: 14 }}>{t("recap.top", { name: topName, amount: money(top.current) })}</Muted>}
      <Button kind="secondary" icon="bar-chart" label={t("recap.open")} onPress={() => router.push({ pathname: "/more/reports", params: { month: String(month) } })} />
    </Card>
  );
}

/** Espera al mantener presionada una tarjeta antes de levantarla para arrastrarla. */
const HOLD_MS = 350;

/**
 * Tarjetas del resumen. "Mitad" va de dos en dos; el resto ocupa toda la fila.
 * Mantén presionada una tarjeta y arrástrala: cambia de lugar con la que quede bajo el dedo y el orden se guarda al soltar.
 */
function WidgetGrid({ widgets, onDragging }: { widgets: DashboardWidget[]; onDragging: (on: boolean) => void }) {
  const { uid, t } = useFinance();
  // Orden local mientras se arrastra y hasta que llega el perfil guardado (entonces `widgets` cambia y se descarta).
  const [local, setLocal] = useState<{ base: DashboardWidget[]; list: DashboardWidget[] } | null>(null);
  const list = local?.base === widgets ? local.list : widgets;
  const listRef = useRef(list);
  useLayoutEffect(() => {
    listRef.current = list;
  });
  const layouts = useRef(new Map<string, LayoutRectangle>());
  const rowWidth = useRef(0);
  const [pan] = useState(() => new Animated.ValueXY());
  const [activeId, setActiveId] = useState<string | null>(null);
  const drag = useRef<{ id: string; start: LayoutRectangle; settling: number } | null>(null);

  const start = (id: string) => {
    const r = layouts.current.get(id);
    if (!r) return;
    drag.current = { id, start: r, settling: 0 };
    pan.setValue({ x: 0, y: 0 });
    setActiveId(id);
    onDragging(true);
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
  };
  const move = (dx: number, dy: number) => {
    const d = drag.current;
    if (!d) return;
    const cur = listRef.current;
    const own = layouts.current.get(d.id);
    // El centro de la tarjeta sigue al dedo (con su tamaño actual: una "Mitad" sola se encoge al levantarla).
    const x = d.start.x + dx + (own ?? d.start).width / 2;
    const y = d.start.y + dy + (own ?? d.start).height / 2;
    const ready = Date.now() > d.settling;
    // Hueco junto a una "Mitad" sola en su fila: una "Mitad" que cae ahí se pone a su lado.
    if (ready && own && own.width < rowWidth.current * 0.6) {
      const at = (w: DashboardWidget) => layouts.current.get(w.id);
      const lone = cur.find((w) => {
        const r = at(w);
        return w.id !== d.id && r && r.width < rowWidth.current * 0.6 && y >= r.y && y <= r.y + r.height && x > r.x + r.width && !cur.some((o) => o.id !== w.id && Math.abs((at(o)?.y ?? -1) - r.y) < 1);
      });
      if (lone) {
        const next = cur.filter((w) => w.id !== d.id);
        next.splice(next.indexOf(lone) + 1, 0, cur.find((w) => w.id === d.id)!);
        listRef.current = next;
        d.settling = Date.now() + 400;
        setLocal({ base: widgets, list: next });
      }
    }
    // De las tarjetas a esa altura, la más cercana en horizontal (una tarjeta completa cae junto a una "Mitad").
    let target = -1;
    let best = Infinity;
    // Tras un cambio, espera a que la cuadrícula se acomode (posiciones nuevas) para no rebotar entre dos lugares.
    if (ready && Date.now() > d.settling) cur.forEach((w, i) => {
      const r = layouts.current.get(w.id);
      if (w.id === d.id || !r || y < r.y || y > r.y + r.height) return;
      const dist = Math.max(r.x - x, 0, x - (r.x + r.width));
      if (dist < best) [best, target] = [dist, i];
    });
    // Solo cambia al pasar la mitad de la otra tarjeta; si no, una chica y una grande rebotan entre sí.
    const r = target >= 0 ? layouts.current.get(cur[target].id) : undefined;
    if (r && own) {
      const before = target < cur.findIndex((w) => w.id === d.id);
      // Se compara el borde que va por delante (arriba al subir, abajo al bajar) con la mitad de la otra.
      const [p, half, mid] = Math.abs(r.y - own.y) < 1 ? [x, own.width / 2, r.x + r.width / 2] : [y, own.height / 2, r.y + r.height / 2];
      if (before ? p - half > mid : p + half < mid) target = -1;
    }
    if (target >= 0) {
      const next = cur.filter((w) => w.id !== d.id);
      next.splice(target, 0, cur.find((w) => w.id === d.id)!);
      listRef.current = next;
      d.settling = Date.now() + 400;
      setLocal({ base: widgets, list: next });
    }
    const now = layouts.current.get(d.id) ?? d.start;
    pan.setValue({ x: d.start.x + dx - now.x, y: d.start.y + dy - now.y });
  };
  /** Menú al mantener presionada una tarjeta sin moverla: editar, tamaño o quitar. Se guarda al momento. */
  const menu = (w: DashboardWidget) => {
    const save = (next: DashboardWidget[]) => {
      setLocal({ base: widgets, list: next });
      updateDashboard(db, uid, next).catch((e: unknown) => {
        setLocal(null);
        showSaveError(e, t);
      });
    };
    const cur = listRef.current;
    const editable = w.type === "custom" || w.type === "stat" || !!AS_CUSTOM[w.type];
    const size = w.size === "wide" ? "medium" : w.size;
    actionSheet(widgetTitle(w, t), [
      ...(editable
        ? [{
            label: w.type === "stat" || w.type === "custom" ? t("widgets.editCard") : t("widgets.changeChart"),
            onPress: () => {
              setDraft(cur);
              router.push({ pathname: "/widget-form", params: { kind: w.type === "stat" ? "stat" : "custom", id: w.id, save: "1" } });
            },
          }]
        : []),
      ...SIZES.filter((x) => x !== size).map((x) => ({
        label: t("widgets.sizeTo", { size: t(`widgets.mobileSize.${x}` as MessageKey) }),
        onPress: () => save(cur.map((o) => (o.id === w.id ? { ...o, size: x } : o))),
      })),
      { label: t("dashboard.edit"), onPress: () => router.push("/dashboard-edit") },
      { label: t("widgets.remove"), destructive: true, onPress: () => save(cur.filter((o) => o.id !== w.id)) },
    ], t("common.cancel"));
  };
  const end = (moved: boolean) => {
    if (!drag.current) return;
    const { id } = drag.current;
    drag.current = null;
    onDragging(false);
    // Sin driver nativo: al soltar la tarjeta, una transformación nativa quedaría pegada a la vista.
    Animated.spring(pan, { toValue: { x: 0, y: 0 }, useNativeDriver: false, speed: 30 }).start(() => setActiveId((id) => (drag.current ? id : null)));
    const order = listRef.current;
    const held = order.find((w) => w.id === id);
    // Levantada y soltada sin moverla: en vez de arrastrar, abre su menú.
    if (!moved && held) return menu(held);
    if (order.some((w, i) => w.id !== widgets[i]?.id)) {
      updateDashboard(db, uid, order).catch((e: unknown) => {
        setLocal(null);
        showSaveError(e, t);
      });
    }
  };

  // Una "Mitad" sin pareja en su fila ocupa todo el ancho para no dejar un hueco; al arrastrar vuelve a la mitad
  // y el hueco queda libre para soltar otra ahí.
  // El balance del mes ya va en la tarjeta principal: "summary" no se dibuja aquí, pero se conserva en el orden (la web la usa).
  const shown = list.filter((w) => w.type !== "summary");
  const paired = new Set<string>();
  for (let i = 0; i < shown.length; i++)
    if (shown[i].size === "small" && shown[i + 1]?.size === "small") {
      paired.add(shown[i].id);
      paired.add(shown[i + 1].id);
      i++;
    }

  return (
    <View onLayout={(e) => (rowWidth.current = e.nativeEvent.layout.width)} style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", rowGap: 12 }}>
      {shown.map((w, i) => (
        <DraggableCard
          key={w.id}
          active={activeId === w.id}
          pan={pan}
          width={w.size === "small" && (paired.has(w.id) || activeId) ? "48.4%" : "100%"}
          onLayout={(r) => {
            layouts.current.set(w.id, r);
            if (drag.current?.id === w.id) drag.current.settling = 0;
          }}
          onStart={() => start(w.id)}
          onMove={move}
          onEnd={end}
        >
          <Appear index={i + 1} style={{ flexGrow: 1 }}>
            <Widget w={w} />
          </Appear>
        </DraggableCard>
      ))}
    </View>
  );
}

function DraggableCard({ children, active, pan, width, onLayout, onStart, onMove, onEnd }: { children: ReactNode; active: boolean; pan: Animated.ValueXY; width: `${number}%`; onLayout: (r: LayoutRectangle) => void; onStart: () => void; onMove: (dx: number, dy: number) => void; onEnd: (moved: boolean) => void }) {
  // Callbacks al día para el PanResponder, que se crea una sola vez.
  const cb = useRef({ onStart, onMove, onEnd });
  useLayoutEffect(() => {
    cb.current = { onStart, onMove, onEnd };
  });
  const hold = useRef<{ timer?: ReturnType<typeof setTimeout>; x: number; y: number; on: boolean; moved?: boolean }>({ x: 0, y: 0, on: false });
  const cancelHold = () => clearTimeout(hold.current.timer);
  const lift = useLift(active);
  const [responder] = useState(() =>
    PanResponder.create({
      // Solo se apropia del toque cuando la tarjeta ya se levantó: los toques y el desplazamiento normales siguen igual.
      onMoveShouldSetPanResponderCapture: () => hold.current.on,
      onPanResponderTerminationRequest: () => false,
      onPanResponderMove: (_, g) => {
        if (Math.hypot(g.dx, g.dy) > 8) hold.current.moved = true;
        cb.current.onMove(g.dx, g.dy);
      },
      onPanResponderRelease: () => finish(),
      onPanResponderTerminate: () => finish(),
    }),
  );
  function finish() {
    clearTimeout(hold.current.timer);
    if (hold.current.on) cb.current.onEnd(!!hold.current.moved);
    hold.current.on = false;
  }
  const touchStart = (e: GestureResponderEvent) => {
    const { pageX: x, pageY: y } = e.nativeEvent;
    cancelHold();
    hold.current = {
      x,
      y,
      on: false,
      timer: setTimeout(() => {
        hold.current.on = true;
        cb.current.onStart();
      }, HOLD_MS),
    };
  };
  // Si el dedo se mueve antes de tiempo es un desplazamiento normal, no un arrastre.
  const touchMove = (e: GestureResponderEvent) => {
    if (!hold.current.on && Math.hypot(e.nativeEvent.pageX - hold.current.x, e.nativeEvent.pageY - hold.current.y) > 10) cancelHold();
  };
  return (
    <Animated.View
      {...responder.panHandlers}
      onTouchStart={touchStart}
      onTouchMove={touchMove}
      onTouchEnd={finish}
      onTouchCancel={finish}
      onLayout={(e) => onLayout(e.nativeEvent.layout)}
      style={[
        { width, zIndex: active ? 10 : 0 },
        // Se levanta con un resorte y sombra; al soltar baja igual.
        active
          ? { transform: [...pan.getTranslateTransform(), { scale: lift }], shadowColor: "#000", shadowOpacity: 0.22, shadowRadius: 18, shadowOffset: { width: 0, height: 10 } }
          : { transform: [{ translateX: 0 }, { translateY: 0 }, { scale: lift }] },
      ]}
    >
      <CardFill.Provider value>{children}</CardFill.Provider>
    </Animated.View>
  );
}
