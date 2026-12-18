import { router, Stack } from "expo-router";
import { useMemo, useState } from "react";
import { KeyboardAvoidingView, View } from "react-native";
import { Text } from "../../../hiddenText";
import { addMonths, startOfMonth } from "@core/utils/dates";
import { debtPlan, debtsFromAccounts, nextPayment, type DebtStrategy } from "@core/utils/debts";
import { accountBalances, amountInput, toMinorUnits } from "@core/utils/money";
import { useFinance } from "../../../finance";
import { AccountIcon } from "../../../rows";
import { colors } from "../../../theme";
import { AmountField, Big, Button, Card, Chips, Empty, Help, ListCard, Muted, Row, Screen, Title } from "../../../ui";

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** Plan de deudas (port de la página web): próximos pagos y simulación avalancha / bola de nieve. */
export default function Debts() {
  const { accounts, accountById, transactions, money, numLocale, t, locale } = useFinance();
  const balances = useMemo(() => accountBalances(accounts, transactions), [accounts, transactions]);
  const debts = useMemo(() => debtsFromAccounts(accounts, balances), [accounts, balances]);
  const total = debts.reduce((s, d) => s + d.balance, 0);
  const minimums = debts.reduce((s, d) => s + Math.min(d.minPayment, d.balance), 0);
  const [budgetText, setBudgetText] = useState<string | null>(null);
  const [strategy, setStrategy] = useState<DebtStrategy>("avalanche");

  const budgetInput = budgetText ?? amountInput(Math.round((minimums * 1.2) / 100) * 100, numLocale);
  let budget = 0;
  try {
    budget = toMinorUnits(budgetInput || "0", numLocale);
  } catch {
    budget = 0;
  }
  const plan = useMemo(() => debtPlan(debts, budget, strategy), [debts, budget, strategy]);
  const other = useMemo(() => debtPlan(debts, budget, strategy === "avalanche" ? "snowball" : "avalanche"), [debts, budget, strategy]);
  const onlyMin = useMemo(() => debtPlan(debts, minimums, strategy), [debts, minimums, strategy]);
  const monthFmt = new Intl.DateTimeFormat(locale, { month: "long", year: "numeric" });
  const dayFmt = new Intl.DateTimeFormat(locale, { weekday: "short", day: "numeric", month: "short" });
  const freeDate = (months: number) => cap(monthFmt.format(addMonths(startOfMonth(), months)));
  const missingRate = debts.some((d) => !accountById.get(d.id)?.interestRate);
  const upcoming = accounts
    .flatMap((a) => {
      const p = nextPayment(a, balances[a.id] ?? 0, transactions);
      return p ? [{ a, p }] : [];
    })
    .sort((x, y) => x.p.date - y.p.date);
  const hasDueDays = accounts.some((a) => !a.archived && a.dueDay && (balances[a.id] ?? 0) < 0);

  if (!debts.length)
    return (
      <>
        <Stack.Screen options={{ title: t("debts.title") }} />
        <Screen>
          <Card>
            <Empty icon="request-quote" title={t("debts.emptyTitle")} desc={t("debts.emptyDesc")} action={<Button kind="secondary" label={t("debts.goAccounts")} onPress={() => router.navigate("/accounts")} />} />
          </Card>
        </Screen>
      </>
    );

  return (
    <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
      <Stack.Screen options={{ title: t("debts.title") }} />
      <Screen>
        <Card>
          <Muted>{t("debts.total")}</Muted>
          <Big color={colors.expense}>{money(total)}</Big>
          <Muted style={{ fontSize: 13 }}>{t("debts.minimums", { amount: money(minimums) })}</Muted>
        </Card>

        <Title>{t("debts.nextPayments")}</Title>
        {upcoming.length === 0 ? (
          <Muted>{t(hasDueDays ? "debts.allPaid" : "debts.noDueDays")}</Muted>
        ) : (
          <ListCard>
            {upcoming.map(({ a, p }, i) => (
              <Row
                key={a.id}
                last={i === upcoming.length - 1}
                left={<AccountIcon account={a} />}
                title={a.name}
                subtitle={
                  <Text style={{ fontSize: 13, color: p.overdue ? colors.expense : colors.muted, fontWeight: p.overdue ? "600" : "400" }}>
                    {`${p.overdue ? t("debts.overdue") : cap(dayFmt.format(p.date))} · ${t(p.statement ? "debts.noInterest" : a.type === "loan" && a.minPayment ? "debts.minShort" : "debts.owedShort", { amount: money(p.amount) })}`}
                  </Text>
                }
                right={<Button small label={t("debts.pay")} onPress={() => router.push({ pathname: "/tx", params: { type: "transfer", toAccountId: a.id, amount: String(p.amount / 100) } })} />}
              />
            ))}
          </ListCard>
        )}

        <Title>{t("debts.planTitle")}</Title>
        <Help>{t("debts.planDesc")}</Help>
        <AmountField label={t("debts.budget")} value={budgetInput} onChangeText={setBudgetText} help={t("debts.budgetHelp", { amount: money(minimums) })} />
        <Chips
          items={[
            { value: "avalanche", label: t("debts.avalanche") },
            { value: "snowball", label: t("debts.snowball") },
          ]}
          value={strategy}
          onChange={(v) => setStrategy(v as DebtStrategy)}
        />
        <Help>{strategy === "avalanche" ? t("debts.avalancheHelp") : t("debts.snowballHelp")}</Help>
        {missingRate && <Text style={{ color: colors.warning, fontSize: 13 }}>{t("debts.missingRate")}</Text>}

        <Card>
          {budget < minimums ? (
            <Text style={{ color: colors.expense }}>{t("debts.notEnough", { amount: money(minimums) })}</Text>
          ) : !plan.feasible ? (
            <Text style={{ color: colors.expense }}>{t("debts.growing")}</Text>
          ) : (
            <>
              <Text style={{ fontSize: 18, fontWeight: "700", color: colors.income }}>{t("debts.freeBy", { date: freeDate(plan.months), months: plan.months })}</Text>
              <Muted>{t("debts.interestTotal", { amount: money(plan.totalInterest) })}</Muted>
              {onlyMin.feasible ? (
                onlyMin.months > plan.months && (
                  <Muted>{t("debts.vsMinimum", { months: onlyMin.months - plan.months, amount: money(Math.max(0, onlyMin.totalInterest - plan.totalInterest)) })}</Muted>
                )
              ) : (
                <Muted>{t("debts.minimumNever")}</Muted>
              )}
              {other.feasible && (
                <Muted style={{ fontSize: 13 }}>
                  {t("debts.otherStrategy", { name: t(strategy === "avalanche" ? "debts.snowball" : "debts.avalanche"), months: other.months, amount: money(other.totalInterest) })}
                </Muted>
              )}
            </>
          )}
        </Card>

        {plan.feasible && budget >= minimums && (
          <>
            <Title>{t("debts.order")}</Title>
            <ListCard>
              {plan.payoff.map((p, i) => {
                const d = debts.find((x) => x.id === p.id);
                return (
                  <Row
                    key={p.id}
                    last={i === plan.payoff.length - 1}
                    left={
                      <View style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: colors.primarySoft, alignItems: "center", justifyContent: "center" }}>
                        <Text style={{ color: colors.primary, fontWeight: "700" }}>{i + 1}</Text>
                      </View>
                    }
                    title={p.name}
                    subtitle={`${money(d?.balance ?? 0)} · ${d?.rate ? `${d.rate}%` : t("debts.noRate")} · ${t("debts.interestShort", { amount: money(p.interest) })}`}
                    right={<Muted style={{ fontSize: 13 }}>{freeDate(p.month)}</Muted>}
                  />
                );
              })}
            </ListCard>
          </>
        )}
      </Screen>
    </KeyboardAvoidingView>
  );
}
