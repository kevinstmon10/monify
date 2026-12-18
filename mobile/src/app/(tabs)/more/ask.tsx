import { Stack, useLocalSearchParams } from "expo-router";
import { useMemo, useState } from "react";
import { KeyboardAvoidingView, TextInput } from "react-native";
import { Text } from "../../../hiddenText";
import { answerQuestion, parseQuestion } from "@core/utils/ask";
import { categoryWithChildren } from "@core/utils/categories";
import { useFinance } from "../../../finance";
import { TxRow } from "../../../rows";
import { colors } from "../../../theme";
import { Big, Card, Chips, Help, ListCard, Muted, s, Screen } from "../../../ui";

const MAX_ROWS = 30;

/** Preguntas en tus palabras ("¿cuánto gasté en Uber en noviembre?"), respondidas en el teléfono. */
export default function Ask() {
  const { transactions, categories, categoryById, money, t, locale } = useFinance();
  // Un ejemplo tocado en "Más" llega como ?q= y se responde de inmediato.
  const { q: initial = "" } = useLocalSearchParams<{ q?: string }>();
  const [text, setText] = useState(initial);
  // La hora se toma al preguntar ("hoy", "este mes" se calculan desde ahí).
  const [asked, setAskedState] = useState(() => ({ text: initial, at: initial ? Date.now() : 0 }));
  const setAsked = (q: string) => setAskedState({ text: q, at: Date.now() });
  const result = useMemo(() => {
    if (!asked.text.trim()) return null;
    const q = parseQuestion(asked.text, categories, asked.at);
    return { q, a: answerQuestion(q, transactions, (id) => categoryWithChildren(id, categories)) };
  }, [asked, categories, transactions]);
  const fmt = new Intl.DateTimeFormat(locale, { day: "numeric", month: "short", year: "numeric" });
  const examples = [t("ask.ex1"), t("ask.ex2"), t("ask.ex3"), t("ask.ex4")];

  const what = result ? (result.q.categoryId ? categoryById.get(result.q.categoryId)?.name : result.q.term ? `“${result.q.term}”` : null) : null;

  return (
    <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
      <Stack.Screen options={{ title: t("ask.title") }} />
      <Screen>
        <TextInput
          value={text}
          onChangeText={setText}
          onSubmitEditing={() => setAsked(text)}
          returnKeyType="search"
          placeholder={t("ask.placeholder")}
          placeholderTextColor={colors.faint}
          style={s.input}
          accessibilityLabel={t("ask.title")}
          autoFocus
        />
        <Chips
          items={examples.map((e) => ({ value: e, label: e }))}
          value=""
          onChange={(e) => {
            setText(e);
            setAsked(e);
          }}
        />
        {result && (
          <>
            <Card>
              <Muted style={{ fontSize: 13 }}>
                {t(result.q.kind === "income" ? "ask.income" : "ask.expense")}
                {what ? ` · ${what}` : ""} · {fmt.format(result.q.from)} – {fmt.format(result.q.to)}
              </Muted>
              <Big color={result.q.kind === "income" ? colors.income : colors.text}>{money(result.a.total)}</Big>
              <Muted style={{ fontSize: 13 }}>{t("ask.count", { n: result.a.count })}</Muted>
            </Card>
            {result.a.txs.length > 0 ? (
              <ListCard>
                {result.a.txs.slice(0, MAX_ROWS).map((x, i, arr) => (
                  <TxRow key={x.id} tx={x} last={i === arr.length - 1} />
                ))}
              </ListCard>
            ) : (
              <Text style={{ color: colors.muted }}>{t("ask.none")}</Text>
            )}
          </>
        )}
        <Help>{t("ask.privacy")}</Help>
      </Screen>
    </KeyboardAvoidingView>
  );
}
