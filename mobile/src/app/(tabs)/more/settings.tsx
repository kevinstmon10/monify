import { router, Stack } from "expo-router";
import { Alert, Linking, Pressable, View } from "react-native";
import { CURRENCIES } from "@core/defaults";
import { LOCALES } from "@core/i18n";
import { updateSettings } from "@core/services/users";
import type { Locale } from "@core/types/finance";
import { useFinance } from "../../../finance";
import { db } from "../../../lib/firebase";
import { authenticate, canLock } from "../../../lock";
import { requestNotifyPermission } from "../../../notify";
import { setPref, useAccent, usePref, useReminderHour } from "../../../prefs";
import { ACCENTS, type Accent, lines } from "../../../theme";
import { Button, Card, Chips, Help, Icon, Label, Screen, SelectField, showSaveError, SwitchRow } from "../../../ui";

/** Ajustes sincronizados con la web (perfil de Firestore) + los de este iPhone. shortcut: sin modo oscuro en la app. */
export default function Settings() {
  const { uid, currency, locale, t, profile } = useFinance();
  const lock = usePref("lock");
  const notify = usePref("notify");
  const hidden = usePref("hidden");
  const reminder = useReminderHour();
  const accent = useAccent();

  async function pickAccent(a: Accent) {
    if (a === accent) return;
    await setPref("accent", a);
    // La raíz vuelve a montar las pantallas con el color nuevo (y te deja en Resumen): regresa a Ajustes.
    setTimeout(() => router.push("/more/settings"), 0);
  }
  const hourLabel = (h: number) => new Intl.DateTimeFormat(locale, { hour: "numeric", minute: "2-digit" }).format(new Date(2026, 0, 1, h));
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
          <Label>{t("settings.theme")}</Label>
          <Chips
            items={(["system", "light", "dark"] as const).map((v) => ({ value: v, label: t(`settings.theme.${v}`) }))}
            value={profile?.themeMode ?? "system"}
            onChange={(v) => void save({ themeMode: v })}
          />
        </Card>
        <Card>
          <Label>{t("settings.accent")}</Label>
          <View accessibilityRole="radiogroup" style={{ flexDirection: "row", flexWrap: "wrap", gap: 12 }}>
            {(Object.keys(ACCENTS) as Accent[]).map((a) => {
              const on = a === accent;
              return (
                <Pressable
                  key={a}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: on }}
                  accessibilityLabel={t(`settings.accent.${a}`)}
                  onPress={() => void pickAccent(a)}
                  style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: ACCENTS[a].line, alignItems: "center", justifyContent: "center", borderWidth: on ? 3 : 0, borderColor: lines.strong }}
                >
                  {on && <Icon name="check" color="#fff" size={22} />}
                </Pressable>
              );
            })}
          </View>
          <Help>{t("settings.accentHelp")}</Help>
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
          {notify ? (
            <>
              <SwitchRow label={t("device.reminder")} help={t("device.reminderHelp")} value={reminder != null} onChange={(v) => void setPref("reminder", v ? 21 : null)} />
              {reminder != null && (
                <SelectField
                  label={t("device.reminderHour")}
                  value={String(reminder)}
                  onChange={(v) => void setPref("reminder", Number(v))}
                  options={Array.from({ length: 24 }, (_, h) => ({ value: String(h), label: hourLabel(h) }))}
                />
              )}
            </>
          ) : null}
        </Card>
        <Card>
          <SwitchRow label={t("device.hidden")} help={t("device.hiddenHelp")} value={!!hidden} onChange={(v) => void setPref("hidden", v)} />
        </Card>
        <Label>{t("device.applePay")}</Label>
        <Card>
          <Help>{t("device.applePayHelp")}</Help>
          <Button kind="secondary" small icon="open-in-new" label={t("device.openShortcuts")} onPress={() => void Linking.openURL("shortcuts://")} />
        </Card>
      </Screen>
    </>
  );
}
