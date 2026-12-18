import { router, Stack } from "expo-router";
import { useState } from "react";
import { Text } from "../../../hiddenText";
import type { CategoryKind } from "@core/types/finance";
import { useFinance } from "../../../finance";
import { colors } from "../../../theme";
import { Card, CatIcon, Chips, Empty, ListCard, Row, Screen, HeaderButton } from "../../../ui";

export default function Categories() {
  const { categoryTree, t } = useFinance();
  const [kind, setKind] = useState<CategoryKind>("expense");
  const tree = categoryTree.filter((n) => n.category.kind === kind);
  const open = (params: Record<string, string>) => router.push({ pathname: "/category-form", params });
  return (
    <>
      <Stack.Screen options={{ title: t("nav.categories"), headerRight: () => <HeaderButton icon="add" label={t("categories.new")} onPress={() => open({ kind })} /> }} />
      <Screen>
        <Chips
          items={[
            { value: "expense", label: t("categories.expense") },
            { value: "income", label: t("categories.income") },
          ]}
          value={kind}
          onChange={(v) => setKind(v as CategoryKind)}
        />
        {tree.length === 0 ? (
          <Card>
            <Empty icon="category" title={t("categories.emptyTitle")} />
          </Card>
        ) : (
          tree.map(({ category: c, children }) => (
            <ListCard key={c.id}>
              <Row
                onPress={() => open({ id: c.id })}
                left={<CatIcon icon={c.icon} color={c.color} />}
                title={<Text style={{ fontSize: 16, fontWeight: "600", color: colors.text }}>{c.name}</Text>}
                subtitle={children.length ? t("categories.subCount", { count: children.length }) : undefined}
                last={false}
              />
              {children.map((ch) => (
                <Row key={ch.id} onPress={() => open({ id: ch.id })} left={<CatIcon icon={ch.icon} color={ch.color} size={32} />} title={`   ${ch.name}`} />
              ))}
              <Row
                last
                onPress={() => open({ kind, parentId: c.id })}
                left={<CatIcon icon="add" color={colors.primary} size={32} />}
                title={<Text style={{ color: colors.primary, fontSize: 15 }}>{t("categories.addSub")}</Text>}
                right={<></>}
              />
            </ListCard>
          ))
        )}
      </Screen>
    </>
  );
}
