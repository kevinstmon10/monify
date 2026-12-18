import * as DocumentPicker from "expo-document-picker";
import { File } from "expo-file-system";
import { router, Stack } from "expo-router";
import { useMemo, useState } from "react";
import { Alert, View } from "react-native";
import { Text } from "../hiddenText";
import { importTransactions } from "@core/services/finance";
import { trainCategoryModel } from "@core/utils/classify";
import { applyRules, suggestCategory } from "@core/utils/rules";
import { buildImport, guessDateOrder, guessMapping, parseCsv, type DateOrder, type ImportMapping } from "@core/utils/csv";
import { statementToRows } from "@core/utils/statement";
import { recognizePdf } from "../../modules/receipt-text";
import { accountOption } from "../rows";
import { useFinance } from "../finance";
import { db } from "../lib/firebase";
import { colors } from "../theme";
import { Button, Card, Chips, ErrorText, Help, Label, ListCard, Muted, Row, Screen, SelectField, showSaveError, SwitchRow } from "../ui";

type Col = "date" | "description" | "amount" | "debit" | "credit" | "category";
const PREVIEW = 30;

/** Importa el estado de cuenta del banco en CSV (port de ImportDialog de la web). */
export default function ImportScreen() {
  const { uid, accounts, transactions, categories, categoryById, currency, money, t, locale, profile } = useFinance();
  const own = accounts.filter((a) => !a.archived && !a.sharedId);
  const [fileName, setFileName] = useState("");
  const [rows, setRows] = useState<string[][]>([]);
  const [hasHeader, setHasHeader] = useState(true);
  const [accountId, setAccountId] = useState(own[0]?.id ?? "");
  const [mode, setMode] = useState<"single" | "split">("single");
  const [map, setMap] = useState<Record<Col, string>>({ date: "", description: "", amount: "", debit: "", credit: "", category: "" });
  const [dateOrder, setDateOrder] = useState<DateOrder>("dmy");
  const [invert, setInvert] = useState(false);
  const [includeDup, setIncludeDup] = useState(false);
  const [saving, setSaving] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState("");
  const [reading, setReading] = useState(false);
  const [fromPdf, setFromPdf] = useState(false);

  async function pick() {
    setError("");
    const res = await DocumentPicker.getDocumentAsync({ type: ["text/csv", "text/comma-separated-values", "text/plain", "public.comma-separated-values-text", "application/pdf"], copyToCacheDirectory: true });
    if (res.canceled || !res.assets[0]) return;
    const asset = res.assets[0];
    const pdf = asset.mimeType === "application/pdf" || /\.pdf$/i.test(asset.name);
    let parsed: string[][];
    try {
      setReading(true);
      // PDF: se lee en el teléfono (Vision) y se convierte a filas Fecha / Descripción / Monto.
      parsed = pdf ? statementToRows(await recognizePdf(asset.uri)) : parseCsv(await new File(asset.uri).text());
    } catch (e) {
      console.warn(e);
      return setError(t(pdf ? "import.pdfError" : "import.empty"));
    } finally {
      setReading(false);
    }
    setFromPdf(pdf);
    if (parsed.length < 2) return setError(t(pdf ? "import.pdfEmpty" : "import.empty"));
    setFileName(res.assets[0].name);
    setRows(parsed);
    const g = guessMapping(parsed[0]);
    setHasHeader(!parsed[0].some((c) => /\d{1,4}[/.-]\d{1,2}[/.-]\d{1,4}/.test(c)));
    setMode(g.debit !== undefined || g.credit !== undefined ? "split" : "single");
    const s = (i?: number) => (i === undefined ? "" : String(i));
    setMap({ date: s(g.date ?? 0), description: s(g.description ?? 1), amount: s(g.amount ?? (g.debit === undefined ? 2 : undefined)), debit: s(g.debit), credit: s(g.credit), category: s(g.category) });
    setDateOrder(guessDateOrder(parsed.slice(1, 40).map((r) => r[g.date ?? 0] ?? "")));
  }

  const header = hasHeader ? (rows[0] ?? []) : (rows[0] ?? []).map((_, i) => t("import.column", { n: i + 1 }));
  const body = useMemo(() => (hasHeader ? rows.slice(1) : rows), [rows, hasHeader]);
  const colOptions = header.map((h, i) => ({ value: String(i), label: h || t("import.column", { n: i + 1 }) }));

  const mapping = useMemo<ImportMapping | null>(() => {
    const n = (k: Col) => (map[k] === "" ? undefined : Number(map[k]));
    if (n("date") === undefined || n("description") === undefined) return null;
    if (mode === "single" && n("amount") === undefined) return null;
    if (mode === "split" && n("debit") === undefined && n("credit") === undefined) return null;
    return {
      date: n("date")!,
      description: n("description")!,
      amount: mode === "single" ? n("amount") : undefined,
      debit: mode === "split" ? n("debit") : undefined,
      credit: mode === "split" ? n("credit") : undefined,
      category: n("category"),
      dateOrder,
      invert,
    };
  }, [map, mode, dateOrder, invert]);

  const result = useMemo(() => {
    if (!mapping || !accountId) return null;
    const r = buildImport(body, mapping, { accountId, existing: transactions, categories });
    // Sin categoría en el CSV ni la misma descripción antes: la sugiere el clasificador del historial.
    // Tus reglas mandan sobre la categoría del archivo; luego, lo aprendido del historial.
    const models = { expense: trainCategoryModel(transactions, "expense"), income: trainCategoryModel(transactions, "income") };
    for (const it of r.items) {
      const ruled = applyRules(profile?.rules, it.note);
      if (ruled && categoryById.get(ruled)?.kind === it.type) it.categoryId = ruled;
      else if (!it.categoryId) it.categoryId = suggestCategory(undefined, models[it.type], it.type, it.note, categoryById);
    }
    return r;
  }, [mapping, accountId, body, transactions, categories, categoryById, profile?.rules]);

  const toImport = result ? result.items.filter((i) => includeDup || !i.duplicate) : [];
  const dup = result ? result.items.filter((i) => i.duplicate).length : 0;
  const fmt = new Intl.DateTimeFormat(locale, { day: "numeric", month: "short", year: "numeric" });

  async function submit() {
    setError("");
    if (!rows.length) return setError(t("import.pickFile"));
    if (!accountId) return setError(t("import.pickAccount"));
    if (!mapping) return setError(t("import.pickColumns"));
    if (!toImport.length) return setError(t("import.nothing"));
    setSaving(true);
    try {
      const n = await importTransactions(
        db,
        uid,
        toImport.map((i) => ({ type: i.type, amount: i.amount, currency, accountId, categoryId: i.categoryId, note: i.note || undefined, date: i.date })),
        setProgress,
      );
      Alert.alert(t("import.done", { n }));
      router.back();
    } catch (e) {
      showSaveError(e, t);
    } finally {
      setSaving(false);
    }
  }

  const colSelect = (label: string, key: Col, optional = false) => (
    <SelectField label={label} value={map[key]} options={colOptions} noneLabel={optional ? t("import.noColumn") : undefined} onChange={(v) => setMap((m) => ({ ...m, [key]: v }))} />
  );

  return (
    <>
      <Stack.Screen options={{ title: t("import.title") }} />
      <Screen>
        <Muted>{t("import.introMobile")}</Muted>
        <Button kind={rows.length ? "secondary" : "primary"} icon="upload-file" label={rows.length ? t("import.change") : t("import.chooseAny")} onPress={() => void pick()} disabled={reading} />
        {reading ? <Help>{t("import.reading")}</Help> : fileName ? <Help>{fileName}</Help> : null}
        {fromPdf && rows.length > 0 ? <Help>{t("import.pdfCheck")}</Help> : null}

        {rows.length > 0 && (
          <>
            <Card>
              <SelectField label={t("import.account")} value={accountId} options={own.map((a) => accountOption(a))} onChange={setAccountId} />
              <SwitchRow label={t("import.hasHeader")} value={hasHeader} onChange={setHasHeader} />
            </Card>
            <Card>
              {colSelect(t("tx.date"), "date")}
              <Label>{t("import.dateOrder")}</Label>
              <Chips items={(["dmy", "mdy", "ymd"] as const).map((v) => ({ value: v, label: t(`import.${v}`) }))} value={dateOrder} onChange={setDateOrder} />
              {colSelect(t("tx.description"), "description")}
              <Chips items={[{ value: "single", label: t("import.single") }, { value: "split", label: t("import.split") }]} value={mode} onChange={(v) => setMode(v as "single" | "split")} />
              {mode === "single" ? (
                <>
                  {colSelect(t("tx.amount"), "amount")}
                  <SwitchRow label={t("import.invert")} value={invert} onChange={setInvert} />
                </>
              ) : (
                <>
                  {colSelect(t("import.debit"), "debit", true)}
                  {colSelect(t("import.credit"), "credit", true)}
                </>
              )}
              {colSelect(t("import.categoryCol"), "category", true)}
            </Card>

            {result && (
              <>
                <Muted>{t("import.summary", { ok: result.items.length - dup, dup, err: result.errors.length })}</Muted>
                {result.errors.length > 0 && <Help>{t("import.errorLines", { lines: result.errors.slice(0, 15).join(", ") })}</Help>}
                {dup > 0 && <SwitchRow label={t("import.includeDup")} value={includeDup} onChange={setIncludeDup} />}
                <ListCard>
                  {result.items.slice(0, PREVIEW).map((it, i) => (
                    <Row
                      key={it.line}
                      last={i === Math.min(PREVIEW, result.items.length) - 1}
                      dim={it.duplicate && !includeDup}
                      title={it.note || "—"}
                      subtitle={[fmt.format(it.date), it.categoryId ? categoryById.get(it.categoryId)?.name : t("common.noCategory"), it.duplicate ? t("import.dupBadge") : ""].filter(Boolean).join(" · ")}
                      right={
                        <Text style={{ fontWeight: "600", color: it.type === "expense" ? colors.expense : colors.income }}>
                          {it.type === "expense" ? "-" : "+"}
                          {money(it.amount)}
                        </Text>
                      }
                    />
                  ))}
                </ListCard>
                {result.items.length > PREVIEW && <Help>{t("import.more", { n: result.items.length - PREVIEW })}</Help>}
              </>
            )}
          </>
        )}

        {error ? <ErrorText>{error}</ErrorText> : null}
        {rows.length > 0 && (
          <Button
            label={saving ? `${progress}/${toImport.length}` : toImport.length ? t("import.submit", { n: toImport.length }) : t("import.submitEmpty")}
            onPress={() => void submit()}
            disabled={saving}
          />
        )}
        <View style={{ height: 24 }} />
      </Screen>
    </>
  );
}
