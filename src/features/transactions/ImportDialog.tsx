"use client";

import UploadFileRounded from "@mui/icons-material/UploadFileRounded";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Checkbox from "@mui/material/Checkbox";
import FormControlLabel from "@mui/material/FormControlLabel";
import LinearProgress from "@mui/material/LinearProgress";
import MenuItem from "@mui/material/MenuItem";
import Stack from "@mui/material/Stack";
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableHead from "@mui/material/TableHead";
import TableRow from "@mui/material/TableRow";
import TextField from "@mui/material/TextField";
import ToggleButton from "@mui/material/ToggleButton";
import ToggleButtonGroup from "@mui/material/ToggleButtonGroup";
import Typography from "@mui/material/Typography";
import { useMemo, useRef, useState } from "react";
import { importTransactions } from "@core/services/finance";
import { buildImport, guessDateOrder, guessMapping, parseCsv, type DateOrder, type ImportMapping } from "@core/utils/csv";
import { FormDialog } from "@/components/ui/FormDialog";
import { useFinance } from "@/features/data/FinanceDataProvider";
import { usePreferences } from "@/features/preferences/PreferencesProvider";
import { saveErrorMessage } from "@/lib/errors";
import { firestore } from "@/lib/firebase/client";

const NONE = -1;

/** Importa un estado de cuenta en CSV: elegir archivo y cuenta → indicar columnas → revisar → importar. */
export function ImportDialog({ open, onClose, onDone }: { open: boolean; onClose: () => void; onDone: (n: number) => void }) {
  const { t, locale } = usePreferences();
  const { uid, accounts, transactions, categories, categoryById, currency, money } = useFinance();
  const fileRef = useRef<HTMLInputElement>(null);
  const [fileName, setFileName] = useState("");
  const [rows, setRows] = useState<string[][]>([]);
  const [hasHeader, setHasHeader] = useState(true);
  const [accountId, setAccountId] = useState("");
  const [mode, setMode] = useState<"single" | "split">("single");
  const [map, setMap] = useState<{ date: number; description: number; amount: number; debit: number; credit: number; category: number }>({
    date: NONE, description: NONE, amount: NONE, debit: NONE, credit: NONE, category: NONE,
  });
  const [dateOrder, setDateOrder] = useState<DateOrder>("dmy");
  const [invert, setInvert] = useState(false);
  const [includeDup, setIncludeDup] = useState(false);
  const [saving, setSaving] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const header = hasHeader ? (rows[0] ?? []) : (rows[0] ?? []).map((_, i) => t("import.column", { n: i + 1 }));
  const body = hasHeader ? rows.slice(1) : rows;
  // La importación escribe en tus datos; las cuentas compartidas no aplican.
  const activeAccounts = accounts.filter((a) => !a.archived && !a.sharedId);

  async function onFile(f: File) {
    setError(null);
    const text = await f.text();
    const parsed = parseCsv(text);
    if (parsed.length < 2) {
      setError(t("import.empty"));
      return;
    }
    setFileName(f.name);
    setRows(parsed);
    const g = guessMapping(parsed[0]);
    const headerLooksLikeData = parsed[0].some((c) => /\d{1,4}[/.-]\d{1,2}[/.-]\d{1,4}/.test(c));
    setHasHeader(!headerLooksLikeData);
    setMode(g.debit !== undefined || g.credit !== undefined ? "split" : "single");
    setMap({
      date: g.date ?? 0,
      description: g.description ?? 1,
      amount: g.amount ?? (g.debit === undefined ? 2 : NONE),
      debit: g.debit ?? NONE,
      credit: g.credit ?? NONE,
      category: g.category ?? NONE,
    });
    const dateCol = g.date ?? 0;
    setDateOrder(guessDateOrder(parsed.slice(1, 40).map((r) => r[dateCol] ?? "")));
    if (!accountId) setAccountId(activeAccounts[0]?.id ?? "");
  }

  const mapping: ImportMapping | null = useMemo(() => {
    if (map.date === NONE || map.description === NONE) return null;
    if (mode === "single" && map.amount === NONE) return null;
    if (mode === "split" && map.debit === NONE && map.credit === NONE) return null;
    return {
      date: map.date,
      description: map.description,
      amount: mode === "single" ? map.amount : undefined,
      debit: mode === "split" && map.debit !== NONE ? map.debit : undefined,
      credit: mode === "split" && map.credit !== NONE ? map.credit : undefined,
      category: map.category !== NONE ? map.category : undefined,
      dateOrder,
      invert,
    };
  }, [map, mode, dateOrder, invert]);

  const result = useMemo(
    () => (mapping && accountId ? buildImport(body, mapping, { accountId, existing: transactions, categories }) : null),
    [mapping, accountId, body, transactions, categories],
  );
  const toImport = result ? result.items.filter((i) => includeDup || !i.duplicate) : [];
  const dupCount = result ? result.items.filter((i) => i.duplicate).length : 0;
  const dateFmt = new Intl.DateTimeFormat(locale, { day: "numeric", month: "short", year: "numeric" });

  function reset() {
    setRows([]);
    setFileName("");
    setError(null);
    setProgress(0);
    setIncludeDup(false);
    setInvert(false);
    if (fileRef.current) fileRef.current.value = "";
  }

  async function submit() {
    setError(null);
    if (!rows.length) return setError(t("import.pickFile"));
    if (!accountId) return setError(t("import.pickAccount"));
    if (!mapping) return setError(t("import.pickColumns"));
    if (toImport.length === 0) return setError(t("import.nothing"));
    setSaving(true);
    try {
      const n = await importTransactions(
        firestore(),
        uid,
        toImport.map((i) => ({
          type: i.type,
          amount: i.amount,
          currency,
          accountId,
          categoryId: i.categoryId,
          note: i.note || undefined,
          date: i.date,
        })),
        setProgress,
      );
      onDone(n);
      onClose();
    } catch (e) {
      console.error(e);
      setError(saveErrorMessage(e, t));
    } finally {
      setSaving(false);
    }
  }

  const colSelect = (label: string, key: keyof typeof map, optional = false) => (
    <TextField select label={label} value={map[key]} onChange={(e) => setMap((m) => ({ ...m, [key]: Number(e.target.value) }))} size="small" fullWidth>
      {optional && <MenuItem value={NONE}>{t("import.noColumn")}</MenuItem>}
      {header.map((h, i) => (
        <MenuItem key={i} value={i}>
          {h || t("import.column", { n: i + 1 })}
          <Typography component="span" variant="caption" color="text.secondary" sx={{ ml: 1 }}>
            {(body[0]?.[i] ?? "").slice(0, 24)}
          </Typography>
        </MenuItem>
      ))}
    </TextField>
  );

  return (
    <FormDialog
      open={open}
      title={t("import.title")}
      saving={saving}
      error={error}
      onClose={onClose}
      onSubmit={submit}
      onExited={reset}
      maxWidth="md"
      submitLabel={toImport.length ? t("import.submit", { n: toImport.length }) : t("import.submitEmpty")}
    >
      <Stack spacing={2.5}>
        <Typography variant="body2" color="text.secondary">
          {t("import.intro")}
        </Typography>
        <Box sx={{ display: "flex", gap: 1.5, alignItems: "center", flexWrap: "wrap" }}>
          <Button variant="outlined" startIcon={<UploadFileRounded />} onClick={() => fileRef.current?.click()}>
            {fileName ? t("import.change") : t("import.choose")}
          </Button>
          <Typography variant="body2" noWrap sx={{ flex: 1, minWidth: 0 }}>
            {fileName || t("import.noFile")}
          </Typography>
          <input
            ref={fileRef}
            type="file"
            accept=".csv,text/csv,.txt"
            hidden
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void onFile(f);
            }}
          />
        </Box>

        {rows.length > 0 && (
          <>
            <Box sx={{ display: "grid", gap: 2, gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr" } }}>
              <TextField select label={t("import.account")} value={accountId} onChange={(e) => setAccountId(e.target.value)} size="small">
                {activeAccounts.map((a) => (
                  <MenuItem key={a.id} value={a.id}>
                    {a.name}
                  </MenuItem>
                ))}
              </TextField>
              <FormControlLabel control={<Checkbox checked={hasHeader} onChange={(e) => setHasHeader(e.target.checked)} />} label={t("import.hasHeader")} />
            </Box>

            <Box sx={{ display: "grid", gap: 2, gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr 1fr" } }}>
              {colSelect(t("tx.date"), "date")}
              {colSelect(t("tx.description"), "description")}
              <TextField select size="small" label={t("import.dateOrder")} value={dateOrder} onChange={(e) => setDateOrder(e.target.value as DateOrder)}>
                <MenuItem value="dmy">{t("import.dmy")}</MenuItem>
                <MenuItem value="mdy">{t("import.mdy")}</MenuItem>
                <MenuItem value="ymd">{t("import.ymd")}</MenuItem>
              </TextField>
            </Box>

            <Box>
              <ToggleButtonGroup exclusive size="small" value={mode} onChange={(_, v) => v && setMode(v)} sx={{ mb: 1.5 }}>
                <ToggleButton value="single">{t("import.single")}</ToggleButton>
                <ToggleButton value="split">{t("import.split")}</ToggleButton>
              </ToggleButtonGroup>
              <Box sx={{ display: "grid", gap: 2, gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr 1fr" }, alignItems: "center" }}>
                {mode === "single" ? (
                  <>
                    {colSelect(t("tx.amount"), "amount")}
                    <FormControlLabel
                      control={<Checkbox checked={invert} onChange={(e) => setInvert(e.target.checked)} />}
                      label={t("import.invert")}
                      sx={{ gridColumn: { sm: "span 2" } }}
                    />
                  </>
                ) : (
                  <>
                    {colSelect(t("import.debit"), "debit", true)}
                    {colSelect(t("import.credit"), "credit", true)}
                  </>
                )}
                {colSelect(t("import.categoryCol"), "category", true)}
              </Box>
            </Box>

            {result && (
              <>
                <Alert severity={result.errors.length ? "warning" : "info"} variant="outlined">
                  {t("import.summary", { ok: result.items.length - dupCount, dup: dupCount, err: result.errors.length })}
                  {result.errors.length > 0 && ` ${t("import.errorLines", { lines: result.errors.slice(0, 8).join(", ") })}`}
                </Alert>
                {dupCount > 0 && (
                  <FormControlLabel control={<Checkbox checked={includeDup} onChange={(e) => setIncludeDup(e.target.checked)} />} label={t("import.includeDup")} />
                )}
                <Box sx={{ maxHeight: 320, overflow: "auto", border: 1, borderColor: "divider", borderRadius: 2 }}>
                  <Table size="small" stickyHeader>
                    <TableHead>
                      <TableRow>
                        <TableCell>{t("tx.date")}</TableCell>
                        <TableCell>{t("tx.description")}</TableCell>
                        <TableCell>{t("tx.category")}</TableCell>
                        <TableCell align="right">{t("tx.amount")}</TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {result.items.slice(0, 100).map((i) => (
                        <TableRow key={i.line} sx={{ opacity: i.duplicate && !includeDup ? 0.45 : 1 }}>
                          <TableCell sx={{ whiteSpace: "nowrap" }}>{dateFmt.format(i.date)}</TableCell>
                          <TableCell sx={{ maxWidth: 260, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                            {i.note}
                            {i.duplicate && (
                              <Typography component="span" variant="caption" color="warning.main" sx={{ ml: 1 }}>
                                {t("import.dupBadge")}
                              </Typography>
                            )}
                          </TableCell>
                          <TableCell sx={{ whiteSpace: "nowrap" }}>{i.categoryId ? categoryById.get(i.categoryId)?.name : "—"}</TableCell>
                          <TableCell align="right" sx={{ whiteSpace: "nowrap", fontWeight: 600, color: i.type === "income" ? "success.main" : undefined }}>
                            {i.type === "income" ? "+" : "−"}
                            {money(i.amount)}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </Box>
                {result.items.length > 100 && (
                  <Typography variant="caption" color="text.secondary">
                    {t("import.more", { n: result.items.length - 100 })}
                  </Typography>
                )}
              </>
            )}
            {saving && <LinearProgress variant="determinate" value={(progress / Math.max(1, toImport.length)) * 100} />}
          </>
        )}
      </Stack>
    </FormDialog>
  );
}
