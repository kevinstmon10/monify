import { router, Stack } from "expo-router";
import { useMemo, useState } from "react";
import { KeyboardAvoidingView } from "react-native";
import { Text } from "../../../hiddenText";
import { updateProfileList } from "@core/services/users";
import { flattenTree } from "@core/utils/categories";
import { AccountLine } from "../../../rows";
import { useFinance } from "../../../finance";
import { db } from "../../../lib/firebase";
import { colors } from "../../../theme";
import { actionSheet, Button, Card, CatIcon, Field, Help, ListCard, Muted, Row, Screen, SelectField, showSaveError, Title } from "../../../ui";

/** Reglas de categoría ("si dice Oxxo, usa Tienda") y plantillas de movimientos frecuentes. */
export default function Rules() {
  const { uid, profile, categoryTree, categoryById, accountById, money, t } = useFinance();
  const rules = profile?.rules ?? [];
  const templates = profile?.templates ?? [];
  const [match, setMatch] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [error, setError] = useState("");
  const options = useMemo(
    () => flattenTree(categoryTree).map(({ category: c, depth }) => ({ value: c.id, label: `${c.name} · ${t(`type.${c.kind}`)}`, depth, icon: c.icon, color: c.color })),
    [categoryTree, t],
  );

  async function save(field: "rules" | "templates", list: typeof rules | typeof templates) {
    try {
      await updateProfileList(db, uid, field, list as never);
    } catch (e) {
      showSaveError(e, t);
    }
  }

  function addRule() {
    setError("");
    const m = match.trim();
    if (m.length < 2 || !categoryId) return setError(t("rules.needBoth"));
    void save("rules", [...rules.filter((r) => r.match.toLowerCase() !== m.toLowerCase()), { id: `rule_${Date.now().toString(36)}`, match: m.slice(0, 40), categoryId }]);
    setMatch("");
    setCategoryId("");
  }

  return (
    <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
      <Stack.Screen options={{ title: t("rules.title") }} />
      <Screen>
        <Muted>{t("rules.desc")}</Muted>
        <Card>
          <Field label={t("rules.match")} value={match} onChangeText={setMatch} placeholder={t("rules.matchPlaceholder")} autoCapitalize="none" />
          <SelectField label={t("tx.category")} value={categoryId} onChange={setCategoryId} options={options} noneLabel={t("rules.pick")} />
          {error ? <Text style={{ color: colors.expense }}>{error}</Text> : null}
          <Button icon="add" label={t("rules.add")} onPress={addRule} />
        </Card>
        {rules.length > 0 && (
          <ListCard>
            {rules.map((r, i) => {
              const c = categoryById.get(r.categoryId);
              return (
                <Row
                  key={r.id}
                  last={i === rules.length - 1}
                  left={<CatIcon icon={c?.icon} color={c?.color} size={34} />}
                  title={`“${r.match}” → ${c?.name ?? "—"}`}
                  onPress={() => actionSheet(r.match, [{ label: t("common.delete"), destructive: true, onPress: () => void save("rules", rules.filter((x) => x.id !== r.id)) }], t("common.cancel"))}
                />
              );
            })}
          </ListCard>
        )}

        <Title>{t("tpl.title")}</Title>
        {templates.length === 0 ? (
          <Help>{t("tpl.empty")}</Help>
        ) : (
          <ListCard>
            {templates.map((x, i) => {
              const c = x.categoryId ? categoryById.get(x.categoryId) : undefined;
              return (
                <Row
                  key={x.id}
                  last={i === templates.length - 1}
                  left={<CatIcon icon={c?.icon ?? "bookmark"} color={c?.color} size={34} />}
                  title={x.name}
                  subtitle={<AccountLine account={accountById.get(x.accountId)}>{[money(x.amount), accountById.get(x.accountId)?.name].filter(Boolean).join(" · ")}</AccountLine>}
                  onPress={() =>
                    actionSheet(
                      x.name,
                      [
                        { label: t("tpl.use"), onPress: () => router.push({ pathname: "/tx", params: { tpl: x.id } }) },
                        { label: t("common.delete"), destructive: true, onPress: () => void save("templates", templates.filter((y) => y.id !== x.id)) },
                      ],
                      t("common.cancel"),
                    )
                  }
                />
              );
            })}
          </ListCard>
        )}
      </Screen>
    </KeyboardAvoidingView>
  );
}
