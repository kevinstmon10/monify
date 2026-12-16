import { Stack } from "expo-router";
import { useMemo, useState } from "react";
import { Text } from "react-native";
import { netWorthHistory, pendingInstallments } from "@core/utils/networth";
import { LineChart } from "../../../charts";
import { useFinance } from "../../../finance";
import { colors } from "../../../theme";
import { Big, Card, Chips, KV, Muted, Screen, Title } from "../../../ui";

/** Patrimonio: lo que tienes menos lo que debes, mes a mes. */
export default function NetWorth() {
  const { accounts, transactions, recurring, money, t, locale } = useFinance();
  const [months, setMonths] = useState("12");
  const [now] = useState(() => Date.now());
  const history = useMemo(() => netWorthHistory(accounts, transactions, Number(months), now), [accounts, transactions, months, now]);
  const msi = useMemo(() => pendingInstallments(recurring), [recurring]);
  const last = history[history.length - 1];
  const prev = history[history.length - 2];
  const net = last.net - msi;
  const change = prev ? last.net - prev.net : 0;
  const fmt = new Intl.DateTimeFormat(locale, { month: "short" });

  return (
    <>
      <Stack.Screen options={{ title: t("nw.title") }} />
      <Screen>
        <Card>
          <Muted>{t("nw.net")}</Muted>
          <Big color={net < 0 ? colors.expense : colors.text}>{money(net)}</Big>
          {prev && (
            <Text style={{ color: change < 0 ? colors.expense : colors.income, fontSize: 14 }}>
              {t(change < 0 ? "nw.down" : "nw.up", { amount: money(Math.abs(change)) })}
            </Text>
          )}
        </Card>
        <Card>
          <Chips
            items={[
              { value: "6", label: t("nw.m6") },
              { value: "12", label: t("nw.m12") },
              { value: "24", label: t("nw.m24") },
            ]}
            value={months}
            onChange={setMonths}
          />
          <LineChart
            labels={history.map((p) => fmt.format(p.month).replace(".", ""))}
            series={[
              { name: t("nw.net"), color: colors.primary, values: history.map((p) => p.net) },
              { name: t("nw.assets"), color: colors.income, values: history.map((p) => p.assets), dashed: true },
              { name: t("nw.debts"), color: colors.expense, values: history.map((p) => -p.debts), dashed: true },
            ]}
            locale={locale}
          />
        </Card>
        <Card>
          <Title>{t("nw.today")}</Title>
          <KV k={t("nw.assets")} v={money(last.assets)} color={colors.income} />
          <KV k={t("nw.debts")} v={`−${money(last.debts)}`} color={colors.expense} />
          {msi > 0 && <KV k={t("nw.msi")} v={`−${money(msi)}`} color={colors.expense} />}
          <KV k={t("nw.net")} v={money(net)} />
          <Muted style={{ fontSize: 13 }}>{t("nw.note")}</Muted>
        </Card>
      </Screen>
    </>
  );
}
