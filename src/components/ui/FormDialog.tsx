"use client";

import CloseRounded from "@mui/icons-material/CloseRounded";
import Alert from "@mui/material/Alert";
import Button from "@mui/material/Button";
import Dialog from "@mui/material/Dialog";
import DialogActions from "@mui/material/DialogActions";
import DialogContent from "@mui/material/DialogContent";
import DialogTitle from "@mui/material/DialogTitle";
import IconButton from "@mui/material/IconButton";
import useMediaQuery from "@mui/material/useMediaQuery";
import { useTheme } from "@mui/material/styles";
import { useId } from "react";
import { useT } from "@/features/preferences/PreferencesProvider";

/** Modal de formulario estándar: título, cerrar, contenido, error y Cancelar/Guardar. En móvil, pantalla completa. */
export function FormDialog({
  open,
  title,
  saving,
  error,
  onClose,
  onSubmit,
  onExited,
  extraActions,
  maxWidth = "xs",
  submitLabel,
  children,
}: {
  open: boolean;
  title: string;
  saving: boolean;
  error?: string | null;
  onClose: () => void;
  onSubmit: () => void;
  onExited?: () => void;
  extraActions?: React.ReactNode;
  maxWidth?: "xs" | "sm" | "md";
  /** Texto del botón principal (por defecto "Guardar"). */
  submitLabel?: string;
  children: React.ReactNode;
}) {
  const t = useT();
  const theme = useTheme();
  const fullScreen = useMediaQuery(theme.breakpoints.down("sm"));
  const titleId = useId();
  const close = () => !saving && onClose();

  return (
    <Dialog
      open={open}
      onClose={close}
      fullScreen={fullScreen}
      fullWidth
      maxWidth={maxWidth}
      aria-labelledby={titleId}
      slotProps={{
        paper: {
          component: "form",
          noValidate: true,
          variant: "outlined",
          onSubmit: (e: React.FormEvent) => {
            e.preventDefault();
            onSubmit();
          },
        } as object,
        transition: { onExited },
      }}
    >
      <DialogTitle id={titleId} sx={{ pr: 7 }}>
        {title}
      </DialogTitle>
      <IconButton
        aria-label={t("common.close")}
        onClick={close}
        sx={{ position: "absolute", right: 8, top: 8, color: "text.secondary" }}
      >
        <CloseRounded />
      </IconButton>
      <DialogContent sx={{ pt: "8px !important" }}>
        {children}
        {error && (
          <Alert severity="error" variant="outlined" sx={{ mt: 2.5 }}>
            {error}
          </Alert>
        )}
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 3 }}>
        {extraActions}
        <Button onClick={close} disabled={saving} color="inherit" sx={{ ml: "auto" }}>
          {t("common.cancel")}
        </Button>
        <Button type="submit" variant="contained" disabled={saving}>
          {saving ? t("common.saving") : (submitLabel ?? t("common.save"))}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
