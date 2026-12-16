import { router, Stack, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { KeyboardAvoidingView } from "react-native";
import { CURRENCIES } from "@core/defaults";
import { updateProfileList } from "@core/services/users";
import type { CurrencyCode, Trip } from "@core/types/finance";
import { normalizeTag } from "@core/utils/filters";
import { amountInput, toMinorUnits } from "@core/utils/money";
import { useFinance } from "../finance";
import { db } from "../lib/firebase";
import { AmountField, Button, confirm, DateField, ErrorText, Field, Help, Screen, SelectField, showSaveError } from "../ui";

const noon = (ms: number) => new Date(ms).setHours(12, 0, 0, 0);

/** Nuevo / editar viaje. Se guarda en el perfil (se ve en la web y en otros teléfonos). */
export default function TripForm() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { uid, profile, currency, numLocale, t } = useFinance();
  const trips = profile?.trips ?? [];
  const editing = id ? trips.find((x) => x.id === id) : undefined;
  const [name, setName] = useState(editing?.name ?? "");
  const [start, setStart] = useState(() => editing?.start ?? noon(Date.now()));
  const [end, setEnd] = useState(() => editing?.end ?? noon(Date.now() + 6 * 86_400_000));
  const [budget, setBudget] = useState(editing?.budget ? amountInput(editing.budget, numLocale) : "");
  const [cur, setCur] = useState<string>(editing?.currency ?? "");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  async function save() {
    setError("");
    if (!name.trim()) return setError(t("trips.needName"));
    if (end < start) return setError(t("trips.badDates"));
    let budgetMinor: number | undefined;
    try {
      budgetMinor = budget.trim() ? toMinorUnits(budget, numLocale) : undefined;
    } catch {
      return setError(t("trips.badBudget"));
    }
    // La etiqueta no cambia al renombrar: así no se pierden los movimientos ya etiquetados.
    const stem = normalizeTag(name).slice(0, 27) || "viaje";
    let tag = editing?.tag ?? stem;
    if (!editing) for (let n = 2; trips.some((x) => x.tag === tag); n++) tag = `${stem}-${n}`;
    const trip: Trip = {
      id: editing?.id ?? `trip_${Date.now().toString(36)}`,
      name: name.trim().slice(0, 60),
      tag,
      start: new Date(start).setHours(0, 0, 0, 0),
      end: new Date(end).setHours(23, 59, 59, 999),
      ...(budgetMinor ? { budget: budgetMinor } : {}),
      ...(cur ? { currency: cur as CurrencyCode } : {}),
    };
    setSaving(true);
    try {
      await updateProfileList(db, uid, "trips", editing ? trips.map((x) => (x.id === trip.id ? trip : x)) : [...trips, trip]);
      router.back();
    } catch (e) {
      showSaveError(e, t);
    } finally {
      setSaving(false);
    }
  }

  function remove() {
    if (!editing) return;
    confirm(t("common.delete"), t("trips.confirmDelete", { name: editing.name }), t("common.delete"), async () => {
      try {
        await updateProfileList(db, uid, "trips", trips.filter((x) => x.id !== editing.id));
        router.back();
      } catch (e) {
        showSaveError(e, t);
      }
    }, t("common.cancel"));
  }

  return (
    <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
      <Stack.Screen options={{ title: editing ? t("trips.edit") : t("trips.new") }} />
      <Screen>
        <Field label={t("trips.name")} value={name} onChangeText={setName} placeholder={t("trips.namePlaceholder")} autoFocus={!editing} />
        <DateField label={t("trips.start")} value={start} onChange={setStart} />
        <DateField label={t("trips.end")} value={end} onChange={setEnd} minimumDate={start} />
        <AmountField label={t("trips.budget")} value={budget} onChangeText={setBudget} placeholder={t("common.optional")} help={t("trips.budgetHelp", { cur: currency })} />
        <SelectField label={t("trips.currency")} value={cur} onChange={setCur} options={CURRENCIES.filter((c) => c !== currency).map((c) => ({ value: c, label: c }))} noneLabel={currency} />
        <Help>{t("trips.currencyHelp")}</Help>
        {error ? <ErrorText>{error}</ErrorText> : null}
        <Button label={saving ? t("common.saving") : t("common.save")} onPress={save} disabled={saving} />
        {editing && <Button kind="danger" icon="delete-outline" label={t("common.delete")} onPress={remove} />}
      </Screen>
    </KeyboardAvoidingView>
  );
}
