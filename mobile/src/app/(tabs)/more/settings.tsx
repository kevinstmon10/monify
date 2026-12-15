import { Stack } from "expo-router";
import { Alert } from "react-native";
import { CURRENCIES } from "@core/defaults";
import { LOCALES } from "@core/i18n";
import { updateSettings } from "@core/services/users";
import type { Locale } from "@core/types/finance";
import { useFinance } from "../../../finance";
import { db } from "../../../lib/firebase";
import { Card, Chips, Help, Label, Screen, SelectField, showSaveError } from "../../../ui";

/** Ajustes sincronizados con la web (perfil de Firestore). shortcut: sin modo oscuro en la app. */
export default function Settings() {
  const { uid, currency, locale, t } = useFinance();
  const save = (patch: Parameters<typeof updateSettings>[2]) =>
    updateSettings(db, uid, patch)
      .then(() => Alert.alert(t("settings.saved")))
      .catch((e) => showSaveError(e, t));
  return (
    <>
      <Stack.Screen options={{ title: t("settings.title") }} />
      <Screen>
        <Card>
          <SelectField
            label={t("settings.currency")}
            value={currency}
            onChange={(v) => void save({ defaultCurrency: v })}
            options={CURRENCIES.map((c) => ({ value: c, label: c }))}
          />
          <Help>{t("settings.currencyHelp")}</Help>
        </Card>
        <Card>
          <Label>{t("settings.language")}</Label>
          <Chips items={LOCALES.map((l) => ({ value: l.value, label: l.label }))} value={locale} onChange={(v) => void save({ locale: v as Locale })} />
        </Card>
      </Screen>
    </>
  );
}
