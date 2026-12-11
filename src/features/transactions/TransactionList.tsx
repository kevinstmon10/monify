"use client";

import DeleteOutlineRounded from "@mui/icons-material/DeleteOutlineRounded";
import ReceiptLongRounded from "@mui/icons-material/ReceiptLongRounded";
import RepeatRounded from "@mui/icons-material/RepeatRounded";
import SavingsRounded from "@mui/icons-material/SavingsRounded";
import Box from "@mui/material/Box";
import Divider from "@mui/material/Divider";
import IconButton from "@mui/material/IconButton";
import List from "@mui/material/List";
import ListItem from "@mui/material/ListItem";
import ListItemButton from "@mui/material/ListItemButton";
import ListSubheader from "@mui/material/ListSubheader";
import Tooltip from "@mui/material/Tooltip";
import Typography from "@mui/material/Typography";
import { Fragment, useState } from "react";
import { deleteTransaction } from "@core/services/finance";
import GroupRounded from "@mui/icons-material/GroupRounded";
import type { Transaction } from "@core/types/finance";
import { startOfDay } from "@core/utils/dates";
import { categoryPath } from "@core/utils/categories";
import { CategoryAvatar } from "@/components/ui/CategoryAvatar";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { useFinance } from "@/features/data/FinanceDataProvider";
import { usePreferences } from "@/features/preferences/PreferencesProvider";
import { firestore } from "@/lib/firebase/client";
import { capitalize } from "@/lib/text";
import { useTransactionDialog } from "./TransactionDialogProvider";

/** Lista de movimientos. Clic en una fila para editar. `groupByDay` añade cabeceras por fecha. */
export function TransactionList({ items, groupByDay }: { items: Transaction[]; groupByDay?: boolean }) {
  const { t, locale } = usePreferences();
  const { uid, categoryById, accountById, money } = useFinance();
  // En cuentas compartidas la categoría puede ser de la otra persona: se usa la copia guardada.
  const catOf = (tx: Transaction) =>
    categoryById.get(tx.categoryId ?? "") ??
    (tx.categoryName ? { name: tx.categoryName, icon: tx.categoryIcon ?? "", color: tx.categoryColor ?? "#64748B" } : undefined);
  const accName = (id: string | undefined, copy?: string) => accountById.get(id ?? "")?.name ?? copy ?? "—";
  const { openEdit } = useTransactionDialog();
  const [toDelete, setToDelete] = useState<Transaction | null>(null);

  const dayFmt = new Intl.DateTimeFormat(locale, { weekday: "long", day: "numeric", month: "long" });
  const shortFmt = new Intl.DateTimeFormat(locale, { day: "numeric", month: "short" });

  const titleOf = (tx: Transaction) => {
    if (tx.note) return tx.note;
    if (tx.type === "transfer") return t("type.transfer");
    return catOf(tx)?.name ?? t(`type.${tx.type}`);
  };

  const categoryLabel = (tx: Transaction) => {
    const c = categoryById.get(tx.categoryId ?? "");
    return c ? categoryPath(c, categoryById) : (tx.categoryName ?? t("common.noCategory"));
  };

  const subtitleOf = (tx: Transaction) => {
    const acc = accName(tx.accountId, tx.accountName);
    const parts =
      tx.type === "transfer"
        ? [t("tx.transferTo", { from: acc, to: accName(tx.toAccountId, tx.toAccountName) })]
        : [categoryLabel(tx), acc];
    if (tx.sharedId && tx.createdBy && tx.createdBy !== uid && tx.createdByName) parts.push(t("shared.by", { name: tx.createdByName }));
    if (!groupByDay) parts.push(shortFmt.format(tx.date));
    if (tx.tags?.length) parts.push(tx.tags.map((tg) => `#${tg}`).join(" "));
    return parts.join(" · ");
  };

  let lastDay = -1;
  return (
    <>
      <List disablePadding>
        {items.map((tx, i) => {
          const day = startOfDay(tx.date);
          const header = groupByDay && day !== lastDay;
          lastDay = day;
          const sign = tx.type === "income" ? "+" : tx.type === "expense" ? "−" : "";
          const color = tx.type === "income" ? "success.main" : "text.primary";
          return (
            <Fragment key={tx.id}>
              {header ? (
                <ListSubheader
                  disableSticky
                  sx={{ bgcolor: "transparent", lineHeight: "40px", px: 3, mt: i ? 1 : 0 }}
                >
                  {capitalize(dayFmt.format(tx.date))}
                </ListSubheader>
              ) : (
                i > 0 && <Divider component="li" sx={{ mx: 3 }} />
              )}
              <ListItem
                disablePadding
                secondaryAction={
                  <Tooltip title={t("common.delete")}>
                    <IconButton
                      edge="end"
                      aria-label={`${t("common.delete")}: ${titleOf(tx)}`}
                      onClick={() => setToDelete(tx)}
                      sx={{ color: "text.secondary" }}
                    >
                      <DeleteOutlineRounded fontSize="small" />
                    </IconButton>
                  </Tooltip>
                }
              >
                <ListItemButton onClick={() => openEdit(tx)} sx={{ px: 3, py: 1.25, gap: 2, pr: "72px !important" }}>
                  <CategoryAvatar category={catOf(tx)} transfer={tx.type === "transfer"} />
                  <Box sx={{ flex: 1, minWidth: 0 }}>
                    <Typography noWrap sx={{ fontWeight: 500, display: "flex", alignItems: "center", gap: 0.75 }}>
                      {titleOf(tx)}
                      {tx.savingsRuleId && (
                        <SavingsRounded aria-label={t("savings.badge")} sx={{ fontSize: 16, color: "text.secondary" }} />
                      )}
                      {tx.sharedId && <GroupRounded aria-label={t("shared.badge")} sx={{ fontSize: 16, color: "text.secondary" }} />}
                      {tx.hasReceipt && (
                        <ReceiptLongRounded aria-label={t("receipt.badge")} sx={{ fontSize: 16, color: "text.secondary" }} />
                      )}
                      {tx.recurringId && (
                        <RepeatRounded aria-label={t("tx.recurringBadge")} sx={{ fontSize: 16, color: "text.secondary" }} />
                      )}
                    </Typography>
                    <Typography variant="body2" color="text.secondary" noWrap>
                      {subtitleOf(tx)}
                    </Typography>
                  </Box>
                  <Typography sx={{ fontWeight: 500, color, whiteSpace: "nowrap" }}>
                    {sign}
                    {money(tx.amount)}
                  </Typography>
                </ListItemButton>
              </ListItem>
            </Fragment>
          );
        })}
      </List>
      <ConfirmDialog
        open={Boolean(toDelete)}
        title={t("common.delete")}
        message={t("common.confirmDelete", { name: toDelete ? titleOf(toDelete) : "" })}
        onConfirm={() => deleteTransaction(firestore(), uid, toDelete!)}
        onClose={() => setToDelete(null)}
      />
    </>
  );
}
