import { Stack } from "expo-router";
import { Alert, Linking } from "react-native";
import { CURRENCIES } from "@core/defaults";
import { LOCALES } from "@core/i18n";
import { updateSettings } from "@core/services/users";
import type { Locale } from "@core/types/finance";
import { useFinance } from "../../../finance";
import { db } from "../../../lib/firebase";
import { authenticate, canLock } from "../../../lock";
import { requestNotifyPermission } from "../../../notify";
import { setPref, usePref } from "../../../prefs";
import { Card, Chips, Help, Label, Screen, SelectField, showSaveError, SwitchRow } from "../../../ui";

/** Ajustes sincronizados con la web (perfil de Firestore) + los de este iPhone. shortcut: sin modo oscuro en la app. */
export default function Settings() {
  const { uid, currency, locale, t } = useFinance();
  const lock = usePref("lock");
  const notify = usePref("notify");
  const save = (patch: Parameters<typeof updateSettings>[2]) =>
    updateSettings(db, uid, patch)
      .then(() => Alert.alert(t("settings.saved")))
      .catch((e) => showSaveError(e, t));

  async function toggleLock(on: boolean) {
    if (!on) return setPref("lock", false);
    if (!(await canLock())) return Alert.alert(t("device.lockUnavailable"));
    if (await authenticate(t("device.lock"))) await setPref("lock", true);
  }

  async function toggleNotify(on: boolean) {
    if (!on) return setPref("notify", false);
    if (await requestNotifyPermission()) return setPref("notify", true);
    Alert.alert(t("device.notifyDenied"), undefined, [
      { text: t("common.cancel"), style: "cancel" },
      { text: t("nav.settings"), onPress: () => void Linking.openSettings() },
    ]);
  }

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
        <Label>{t("device.title")}</Label>
        <Card>
          <SwitchRow label={t("device.lock")} help={t("device.lockHelp")} value={!!lock} onChange={(v) => void toggleLock(v)} />
        </Card>
        <Card>
          <SwitchRow label={t("device.notify")} help={t("device.notifyHelp")} value={!!notify} onChange={(v) => void toggleNotify(v)} />
        </Card>
      </Screen>
    </>
  );
}
