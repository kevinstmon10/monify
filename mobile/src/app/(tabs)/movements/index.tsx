import { router, Stack, useLocalSearchParams } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import { Animated, Pressable, RefreshControl, SectionList, View } from "react-native";
import { Text } from "../../../hiddenText";
import type { TransactionType } from "@core/types/finance";
import { flattenTree } from "@core/utils/categories";
import { addMonths, endOfMonth, startOfDay, startOfMonth } from "@core/utils/dates";
import { allTags, filterTransactions, type TransactionFilter } from "@core/utils/filters";
import { summarize } from "@core/utils/money";
import { shareTransactionsCsv } from "../../../export";
import { RowsSkeleton } from "../../../skeleton";
import { useFinance } from "../../../finance";
import { TxRow, accountOption } from "../../../rows";
import { Appear, CountUp, MotionKey, SlideFrom, SwipeRow, useHiddenFade, useScreenMotion } from "../../../motion";
import { deleteTransaction } from "@core/services/finance";
import { db } from "../../../lib/firebase";
import { colors, signColor } from "../../../theme";
import { Button, cap, confirm, showSaveError, Card, Chips, Empty, HeaderButton, Icon, Muted, SelectField, Stat } from "../../../ui";

export default function Movements() {
  const { transactions, categories, categoryTree, categoryById, accounts, accountById, money, t, locale, loading } = useFinance();
  const params = useLocalSearchParams<{ accountId?: string; tag?: string }>();
  const motion = useScreenMotion();
  const fade = useHiddenFade();
  const { uid } = useFinance();
  function remove(tx: (typeof items)[number]) {
    confirm(t("common.delete"), t("common.confirmDelete", { name: tx.note || t(`type.${tx.type}`) }), t("common.delete"), () => deleteTransaction(db, uid, tx).catch((e) => showSaveError(e, t)), t("common.cancel"));
  }
  // Dirección del último cambio de mes: la lista entra desde ese lado.
  const [dir, setDir] = useState(0);
  const step = (n: number) => {
    setDir(n);
    setMonth((m) => addMonths(m ?? startOfMonth(Date.now()), n));
  };
  const [month, setMonth] = useState<number | null>(startOfMonth(Date.now()));
  const [type, setType] = useState<TransactionType | "">("");
  const [accountId, setAccountId] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [tag, setTag] = useState("");
  const [query, setQuery] = useState("");
  const [more, setMore] = useState(false);

  // Desde Cuentas o Reportes se llega con un filtro ya puesto.
  useEffect(() => {
    if (params.accountId) {
      setAccountId(params.accountId);
      setMore(true);
    }
    if (params.tag) {
      setTag(params.tag);
      setMonth(null);
      setMore(true);
    }
  }, [params.accountId, params.tag]);

  const filter: TransactionFilter = {
    from: month ?? undefined,
    to: month !== null ? endOfMonth(month) : undefined,
    type: type || undefined,
    accountId: accountId || undefined,
    categoryId: categoryId || undefined,
    tag: tag || undefined,
    query: query || undefined,
  };
  const items = useMemo(
    () => filterTransactions(transactions, filter, { categories, categoryById, accountById }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [transactions, categories, categoryById, accountById, month, type, accountId, categoryId, tag, query],
  );
  const sum = summarize(items);
  const tags = useMemo(() => allTags(transactions), [transactions]);

  const dayFmt = new Intl.DateTimeFormat(locale, { weekday: "long", day: "numeric", month: "long" });
  // Posición de cada movimiento en la lista: escalona la entrada de las primeras filas.
  const order = new Map(items.map((x, i) => [x.id, i]));
  const sections = useMemo(() => {
    const out: { title: string; net: number; data: typeof items }[] = [];
    let key = -1;
    for (const tx of items) {
      const d = startOfDay(tx.date);
      if (d !== key) {
        key = d;
        out.push({ title: dayFmt.format(d), net: 0, data: [] });
      }
      const sec = out[out.length - 1];
      sec.data.push(tx);
      if (tx.type !== "transfer") sec.net += tx.type === "income" ? tx.amount : -tx.amount;
    }
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items, locale]);

  const monthLabel = month === null ? t("filters.all") : new Intl.DateTimeFormat(locale, { month: "long", year: "numeric" }).format(month);

  // Filtros puestos, a la vista y con su "×": antes solo se veía "Más filtros (2)".
  const chips = [
    accountId && { key: "account", label: accountById.get(accountId)?.name ?? "—", clear: () => setAccountId("") },
    categoryId && { key: "category", label: categoryId === "none" ? t("common.noCategory") : (categoryById.get(categoryId)?.name ?? "—"), clear: () => setCategoryId("") },
    tag && { key: "tag", label: `#${tag}`, clear: () => setTag("") },
  ].filter(Boolean) as { key: string; label: string; clear: () => void }[];
  const net = sum.income - sum.expense;

  const header = (
    <Animated.View style={{ gap: 12, paddingBottom: 4, opacity: fade }}>
      <Card>
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginHorizontal: -6 }}>
          <Pressable accessibilityRole="button" accessibilityLabel={t("common.previousMonth")} hitSlop={6} onPress={() => step(-1)} style={({ pressed }) => ({ width: 44, height: 44, alignItems: "center", justifyContent: "center", opacity: pressed ? 0.5 : 1 })}>
            <Icon name="chevron-left" size={28} color={colors.primary} />
          </Pressable>
          <Pressable
            accessibilityRole="button"
            onPress={() => setMonth((m) => (m === null ? startOfMonth(Date.now()) : null))}
            accessibilityHint={t(month === null ? "movements.thisMonthHint" : "movements.allHint")}
            style={({ pressed }) => ({ minHeight: 44, justifyContent: "center", paddingHorizontal: 8, opacity: pressed ? 0.6 : 1 })}
          >
            <Text style={{ fontSize: 17, fontWeight: "600", color: colors.text }}>{cap(monthLabel)}</Text>
          </Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel={t("common.nextMonth")} hitSlop={6} onPress={() => step(1)} style={({ pressed }) => ({ width: 44, height: 44, alignItems: "center", justifyContent: "center", opacity: pressed ? 0.5 : 1 })}>
            <Icon name="chevron-right" size={28} color={colors.primary} />
          </Pressable>
        </View>
        <View style={{ flexDirection: "row", alignItems: "baseline", justifyContent: "space-between" }}>
          <Muted>{t("movements.balance")}</Muted>
          <Muted style={{ fontSize: 13 }}>{t("filters.count", { n: items.length })}</Muted>
        </View>
        <CountUp value={net} format={money} style={{ fontSize: 30, fontWeight: "700", letterSpacing: -0.5, color: signColor(net), fontVariant: ["tabular-nums"] }} />
        <View style={{ flexDirection: "row", gap: 12, marginTop: 4 }}>
          <Stat icon="south-west" label={t("dashboard.income")} value={money(sum.income)} color={colors.income} />
          <Stat icon="north-east" label={t("dashboard.expenses")} value={money(sum.expense)} color={colors.expense} />
        </View>
      </Card>

      <Chips
        items={[
          { value: "", label: t("common.all") },
          { value: "expense", label: t("type.expense") },
          { value: "income", label: t("type.income") },
          { value: "transfer", label: t("type.transfer") },
        ]}
        value={type}
        onChange={(v) => setType(v as TransactionType | "")}
      />

      <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 8 }}>
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ expanded: more }}
          onPress={() => setMore((x) => !x)}
          style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 6, minHeight: 44, paddingHorizontal: 14, borderRadius: 999, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.card, opacity: pressed ? 0.6 : 1 })}
        >
          <Icon name="tune" size={18} color={colors.primary} />
          <Text style={{ color: colors.primary, fontWeight: "600" }}>{t("filters.title")}</Text>
          {chips.length > 0 && (
            <View style={{ minWidth: 20, height: 20, borderRadius: 10, paddingHorizontal: 5, alignItems: "center", justifyContent: "center", backgroundColor: colors.primary }}>
              <Text style={{ color: colors.onPrimary, fontSize: 12, fontWeight: "700" }}>{chips.length}</Text>
            </View>
          )}
          <Icon name={more ? "expand-less" : "expand-more"} size={18} color={colors.primary} />
        </Pressable>
        {chips.map((c) => (
          <Pressable
            key={c.key}
            accessibilityRole="button"
            accessibilityLabel={t("movements.removeFilter", { name: c.label })}
            onPress={c.clear}
            style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 4, minHeight: 44, paddingLeft: 14, paddingRight: 10, borderRadius: 999, backgroundColor: colors.primarySoft, opacity: pressed ? 0.6 : 1 })}
          >
            <Text style={{ color: colors.primary, fontWeight: "500" }} numberOfLines={1}>
              {c.label}
            </Text>
            <Icon name="close" size={16} color={colors.primary} />
          </Pressable>
        ))}
      </View>

      {more && (
        <Card>
          <SelectField label={t("tx.account")} value={accountId} onChange={setAccountId} noneLabel={t("common.allF")} options={accounts.map((a) => accountOption(a))} />
          <SelectField
            label={t("tx.category")}
            value={categoryId}
            onChange={setCategoryId}
            noneLabel={t("common.allF")}
            searchable
            options={[
              { value: "none", label: t("common.noCategory") },
              ...flattenTree(categoryTree).map(({ category: c, depth }) => ({ value: c.id, label: c.name, depth, icon: c.icon, color: c.color })),
            ]}
          />
          {tags.length > 0 && (
            <SelectField label={t("tags.label")} value={tag} onChange={setTag} noneLabel={t("common.allF")} options={tags.map((g) => ({ value: g, label: `#${g}` }))} />
          )}
          {chips.length > 0 && <Button small kind="secondary" icon="filter-alt-off" label={t("filters.clear")} onPress={() => (setAccountId(""), setCategoryId(""), setTag(""))} />}
        </Card>
      )}
    </Animated.View>
  );

  return (
    <>
      <Stack.Screen
        options={{
          title: t("nav.transactions"),
          headerRight: () => <HeaderButton icon="add" label={t("tx.new")} onPress={() => router.push("/tx")} />,
          headerLeft: () =>
            items.length ? (
              <HeaderButton
                icon="ios-share"
                label={t("export.button")}
                onPress={() => shareTransactionsCsv(items, { accountById, categoryById, t }).catch((e) => console.warn("No se pudo exportar", e))}
              />
            ) : null,
          headerSearchBarOptions: { placeholder: t("common.search"), onChangeText: (e) => setQuery(e.nativeEvent.text), hideWhenScrolling: true },
        }}
      />
      <MotionKey.Provider value={motion.key}>
      <SlideFrom.Provider value={dir}>
      <SectionList
        refreshControl={<RefreshControl refreshing={motion.refreshing} onRefresh={motion.refresh} tintColor={colors.primary as string} />}
        style={{ backgroundColor: colors.bg }}
        contentInsetAdjustmentBehavior="automatic"
        keyboardDismissMode="on-drag"
        sections={sections}
        keyExtractor={(tx) => tx.id}
        stickySectionHeadersEnabled={false}
        contentContainerStyle={{ padding: 16, paddingBottom: 48 }}
        ListHeaderComponent={header}
        renderSectionHeader={({ section }) => (
          // Cada día con su total: se ve de un vistazo qué día se fue el dinero.
          <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "baseline", marginTop: 18, marginBottom: 8, marginHorizontal: 16 }}>
            <Text accessibilityRole="header" style={{ color: colors.muted, fontWeight: "600", fontSize: 14 }}>
              {cap(section.title)}
            </Text>
            {section.net !== 0 && (
              <Text style={{ color: section.net < 0 ? colors.muted : colors.income, fontWeight: "600", fontSize: 14, fontVariant: ["tabular-nums"] }}>
                {section.net > 0 ? "+" : "−"}
                {money(Math.abs(section.net))}
              </Text>
            )}
          </View>
        )}
        renderItem={({ item, index, section }) => (
          // Solo las primeras filas entran escalonadas; las que aparecen al desplazarse ya están puestas.
          <Appear index={order.get(item.id) ?? 0} still={(order.get(item.id) ?? 99) > 12}>
          <View
            style={{
              backgroundColor: colors.card,
              borderTopLeftRadius: index === 0 ? 14 : 0,
              borderTopRightRadius: index === 0 ? 14 : 0,
              borderBottomLeftRadius: index === section.data.length - 1 ? 14 : 0,
              borderBottomRightRadius: index === section.data.length - 1 ? 14 : 0,
              overflow: "hidden",
            }}
          >
            <Animated.View style={{ opacity: fade }}>
            <SwipeRow onEdit={() => router.push({ pathname: "/tx", params: { id: item.id } })} onDelete={() => remove(item)} editLabel={t("common.edit")} deleteLabel={t("common.delete")}>
              <TxRow tx={item} showDate={false} last={index === section.data.length - 1} />
            </SwipeRow>
            </Animated.View>
          </View>
          </Appear>
        )}
        ListEmptyComponent={loading ? <RowsSkeleton label={t("common.loading")} /> : <Empty icon="search-off" title={t("tx.noResults")} desc={t("tx.noResultsDesc")} />}
      />
      </SlideFrom.Provider>
      </MotionKey.Provider>
    </>
  );
}
