"use client";

import AddRounded from "@mui/icons-material/AddRounded";
import Fab from "@mui/material/Fab";
import { useT } from "@/features/preferences/PreferencesProvider";
import { useTransactionDialog } from "./TransactionDialogProvider";

/** Botón flotante de "Nuevo movimiento" en el celular, al alcance del pulgar. */
export function QuickAddFab() {
  const t = useT();
  const { openNew } = useTransactionDialog();
  return (
    <Fab
      color="primary"
      aria-label={t("tx.new")}
      onClick={() => openNew()}
      sx={{
        display: { xs: "inline-flex", md: "none" },
        position: "fixed",
        right: 20,
        bottom: "calc(20px + env(safe-area-inset-bottom))",
        zIndex: (theme) => theme.zIndex.speedDial,
        width: 60,
        height: 60,
      }}
    >
      <AddRounded sx={{ fontSize: 30 }} />
    </Fab>
  );
}
