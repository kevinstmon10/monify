import { router, Stack, useLocalSearchParams } from "expo-router";
import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import { useDeferredValue, useMemo, useState } from "react";
import { KeyboardAvoidingView, Pressable, View } from "react-native";
import { CATEGORY_COLORS, CATEGORY_ICONS } from "@core/defaults";
import { MATERIAL_SYMBOL_NAMES } from "@core/iconNames";
import { categoriesRepo } from "@core/services/finance";
import type { CategoryKind } from "@core/types/finance";
import { bucketOf, type Bucket } from "@core/utils/budgetRule";
import { useFinance } from "../finance";
import { db } from "../lib/firebase";
import { colors, lines } from "../theme";
import { Button, CatIcon, Chips, confirm, Field, Help, Icon, Label, Screen, SelectField, showSaveError } from "../ui";

/** Máximo de resultados dibujados a la vez al buscar. */
const MAX_RESULTS = 120;
let searchable: string[] | undefined;
/** Iconos que existen en la web (Material Symbols) y en el iPhone (MaterialIcons): ~1.900. */
const allIcons = () => (searchable ??= MATERIAL_SYMBOL_NAMES.filter((n) => n.replace(/_/g, "-") in MaterialIcons.glyphMap));

/** Nueva / editar categoría o subcategoría (icono y color como en la web). */
export default function CategoryForm() {
  const params = useLocalSearchParams<{ id?: string; kind?: CategoryKind; parentId?: string }>();
  const { uid, categories, categoryById, categoryTree, t } = useFinance();
  const editing = params.id ? categoryById.get(params.id) : undefined;
  const parentFromParams = params.parentId ? categoryById.get(params.parentId) : undefined;
  const [name, setName] = useState(editing?.name ?? "");
  const [kind, setKind] = useState<CategoryKind>(editing?.kind ?? params.kind ?? "expense");
  const [icon, setIcon] = useState(editing?.icon ?? "category");
  const [color, setColor] = useState(editing?.color ?? parentFromParams?.color ?? CATEGORY_COLORS[0]);
  const [parentId, setParentId] = useState(editing?.parentId && categoryById.has(editing.parentId) ? editing.parentId : (params.parentId ?? ""));
  // Sin tocar se hereda (principal o predeterminado) y no se guarda nada.
  const [bucket, setBucket] = useState<Bucket | undefined>(editing?.bucket);
  const shownBucket = bucket ?? bucketOf(editing?.id ?? (parentId || undefined), categoryById);
  const [nameErr, setNameErr] = useState(false);
  const [saving, setSaving] = useState(false);
  const childrenOf = (id: string) => categories.filter((c) => c.parentId === id);
  const hasChildren = editing ? childrenOf(editing.id).length > 0 : false;
  const parentOptions = categoryTree.map((n) => n.category).filter((c) => c.kind === kind && c.id !== editing?.id);
  const [query, setQuery] = useState("");
  const q = useDeferredValue(query).trim().toLowerCase().replace(/[\s-]+/g, "_");
  // Sin búsqueda, los sugeridos; al escribir, primero los que empiezan por el texto y luego los que lo contienen.
  const { icons, total } = useMemo(() => {
    if (!q) {
      const list = CATEGORY_ICONS.includes(icon) ? CATEGORY_ICONS : [icon, ...CATEGORY_ICONS];
      return { icons: list, total: list.length };
    }
    const all = allIcons();
    const matches = [...all.filter((n) => n.startsWith(q)), ...all.filter((n) => !n.startsWith(q) && n.includes(q))];
    return { icons: matches.slice(0, MAX_RESULTS), total: matches.length };
  }, [q, icon]);

  async function save() {
    const n = name.trim();
    setNameErr(!n);
    if (!n) return;
    setSaving(true);
    try {
      const data = { name: n, kind, icon, color, ...(kind === "expense" && bucket ? { bucket } : {}) };
      if (editing) await categoriesRepo.update(db, uid, editing.id, { ...data, parentId: parentId || null });
      else await categoriesRepo.create(db, uid, { ...data, parentId: parentId || undefined });
      router.back();
    } catch (e) {
      showSaveError(e, t);
    } finally {
      setSaving(false);
    }
  }

  function remove() {
    if (!editing) return;
    const kids = childrenOf(editing.id);
    confirm(
      t("common.delete"),
      `${t("common.confirmDelete", { name: editing.name })}\n\n${t("categories.deleteHint")}${kids.length ? `\n${t("categories.deleteSubsHint", { count: kids.length })}` : ""}`,
      t("common.delete"),
      async () => {
        try {
          await Promise.all(kids.map((c) => categoriesRepo.remove(db, uid, c.id)));
          await categoriesRepo.remove(db, uid, editing.id);
          router.back();
        } catch (e) {
          showSaveError(e, t);
        }
      },
      t("common.cancel"),
    );
  }

  return (
    <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
      <Stack.Screen options={{ title: editing ? t("categories.edit") : parentId ? t("categories.newSub") : t("categories.new") }} />
      <Screen>
        <View style={{ alignItems: "center", paddingVertical: 8 }}>
          <CatIcon icon={icon} color={color} size={64} />
        </View>
        <Field label={t("categories.name")} value={name} onChangeText={setName} autoFocus={!editing} error={nameErr ? t("common.required") : undefined} />
        {!editing && (
          <Chips
            items={[
              { value: "expense", label: t("type.expense") },
              { value: "income", label: t("type.income") },
            ]}
            value={kind}
            onChange={(v) => {
              setKind(v as CategoryKind);
              setParentId("");
            }}
          />
        )}
        {kind === "expense" && (
          <>
            <Label>{t("rule503020.bucket")}</Label>
            <Chips
              items={[
                { value: "needs", label: t("rule503020.needs") },
                { value: "wants", label: t("rule503020.wants") },
              ]}
              value={shownBucket}
              onChange={(v) => setBucket(v as Bucket)}
            />
            <Help>{t("rule503020.bucketHelp")}</Help>
          </>
        )}
        {hasChildren ? (
          <Help>{t("categories.hasSubs")}</Help>
        ) : (
          <SelectField
            label={t("categories.parent")}
            value={parentId}
            noneLabel={t("categories.noParent")}
            onChange={(v) => {
              setParentId(v);
              const p = categoryById.get(v);
              if (!editing && p) setColor(p.color);
            }}
            options={parentOptions.map((c) => ({ value: c.id, label: c.name, icon: c.icon, color: c.color }))}
          />
        )}
        <Label>{t("categories.color")}</Label>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
          {CATEGORY_COLORS.map((c) => (
            <Pressable
              key={c}
              accessibilityRole="radio"
              accessibilityState={{ selected: c === color }}
              accessibilityLabel={c}
              onPress={() => setColor(c)}
              style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: c, alignItems: "center", justifyContent: "center", borderWidth: c === color ? 3 : 0, borderColor: lines.strong }}
            >
              {c === color && <Icon name="check" color="#fff" size={20} />}
            </Pressable>
          ))}
        </View>
        <Label>{t("categories.icon")}</Label>
        <Field
          label={t("icons.searchLabel")}
          value={query}
          onChangeText={setQuery}
          placeholder={t("icons.search", { count: allIcons().length.toLocaleString() })}
          autoCapitalize="none"
          autoCorrect={false}
          clearButtonMode="while-editing"
          returnKeyType="search"
          help={!q ? t("icons.suggested") : total === 0 ? t("icons.none") : total > MAX_RESULTS ? t("icons.showingOf", { shown: MAX_RESULTS, total }) : t("icons.results", { count: total })}
        />
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
          {icons.map((ic) => (
            <Pressable
              key={ic}
              accessibilityRole="radio"
              accessibilityState={{ selected: ic === icon }}
              accessibilityLabel={ic}
              onPress={() => setIcon(ic)}
              style={{ borderRadius: 24, borderWidth: 2, borderColor: ic === icon ? color : "transparent", padding: 2 }}
            >
              <CatIcon icon={ic} color={ic === icon ? color : colors.muted} size={40} />
            </Pressable>
          ))}
        </View>
        <Button label={saving ? t("common.saving") : t("common.save")} onPress={save} disabled={saving} />
        {editing && <Button kind="danger" icon="delete-outline" label={t("common.delete")} onPress={remove} />}
      </Screen>
    </KeyboardAvoidingView>
  );
}
