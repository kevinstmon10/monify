"use client";

import AddAPhotoRounded from "@mui/icons-material/AddAPhotoRounded";
import CloseRounded from "@mui/icons-material/CloseRounded";
import DeleteOutlineRounded from "@mui/icons-material/DeleteOutlineRounded";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import CircularProgress from "@mui/material/CircularProgress";
import Dialog from "@mui/material/Dialog";
import IconButton from "@mui/material/IconButton";
import Typography from "@mui/material/Typography";
import { useEffect, useRef, useState } from "react";
import { getReceipt } from "@core/services/finance";
import { useFinance } from "@/features/data/FinanceDataProvider";
import { useT } from "@/features/preferences/PreferencesProvider";
import { firestore } from "@/lib/firebase/client";
import { compressImage } from "@/lib/image";

/** Cambio pendiente de la foto: se aplica al guardar el movimiento. */
export type ReceiptChange = { kind: "keep" } | { kind: "new"; dataUrl: string } | { kind: "remove" };

/** Foto del ticket: tomar o elegir, ver en grande y quitar. */
export function ReceiptField({
  txId,
  sharedId,
  hasReceipt,
  value,
  onChange,
}: {
  txId?: string;
  sharedId?: string;
  hasReceipt?: boolean;
  value: ReceiptChange;
  onChange: (v: ReceiptChange) => void;
}) {
  const t = useT();
  const { uid } = useFinance();
  const fileRef = useRef<HTMLInputElement>(null);
  const [stored, setStored] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [zoom, setZoom] = useState(false);

  useEffect(() => {
    setStored(null);
    if (!txId || !hasReceipt) return;
    let alive = true;
    setBusy(true);
    getReceipt(firestore(), uid, txId, sharedId)
      .then((d) => alive && setStored(d))
      .catch((e) => console.error(e))
      .finally(() => alive && setBusy(false));
    return () => {
      alive = false;
    };
  }, [txId, sharedId, hasReceipt, uid]);

  const shown = value.kind === "new" ? value.dataUrl : value.kind === "remove" ? null : stored;

  async function pick(f: File) {
    setError(null);
    setBusy(true);
    try {
      onChange({ kind: "new", dataUrl: await compressImage(f) });
    } catch (e) {
      console.error(e);
      setError(t("receipt.error"));
    } finally {
      setBusy(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  return (
    <Box sx={{ mt: 2.5 }}>
      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        hidden
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) void pick(f);
        }}
      />
      {shown ? (
        <Box sx={{ display: "flex", alignItems: "center", gap: 1.5 }}>
          <Box
            component="button"
            type="button"
            onClick={() => setZoom(true)}
            aria-label={t("receipt.view")}
            sx={{ p: 0, border: 1, borderColor: "divider", borderRadius: 2, overflow: "hidden", cursor: "zoom-in", width: 64, height: 64, flexShrink: 0, bgcolor: "background.default" }}
          >
            <Box component="img" src={shown} alt="" sx={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />
          </Box>
          <Box sx={{ flex: 1, minWidth: 0 }}>
            <Typography variant="body2" sx={{ fontWeight: 500 }}>
              {t("receipt.attached")}
            </Typography>
            <Box sx={{ display: "flex", gap: 0.5, flexWrap: "wrap" }}>
              <Button size="small" onClick={() => fileRef.current?.click()} disabled={busy}>
                {t("receipt.replace")}
              </Button>
              <Button size="small" color="error" startIcon={<DeleteOutlineRounded />} onClick={() => onChange({ kind: "remove" })} disabled={busy}>
                {t("receipt.remove")}
              </Button>
            </Box>
          </Box>
        </Box>
      ) : (
        <Button
          variant="outlined"
          color="inherit"
          startIcon={busy ? <CircularProgress size={16} /> : <AddAPhotoRounded />}
          onClick={() => fileRef.current?.click()}
          disabled={busy}
          sx={{ borderColor: "divider" }}
        >
          {busy ? t("receipt.processing") : t("receipt.add")}
        </Button>
      )}
      {error && (
        <Typography variant="caption" color="error" component="p" sx={{ mt: 0.75 }}>
          {error}
        </Typography>
      )}
      <Dialog open={zoom && Boolean(shown)} onClose={() => setZoom(false)} maxWidth="md">
        <IconButton aria-label={t("common.close")} onClick={() => setZoom(false)} sx={{ position: "absolute", right: 8, top: 8, bgcolor: "background.paper", "&:hover": { bgcolor: "background.paper" } }}>
          <CloseRounded />
        </IconButton>
        {shown && <Box component="img" src={shown} alt={t("receipt.badge")} sx={{ display: "block", maxWidth: "100%", maxHeight: "85vh" }} />}
      </Dialog>
    </Box>
  );
}
