import { File, Paths } from "expo-file-system";
import * as Sharing from "expo-sharing";
import type { Translator } from "@core/i18n";
import type { Account, Category, Transaction } from "@core/types/finance";
import { toCsv, transactionsToRows } from "@core/utils/csv";

/** Exporta movimientos a CSV (mismas columnas que la web) y abre la hoja de compartir de iOS. */
export async function shareTransactionsCsv(txs: Transaction[], ctx: { accountById: Map<string, Account>; categoryById: Map<string, Category>; t: Translator }): Promise<void> {
  const { t } = ctx;
  const rows = transactionsToRows(txs, {
    accountById: ctx.accountById,
    categoryById: ctx.categoryById,
    typeLabel: (k) => t(`type.${k}`),
    headers: [t("tx.date"), t("type.label"), t("tx.amount"), t("tx.account"), t("tx.toAccount"), t("tx.category"), t("tx.description"), t("tags.label"), t("export.currency")],
  });
  const d = new Date();
  const file = new File(Paths.cache, `monify-movimientos-${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}.csv`);
  if (file.exists) file.delete();
  file.write(toCsv(rows));
  await Sharing.shareAsync(file.uri, { mimeType: "text/csv", UTI: "public.comma-separated-values-text", dialogTitle: t("export.button") });
}
