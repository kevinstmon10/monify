import { router, Stack } from "expo-router";
import { useMemo, useState } from "react";
import { View } from "react-native";
import { Text } from "../../../hiddenText";
import { paymentCalendar, type PaymentEvent } from "@core/utils/calendar";
import { addMonths, startOfDay } from "@core/utils/dates";
import { accountBalances } from "@core/utils/money";
import { useFinance } from "../../../finance";
import { colors } from "../../../theme";
import { CatIcon, Chips, Empty, Card, ListCard, Muted, Row, Screen } from "../../../ui";

const DAY = 86_400_000;
const ICON: Record<PaymentEvent["kind"], string> = { recurring: "event_repeat", installment: "credit_score", card: "credit_card", saving: "savings" };
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** Lo que viene: recurrentes, mensualidades a meses, pagos de tarjeta y ahorros, agrupado por semana. */
export default function Calendar() {
  const { accounts, transactions, recurring, savings, money, t, locale } = useFinance();
  const [months, setMonths] = useState("1");
  const [now] = useState(() => Date.now());
  const events = useMemo(() => {
    const past = transactions.filter((x) => x.date <= now);
    return paymentCalendar(recurring, accounts, accountBalances(accounts, past), savings, startOfDay(now), addMonths(now, Number(months)), now, past);
  }, [accounts, transactions, recurring, savings, months, now]);
  const dayFmt = new Intl.DateTimeFormat(locale, { weekday: "short", day: "numeric", month: "short" });
  const weekFmt = new Intl.DateTimeFormat(locale, { day: "numeric", month: "short" });

  // Semanas de lunes a domingo.
  const weeks = useMemo(() => {
    const out: { start: number; items: PaymentEvent[] }[] = [];
    for (const e of events) {
      const d = startOfDay(e.date);
      const start = d - ((new Date(d).getDay() + 6) % 7) * DAY;
      if (out[out.length - 1]?.start !== start) out.push({ start, items: [] });
      out[out.length - 1].items.push(e);
    }
    return out;
  }, [events]);
  const totalOut = events.filter((e) => e.type !== "income").reduce((s, e) => s + e.amount, 0);
  const totalIn = events.filter((e) => e.type === "income").reduce((s, e) => s + e.amount, 0);

  const open = (e: PaymentEvent) => {
    if (e.kind === "card") router.push({ pathname: "/account-form", params: { id: e.refId } });
    else if (e.kind === "saving") router.push({ pathname: "/savings-form", params: { id: e.refId } });
    else router.push({ pathname: "/recurring-form", params: { id: e.refId } });
  };

  return (
    <>
      <Stack.Screen options={{ title: t("cal.title") }} />
      <Screen>
        <Chips
          items={[
            { value: "1", label: t("cal.month1") },
            { value: "3", label: t("cal.month3") },
            { value: "6", label: t("cal.month6") },
          ]}
          value={months}
          onChange={setMonths}
        />
        <Card>
          <Muted style={{ fontSize: 13 }}>{t("cal.totalOut")}</Muted>
          <Text style={{ fontSize: 28, fontWeight: "700", color: colors.expense }}>{money(totalOut)}</Text>
          {totalIn > 0 && <Muted style={{ fontSize: 13 }}>{t("cal.totalIn", { amount: money(totalIn) })}</Muted>}
        </Card>
        {weeks.length === 0 ? (
          <Card>
            <Empty icon="event-available" title={t("cal.empty")} desc={t("cal.emptyDesc")} />
          </Card>
        ) : (
          weeks.map((w) => {
            const out = w.items.filter((e) => e.type !== "income").reduce((s, e) => s + e.amount, 0);
            return (
              <View key={w.start} style={{ gap: 6 }}>
                <View style={{ flexDirection: "row", justifyContent: "space-between", paddingHorizontal: 4 }}>
                  <Muted style={{ fontSize: 13, fontWeight: "600" }}>{t("cal.week", { from: weekFmt.format(Math.max(w.start, now)), to: weekFmt.format(w.start + 6 * DAY) })}</Muted>
                  <Muted style={{ fontSize: 13 }}>{money(out)}</Muted>
                </View>
                <ListCard>
                  {w.items.map((e, i) => (
                    <Row
                      key={`${e.kind}_${e.refId}_${e.date}`}
                      last={i === w.items.length - 1}
                      left={<CatIcon icon={ICON[e.kind]} color={e.type === "income" ? colors.income : e.kind === "saving" ? colors.primary : colors.expense} size={34} />}
                      title={e.title || t(`cal.kind.${e.kind}`)}
                      subtitle={`${cap(dayFmt.format(e.date))} · ${t(`cal.kind.${e.kind}`)}`}
                      right={<Text style={{ fontWeight: "600", color: e.type === "income" ? colors.income : colors.text }}>{(e.type === "income" ? "+" : "") + money(e.amount)}</Text>}
                      onPress={() => open(e)}
                    />
                  ))}
                </ListCard>
              </View>
            );
          })
        )}
      </Screen>
    </>
  );
}
