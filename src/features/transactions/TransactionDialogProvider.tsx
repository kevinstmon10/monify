"use client";

import Autocomplete from "@mui/material/Autocomplete";
import Chip from "@mui/material/Chip";
import TextField from "@mui/material/TextField";
import { createContext, useCallback, useContext, useMemo, useState } from "react";
import { DEFAULT_ACCOUNT_ID } from "@core/defaults";
import { deleteReceipt, deleteTransaction, getReceipt, saveReceipt, transactionsRepo } from "@core/services/finance";
import { sharedTxRepo } from "@core/services/shared";
import type { Transaction, TransactionType } from "@core/types/finance";
import { fromDateInput, toDateInput } from "@core/utils/dates";
import { allTags, normalizeTag } from "@core/utils/filters";
import { FormDialog } from "@/components/ui/FormDialog";
import { useFinance } from "@/features/data/FinanceDataProvider";
import { useT } from "@/features/preferences/PreferencesProvider";
import { saveErrorMessage } from "@/lib/errors";
import { firestore } from "@/lib/firebase/client";
import {
  draftFrom,
  draftToData,
  emptyDraft,
  MovementFields,
  validateDraft,
  type MovementDraft,
  type MovementErrors,
} from "./MovementFields";
import { ReceiptField, type ReceiptChange } from "./ReceiptField";

interface Api {
  /** Abre el modal para crear. `preset` permite fijar tipo o cuenta (p. ej. "Transferir" desde Cuentas). */
  openNew: (preset?: { type?: TransactionType; accountId?: string; toAccountId?: string }) => void;
  openEdit: (tx: Transaction) => void;
}

const Ctx = createContext<Api | null>(null);

/** Un único modal de movimiento para toda la app, invocable desde cualquier pantalla. */
export function TransactionDialogProvider({ children }: { children: React.ReactNode }) {
  const t = useT();
  const { uid, accounts, transactions, currency, numLocale, accountById, categoryById, me } = useFinance();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Transaction | null>(null);
  const [draft, setDraft] = useState<MovementDraft>(emptyDraft());
  const [date, setDate] = useState(toDateInput(Date.now()));
  const [tags, setTags] = useState<string[]>([]);
  const [receipt, setReceipt] = useState<ReceiptChange>({ kind: "keep" });
  const knownTags = useMemo(() => allTags(transactions), [transactions]);
  const [errors, setErrors] = useState<MovementErrors>({});
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // Cuenta del último movimiento capturado a mano (no los automáticos); si no, la predeterminada.
  const defaultAccount = useCallback(() => {
    const active = new Set(accounts.filter((a) => !a.archived).map((a) => a.id));
    let last: Transaction | undefined;
    for (const tx of transactions) {
      if (tx.recurringId || tx.savingsRuleId || !active.has(tx.accountId)) continue;
      if (!last || tx.createdAt > last.createdAt) last = tx;
    }
    return (
      last?.accountId ??
      accounts.find((a) => a.id === DEFAULT_ACCOUNT_ID && !a.archived)?.id ??
      accounts.find((a) => !a.archived)?.id ??
      ""
    );
  }, [accounts, transactions]);

  const openNew = useCallback<Api["openNew"]>(
    (preset) => {
      setEditing(null);
      const d = emptyDraft(preset?.accountId ?? defaultAccount(), preset?.type);
      if (preset?.toAccountId) {
        d.toAccountId = preset.toAccountId;
        // Pagar una tarjeta: el origen no puede ser la misma cuenta.
        if (d.accountId === preset.toAccountId) d.accountId = accounts.find((a) => !a.archived && a.id !== preset.toAccountId)?.id ?? "";
      }
      setDraft(d);
      setDate(toDateInput(Date.now()));
      setTags([]);
      setReceipt({ kind: "keep" });
      setOpen(true);
    },
    [defaultAccount, accounts],
  );

  const openEdit = useCallback((tx: Transaction) => {
    setEditing(tx);
    setDraft(draftFrom(tx, numLocale));
    setDate(toDateInput(tx.date));
    setTags(tx.tags ?? []);
    setReceipt({ kind: "keep" });
    setOpen(true);
  }, []);

  async function submit() {
    setError(null);
    const { errors: errs, minor } = validateDraft(draft, t, numLocale);
    setErrors(errs);
    if (Object.keys(errs).length || minor === undefined) return;

    setSaving(true);
    try {
      const cleanTags = [...new Set(tags.map(normalizeTag).filter(Boolean))].slice(0, 10);
      const data = { ...draftToData(draft, minor), date: fromDateInput(date), tags: cleanTags.length ? cleanTags : undefined };
      const db = firestore();

      // Si toca una cuenta compartida, el movimiento vive en esa cuenta (así lo ven todos sus miembros).
      const src = accountById.get(data.accountId);
      const dst = data.toAccountId ? accountById.get(data.toAccountId) : undefined;
      if (src?.sharedId && dst?.sharedId && src.sharedId !== dst.sharedId) {
        setError(t("shared.twoShared"));
        return;
      }
      const sharedId = src?.sharedId ?? dst?.sharedId;
      const cat = data.categoryId ? categoryById.get(data.categoryId) : undefined;
      // Copia de nombres para que la otra persona los vea aunque no tenga mis cuentas o categorías.
      const sharedExtras = sharedId
        ? {
            createdBy: editing?.sharedId ? (editing.createdBy ?? me.uid) : me.uid,
            createdByName: editing?.sharedId ? (editing.createdByName ?? me.name) : me.name,
            accountName: src?.name,
            toAccountName: dst?.name,
            categoryName: cat?.name,
            categoryIcon: cat?.icon,
            categoryColor: cat?.color,
          }
        : {};
      const repoFor = (sid?: string) => (sid ? { repo: sharedTxRepo, owner: sid } : { repo: transactionsRepo, owner: uid });

      let txId: string;
      if (editing && editing.sharedId === sharedId) {
        const { repo, owner } = repoFor(sharedId);
        const clear = sharedId
          ? Object.fromEntries(Object.entries(sharedExtras).map(([k, v]) => [k, v ?? null]))
          : {};
        await repo.update(db, owner, editing.id, {
          ...data,
          ...clear,
          // Al quitar un campo opcional hay que borrarlo explícitamente.
          toAccountId: data.toAccountId ?? null,
          categoryId: data.categoryId ?? null,
          note: data.note ?? null,
          tags: data.tags ?? null,
        });
        txId = editing.id;
      } else {
        const { repo, owner } = repoFor(sharedId);
        txId = await repo.create(db, owner, { ...data, ...sharedExtras, currency: editing?.currency ?? currency });
        if (editing) {
          // Cambió de lugar (personal ↔ compartida): se mueve la foto y se borra el original.
          if (editing.hasReceipt && receipt.kind === "keep") {
            const old = await getReceipt(db, uid, editing.id, editing.sharedId);
            if (old) await saveReceipt(db, uid, txId, old, sharedId);
          }
          await deleteTransaction(db, uid, editing);
        }
      }
      if (receipt.kind === "new") await saveReceipt(db, uid, txId, receipt.dataUrl, sharedId);
      else if (receipt.kind === "remove" && editing?.hasReceipt && txId === editing.id) await deleteReceipt(db, uid, txId, sharedId);
      setOpen(false);
    } catch (e) {
      console.error(e);
      setError(saveErrorMessage(e, t));
    } finally {
      setSaving(false);
    }
  }

  const api = useMemo(() => ({ openNew, openEdit }), [openNew, openEdit]);

  return (
    <Ctx.Provider value={api}>
      {children}
      <FormDialog
        open={open}
        title={editing ? t("tx.edit") : t("tx.new")}
        saving={saving}
        error={error}
        onClose={() => setOpen(false)}
        onSubmit={submit}
        onExited={() => {
          setErrors({});
          setError(null);
        }}
      >
        <MovementFields value={draft} onChange={setDraft} errors={errors} autoFocus quickPicks={!editing} />
        <TextField
          type="date"
          label={t("tx.date")}
          value={date}
          onChange={(e) => e.target.value && setDate(e.target.value)}
          fullWidth
          size="medium"
          sx={{ mt: 2.5 }}
          slotProps={{ inputLabel: { shrink: true }, htmlInput: { max: toDateInput(Date.now()) } }}
        />
        <Autocomplete
          multiple
          freeSolo
          options={knownTags}
          value={tags}
          onChange={(_, v) => setTags([...new Set(v.map((x) => normalizeTag(String(x))).filter(Boolean))])}
          filterSelectedOptions
          autoSelect
          renderValue={(value, getItemProps) =>
            value.map((option, index) => {
              const { key, ...props } = getItemProps({ index });
              return <Chip key={key} label={`#${option}`} size="small" {...props} />;
            })
          }
          renderOption={(props, option) => {
            const { key, ...rest } = props;
            return (
              <li key={key} {...rest}>
                #{option}
              </li>
            );
          }}
          renderInput={(params) => (
            <TextField {...params} label={t("tags.label")} placeholder={tags.length ? "" : t("tags.placeholder")} helperText={t("tags.help")} />
          )}
          sx={{ mt: 2.5 }}
        />
        <ReceiptField txId={editing?.id} sharedId={editing?.sharedId} hasReceipt={editing?.hasReceipt} value={receipt} onChange={setReceipt} />
      </FormDialog>
    </Ctx.Provider>
  );
}

export function useTransactionDialog(): Api {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useTransactionDialog debe usarse dentro de <TransactionDialogProvider>");
  return ctx;
}
