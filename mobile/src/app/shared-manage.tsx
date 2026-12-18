import { router, Stack, useLocalSearchParams } from "expo-router";
import { useMemo, useState } from "react";
import { KeyboardAvoidingView } from "react-native";
import { Text } from "../hiddenText";
import { cancelInvite, deleteSharedAccount, inviteToShared, normalizeEmail, removeMember, updateSharedAccount } from "@core/services/shared";
import { accountBalances, amountInput, toMinorUnits } from "@core/utils/money";
import { useFinance } from "../finance";
import { db } from "../lib/firebase";
import { colors, signColor } from "../theme";
import { AmountField, Big, Button, Card, CatIcon, confirm, EMAIL_RE, Field, Icon, ListCard, Muted, Row, Screen, showSaveError, Title } from "../ui";

/** Administrar una cuenta compartida: nombre, miembros, invitaciones, salir o eliminar. */
export default function SharedManage() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { sharedAccounts, accounts, transactions, me, uid, money, numLocale, t } = useFinance();
  const s = sharedAccounts.find((x) => x.id === id);
  const [name, setName] = useState(s?.name ?? "");
  const [initial, setInitial] = useState(s ? amountInput(s.initialBalance, numLocale) : "0");
  const [email, setEmail] = useState("");
  const [emailErr, setEmailErr] = useState("");
  const [busy, setBusy] = useState(false);
  const balance = useMemo(() => accountBalances(accounts, transactions)[id] ?? 0, [accounts, transactions, id]);
  if (!s) return <Screen><Muted>—</Muted></Screen>;
  const owner = s.ownerUid === uid;

  const run = async (fn: () => Promise<unknown>, back = false) => {
    setBusy(true);
    try {
      await fn();
      if (back) router.back();
    } catch (e) {
      showSaveError(e, t);
    } finally {
      setBusy(false);
    }
  };

  function saveInfo() {
    let minor: number;
    try {
      minor = toMinorUnits(initial || "0", numLocale);
    } catch {
      return;
    }
    if (!name.trim()) return;
    void run(() => updateSharedAccount(db, s!.id, { name: name.trim(), initialBalance: minor }));
  }

  function invite() {
    const e = normalizeEmail(email);
    if (!EMAIL_RE.test(e)) return setEmailErr(t("shared.badEmail", { email: e || "—" }));
    if (e === normalizeEmail(me.email)) return setEmailErr(t("shared.selfEmail"));
    setEmailErr("");
    void run(async () => {
      await inviteToShared(db, s!.id, e);
      setEmail("");
    });
  }

  return (
    <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
      <Stack.Screen options={{ title: s.name }} />
      <Screen>
        <Card>
          <Muted>{t("accounts.balance")}</Muted>
          <Big color={signColor(balance)}>{money(balance)}</Big>
          <Button small kind="secondary" icon="list" label={t("nav.transactions")} onPress={() => (router.back(), router.navigate({ pathname: "/movements", params: { accountId: s.id } }))} />
        </Card>

        <Title>{t("shared.members")}</Title>
        <ListCard>
          {s.members.map((m, i) => (
            <Row
              key={m}
              last={i === s.members.length - 1 && s.invites.length === 0}
              left={<CatIcon icon="person" color={colors.primary} />}
              title={`${s.memberNames[m] ?? "—"}${m === uid ? ` (${t("shared.you")})` : ""}`}
              subtitle={m === s.ownerUid ? t("shared.owner") : undefined}
              right={
                owner && m !== uid ? (
                  <Text
                    accessibilityRole="button"
                    onPress={() => confirm(t("shared.removeTitle", { name: s.memberNames[m] ?? "" }), t("shared.removeMsg"), t("shared.removeMember"), () => void run(() => removeMember(db, s.id, m)), t("common.cancel"))}
                    style={{ color: colors.expense }}
                  >
                    {t("shared.removeMember")}
                  </Text>
                ) : undefined
              }
            />
          ))}
          {s.invites.map((e, i) => (
            <Row
              key={e}
              last={i === s.invites.length - 1}
              left={<CatIcon icon="mail" color={colors.faint} />}
              title={e}
              subtitle={t("shared.pending")}
              right={
                <Text accessibilityRole="button" accessibilityLabel={t("shared.cancelInvite")} onPress={() => void run(() => cancelInvite(db, s.id, e))}>
                  <Icon name="close" color={colors.muted} />
                </Text>
              }
            />
          ))}
        </ListCard>

        <Field label={t("shared.inviteOne")} value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" autoCorrect={false} help={t("shared.inviteHelpOne")} error={emailErr} onSubmitEditing={invite} />
        <Button small kind="secondary" icon="person-add" label={t("shared.invite")} onPress={invite} disabled={busy || !email.trim()} />

        {owner && (
          <>
            <Title>{t("common.edit")}</Title>
            <Field label={t("accounts.name")} value={name} onChangeText={setName} />
            <AmountField label={t("accounts.initialBalance")} value={initial} onChangeText={setInitial} keyboardType="numbers-and-punctuation" />
            <Button small label={t("common.save")} onPress={saveInfo} disabled={busy} />
          </>
        )}

        <Title>{" "}</Title>
        {owner ? (
          <Button kind="danger" icon="delete-outline" label={t("shared.delete")} disabled={busy} onPress={() => confirm(t("shared.deleteTitle"), t("shared.deleteMsg"), t("common.delete"), () => void run(() => deleteSharedAccount(db, s.id), true), t("common.cancel"))} />
        ) : (
          <Button kind="danger" icon="logout" label={t("shared.leave")} disabled={busy} onPress={() => confirm(t("shared.leaveTitle"), t("shared.leaveMsg"), t("shared.leave"), () => void run(() => removeMember(db, s.id, uid), true), t("common.cancel"))} />
        )}
      </Screen>
    </KeyboardAvoidingView>
  );
}
