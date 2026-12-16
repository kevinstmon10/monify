import { router, Stack, useLocalSearchParams } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import { ActivityIndicator, Pressable, SectionList, Text, View } from "react-native";
import type { TransactionType } from "@core/types/finance";
import { flattenTree } from "@core/utils/categories";
import { addMonths, endOfMonth, startOfDay, startOfMonth } from "@core/utils/dates";
import { allTags, filterTransactions, type TransactionFilter } from "@core/utils/filters";
import { summarize } from "@core/utils/money";
import { shareTransactionsCsv } from "../../../export";
import { useFinance } from "../../../finance";
import { TxRow } from "../../../rows";
import { colors } from "../../../theme";
import { cap, Chips, Empty, HeaderButton, Icon, SelectField } from "../../../ui";

export default function Movements() {
  const { transactions, categories, categoryTree, categoryById, accounts, accountById, money, t, locale, loading } = useFinance();
  const params = useLocalSearchParams<{ accountId?: string; tag?: string }>();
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
  const sections = useMemo(() => {
    const out: { title: string; data: typeof items }[] = [];
    let key = -1;
    for (const tx of items) {
      const d = startOfDay(tx.date);
      if (d !== key) {
        key = d;
        out.push({ title: dayFmt.format(d), data: [] });
      }
      out[out.length - 1].data.push(tx);
    }
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items, locale]);

  const monthLabel = month === null ? t("filters.all") : new Intl.DateTimeFormat(locale, { month: "long", year: "numeric" }).format(month);
  const activeFilters = [accountId, categoryId, tag].filter(Boolean).length;

  const header = (
    <View style={{ gap: 12, paddingBottom: 8 }}>
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
        <Pressable accessibilityRole="button" accessibilityLabel={t("common.previousMonth")} hitSlop={10} onPress={() => setMonth((m) => addMonths(m ?? startOfMonth(Date.now()), -1))} style={{ padding: 6 }}>
          <Icon name="chevron-left" size={28} color={colors.primary} />
        </Pressable>
        <Pressable
          accessibilityRole="button"
          onPress={() => setMonth((m) => (m === null ? startOfMonth(Date.now()) : null))}
          accessibilityHint={t("filters.all")}
          style={({ pressed }) => ({ minHeight: 44, justifyContent: "center", paddingHorizontal: 8, opacity: pressed ? 0.6 : 1 })}
        >
          <Text style={{ fontSize: 17, fontWeight: "600", color: colors.text }}>{cap(monthLabel)}</Text>
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel={t("common.nextMonth")} hitSlop={10} onPress={() => setMonth((m) => addMonths(m ?? startOfMonth(Date.now()), 1))} style={{ padding: 6 }}>
          <Icon name="chevron-right" size={28} color={colors.primary} />
        </Pressable>
      </View>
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
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: more }}
        onPress={() => setMore((x) => !x)}
        style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 4, minHeight: 44, alignSelf: "flex-start", opacity: pressed ? 0.6 : 1 })}
      >
        <Icon name="tune" size={18} color={colors.primary} />
        <Text style={{ color: colors.primary, fontWeight: "600" }}>
          {t("filters.more")}
          {activeFilters ? ` (${activeFilters})` : ""}
        </Text>
      </Pressable>
      {more && (
        <View style={{ gap: 10 }}>
          <SelectField label={t("tx.account")} value={accountId} onChange={setAccountId} noneLabel={t("common.allF")} options={accounts.map((a) => ({ value: a.id, label: a.name }))} />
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
          {activeFilters > 0 && (
            <Pressable onPress={() => (setAccountId(""), setCategoryId(""), setTag(""))}>
              <Text style={{ color: colors.expense }}>{t("filters.clear")}</Text>
            </Pressable>
          )}
        </View>
      )}
      <View style={{ flexDirection: "row", justifyContent: "space-between", backgroundColor: colors.card, borderRadius: 14, padding: 12 }}>
        <Text style={{ color: colors.muted }}>{t("filters.count", { n: items.length })}</Text>
        <Text style={{ color: colors.income, fontWeight: "600" }}>+{money(sum.income)}</Text>
        <Text style={{ color: colors.expense, fontWeight: "600" }}>-{money(sum.expense)}</Text>
      </View>
    </View>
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
      <SectionList
        style={{ backgroundColor: colors.bg }}
        contentInsetAdjustmentBehavior="automatic"
        keyboardDismissMode="on-drag"
        sections={sections}
        keyExtractor={(tx) => tx.id}
        stickySectionHeadersEnabled={false}
        contentContainerStyle={{ padding: 16, paddingBottom: 48 }}
        ListHeaderComponent={header}
        renderSectionHeader={({ section }) => (
          <Text style={{ color: colors.muted, fontWeight: "600", marginTop: 14, marginBottom: 6 }}>{cap(section.title)}</Text>
        )}
        renderItem={({ item, index, section }) => (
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
            <TxRow tx={item} showDate={false} last={index === section.data.length - 1} />
          </View>
        )}
        ListEmptyComponent={loading ? <ActivityIndicator /> : <Empty icon="search-off" title={t("tx.noResults")} desc={t("tx.noResultsDesc")} />}
      />
    </>
  );
}
