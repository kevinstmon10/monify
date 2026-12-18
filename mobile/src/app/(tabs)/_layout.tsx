import * as QuickActions from "expo-quick-actions";
import { useQuickActionRouting } from "expo-quick-actions/router";
import { NativeTabs } from "expo-router/native-tabs";
import { bumpTabFocus } from "../../motion";
import { useEffect } from "react";
import { useFinance } from "../../finance";
import { useNotifications } from "../../notify";
import { useThemeMode } from "../../theme-mode";
import { useShortcutRouting, useShortcutSummary, useWatchInbox, useSpotlight } from "../../shortcuts";
import { colors } from "../../theme";

/** Barra de pestañas nativa de iOS (Liquid Glass). Cada pestaña tiene su propia pila. */
export default function TabsLayout() {
  const { t } = useFinance();
  useNotifications();
  useThemeMode();
  useShortcutSummary();
  useShortcutRouting();
  useWatchInbox();
  useSpotlight();
  // Mantener pulsado el ícono de Monify: anotar un gasto o ingreso directo.
  useQuickActionRouting();
  useEffect(() => {
    void QuickActions.setItems([
      { id: "expense", title: t("quick.expense"), icon: "symbol:minus.circle", params: { href: "/tx?type=expense" } },
      { id: "income", title: t("quick.income"), icon: "symbol:plus.circle", params: { href: "/tx?type=income" } },
    ]);
  }, [t]);
  return (
    <NativeTabs tintColor={colors.primary} screenListeners={{ focus: bumpTabFocus }}>
      <NativeTabs.Trigger name="(home)">
        <NativeTabs.Trigger.Label>{t("nav.dashboard")}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: "house", selected: "house.fill" }} md="home" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="movements">
        <NativeTabs.Trigger.Label>{t("nav.transactions")}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="list.bullet" md="list" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="accounts">
        <NativeTabs.Trigger.Label>{t("nav.accounts")}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: "creditcard", selected: "creditcard.fill" }} md="account_balance_wallet" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="savings">
        <NativeTabs.Trigger.Label>{t("nav.savings")}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: "banknote", selected: "banknote.fill" }} md="savings" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="more">
        <NativeTabs.Trigger.Label>Más</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="ellipsis.circle" md="more_horiz" />
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}
