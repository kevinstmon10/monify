import { router, Stack } from "expo-router";
import { Text } from "../../../hiddenText";
import { AccountLine } from "../../../rows";
import { useFinance } from "../../../finance";
import { colors } from "../../../theme";
import { Big, Card, CatIcon, Empty, ListCard, Muted, Progress, Row, Screen } from "../../../ui";

/** Compras a meses sin intereses en curso: cuánto falta y la siguiente mensualidad. */
export default function Installments() {
  const { recurring, accountById, categoryById, money, t, locale } = useFinance();
  const fmt = new Intl.DateTimeFormat(locale, { day: "numeric", month: "short" });
  const items = recurring
    .filter((r) => r.installments && r.active && r.installments.paid < r.installments.total)
    .map((r) => ({ r, left: (r.installments!.total - r.installments!.paid) * r.amount }));
  const total = items.reduce((sum, x) => sum + x.left, 0);
  const monthly = items.reduce((sum, x) => sum + x.r.amount, 0);

  return (
    <>
      <Stack.Screen options={{ title: t("msi.title") }} />
      <Screen>
        {items.length === 0 ? (
          <Card>
            <Empty icon="credit-score" title={t("msi.empty")} desc={t("msi.emptyDesc")} />
          </Card>
        ) : (
          <>
            <Card>
              <Muted>{t("msi.left")}</Muted>
              <Big>{money(total)}</Big>
              <Muted style={{ fontSize: 13 }}>{t("msi.monthlyTotal", { amount: money(monthly), n: items.length })}</Muted>
            </Card>
            <ListCard>
              {items.map(({ r, left }, i) => {
                const cat = r.categoryId ? categoryById.get(r.categoryId) : undefined;
                const { paid, total: n } = r.installments!;
                return (
                  <Row
                    key={r.id}
                    last={i === items.length - 1}
                    left={<CatIcon icon={cat?.icon ?? "credit-score"} color={cat?.color ?? colors.primary} size={36} />}
                    title={r.note || cat?.name || t("msi.title")}
                    subtitle={
                      <>
                        <AccountLine account={accountById.get(r.accountId)}>{t("msi.progress", { paid, n, next: fmt.format(r.nextRun), account: accountById.get(r.accountId)?.name ?? "—" })}</AccountLine>
                        <Progress ratio={paid / n} height={5} />
                      </>
                    }
                    right={
                      <Text style={{ textAlign: "right", color: colors.text }}>
                        <Text style={{ fontWeight: "600" }}>{money(r.amount)}</Text>
                        {"\n"}
                        <Text style={{ fontSize: 12, color: colors.muted }}>{t("msi.remaining", { amount: money(left) })}</Text>
                      </Text>
                    }
                    onPress={() => router.push({ pathname: "/recurring-form", params: { id: r.id } })}
                  />
                );
              })}
            </ListCard>
            <Muted style={{ fontSize: 13 }}>{t("msi.howto")}</Muted>
          </>
        )}
      </Screen>
    </>
  );
}
