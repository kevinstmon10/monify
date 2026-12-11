"use client";

import DownloadRounded from "@mui/icons-material/DownloadRounded";
import UploadRounded from "@mui/icons-material/UploadRounded";
import Alert from "@mui/material/Alert";
import Button from "@mui/material/Button";
import Snackbar from "@mui/material/Snackbar";
import { useState } from "react";
import type { Transaction } from "@core/types/finance";
import { toCsv, transactionsToRows } from "@core/utils/csv";
import { useFinance } from "@/features/data/FinanceDataProvider";
import { useT } from "@/features/preferences/PreferencesProvider";
import { ImportDialog } from "./ImportDialog";

/** Exportar (lo filtrado) e importar movimientos en CSV, compatible con Excel. */
export function TransactionsToolbarActions({ filtered }: { filtered: Transaction[] }) {
  const t = useT();
  const { accountById, categoryById } = useFinance();
  const [importOpen, setImportOpen] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  function exportCsv() {
    const rows = transactionsToRows(filtered, {
      accountById,
      categoryById,
      typeLabel: (k) => t(`type.${k}`),
      headers: [t("tx.date"), t("type.label"), t("tx.amount"), t("tx.account"), t("tx.toAccount"), t("tx.category"), t("tx.description"), t("tags.label"), t("export.currency")],
    });
    const blob = new Blob([toCsv(rows)], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    const d = new Date();
    a.href = url;
    a.download = `monify-movimientos-${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setNotice(t("export.done", { n: filtered.length }));
  }

  return (
    <>
      <Button variant="outlined" color="inherit" startIcon={<UploadRounded />} onClick={() => setImportOpen(true)} sx={{ borderColor: "divider" }}>
        {t("import.button")}
      </Button>
      <Button variant="outlined" color="inherit" startIcon={<DownloadRounded />} onClick={exportCsv} disabled={filtered.length === 0} sx={{ borderColor: "divider" }}>
        {t("export.button")}
      </Button>
      <ImportDialog open={importOpen} onClose={() => setImportOpen(false)} onDone={(n) => setNotice(t("import.done", { n }))} />
      <Snackbar open={Boolean(notice)} autoHideDuration={5000} onClose={() => setNotice(null)}>
        <Alert severity="success" variant="filled" onClose={() => setNotice(null)}>
          {notice}
        </Alert>
      </Snackbar>
    </>
  );
}
