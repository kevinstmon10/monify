"use client";

import AddRounded from "@mui/icons-material/AddRounded";
import DeleteOutlineRounded from "@mui/icons-material/DeleteOutlineRounded";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Card from "@mui/material/Card";
import Divider from "@mui/material/Divider";
import IconButton from "@mui/material/IconButton";
import List from "@mui/material/List";
import ListItem from "@mui/material/ListItem";
import ListItemButton from "@mui/material/ListItemButton";
import MenuItem from "@mui/material/MenuItem";
import Switch from "@mui/material/Switch";
import TextField from "@mui/material/TextField";
import Tooltip from "@mui/material/Tooltip";
import Typography from "@mui/material/Typography";
import { Fragment, useMemo, useState } from "react";
import { DEFAULT_ACCOUNT_ID } from "@core/defaults";
import { recurringRepo } from "@core/services/finance";
import type { Frequency, RecurringRule } from "@core/types/finance";
import { addMonths, fromDateInput, toDateInput } from "@core/utils/dates";
import { amountInput } from "@core/utils/money";
import { detectSubscriptions, type Subscription } from "@core/utils/subscriptions";
import { CategoryAvatar } from "@/components/ui/CategoryAvatar";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { EmptyState } from "@/components/ui/EmptyState";
import { FormDialog } from "@/components/ui/FormDialog";
import { PageHeader } from "@/components/ui/PageHeader";
import { useFinance } from "@/features/data/FinanceDataProvider";
import { usePreferences } from "@/features/preferences/PreferencesProvider";
import {
  draftFrom,
  draftToData,
  emptyDraft,
  MovementFields,
  validateDraft,
  type MovementDraft,
  type MovementErrors,
} from "@/features/transactions/MovementFields";
import { saveErrorMessage } from "@/lib/errors";
import { firestore } from "@/lib/firebase/client";

const FREQUENCIES: Frequency[] = ["weekly", "monthly", "yearly"];

export default function RecurringPage() {
  const { t, locale } = usePreferences();
  const { uid, recurring, accounts, accountById, categoryById, money, numLocale, transactions } = useFinance();
  // Cargos mensuales del historial que todavía no son recurrentes (o que subieron de precio).
  const subs = useMemo(() => detectSubscriptions(transactions, recurring).filter((s) => !s.tracked || s.increased), [transactions, recurring]);
  const dateFmt = new Intl.DateTimeFormat(locale, { day: "numeric", month: "short", year: "numeric" });

  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<RecurringRule | null>(null);
  const [draft, setDraft] = useState<MovementDraft>(emptyDraft());
  const [frequency, setFrequency] = useState<Frequency>("monthly");
  const [nextRun, setNextRun] = useState(toDateInput(Date.now()));
  const [errors, setErrors] = useState<MovementErrors>({});
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [toDelete, setToDelete] = useState<RecurringRule | null>(null);

  const titleOf = (r: RecurringRule) =>
    r.note ||
    (r.type === "transfer" ? t("type.transfer") : (categoryById.get(r.categoryId ?? "")?.name ?? t(`type.${r.type}`)));

  const defaultAccount = () => accounts.find((a) => a.id === DEFAULT_ACCOUNT_ID && !a.archived)?.id ?? accounts.find((a) => !a.archived && !a.sharedId)?.id ?? "";
  function openNew() {
    const acc = defaultAccount();
    setEditing(null);
    setDraft(emptyDraft(acc));
    setFrequency("monthly");
    setNextRun(toDateInput(addMonths(Date.now(), 1)));
    setOpen(true);
  }
  function openFromSubscription(s: Subscription) {
    openNew();
    setDraft({
      ...emptyDraft(accounts.some((a) => a.id === s.accountId && !a.archived && !a.sharedId) ? s.accountId : defaultAccount()),
      amount: amountInput(s.amount, numLocale),
      note: s.note,
      categoryId: s.categoryId && categoryById.get(s.categoryId)?.kind === "expense" ? s.categoryId : "",
    });
    setNextRun(toDateInput(s.nextDate));
  }
  function openEdit(r: RecurringRule) {
    setEditing(r);
    setDraft(draftFrom(r, numLocale));
    setFrequency(r.frequency);
    setNextRun(toDateInput(r.nextRun));
    setOpen(true);
  }

  async function submit() {
    setError(null);
    const { errors: errs, minor } = validateDraft(draft, t, numLocale);
    setErrors(errs);
    if (Object.keys(errs).length || minor === undefined) return;
    setSaving(true);
    try {
      const run = fromDateInput(nextRun);
      // El día elegido es el ancla: un cargo del 31 vuelve al 31 tras febrero.
      const data = { ...draftToData(draft, minor), frequency, nextRun: run, anchorDay: new Date(run).getDate() };
      if (editing) {
        await recurringRepo.update(firestore(), uid, editing.id, {
          ...data,
          toAccountId: data.toAccountId ?? null,
          categoryId: data.categoryId ?? null,
          note: data.note ?? null,
          // La web no edita la moneda: si cambió el monto, el original en otra moneda ya no aplica.
          ...(editing.original && minor !== editing.amount ? { original: null } : {}),
        });
      } else {
        await recurringRepo.create(firestore(), uid, { ...data, active: true });
      }
      setOpen(false);
    } catch (e) {
      console.error(e);
      setError(saveErrorMessage(e, t));
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <PageHeader
        title={t("nav.recurring")}
        actions={
          <Button variant="contained" startIcon={<AddRounded />} onClick={openNew}>
            {t("recurring.new")}
          </Button>
        }
      />

      <Card>
        {recurring.length === 0 ? (
          <EmptyState title={t("recurring.emptyTitle")} description={t("recurring.emptyDesc")} />
        ) : (
          <List disablePadding>
            {recurring.map((r, i) => {
              const sign = r.type === "income" ? "+" : r.type === "expense" ? "−" : "";
              const acc = accountById.get(r.accountId)?.name ?? "—";
              return (
                <Fragment key={r.id}>
                  {i > 0 && <Divider component="li" sx={{ mx: 3 }} />}
                  <ListItem
                    disablePadding
                    secondaryAction={
                      <Box sx={{ display: "flex", alignItems: "center" }}>
                        <Tooltip title={r.active ? t("recurring.pause") : t("recurring.resume")}>
                          <Switch
                            checked={r.active}
                            onChange={(e) => void recurringRepo.update(firestore(), uid, r.id, { active: e.target.checked })}
                            slotProps={{ input: { "aria-label": `${r.active ? t("recurring.pause") : t("recurring.resume")}: ${titleOf(r)}` } }}
                          />
                        </Tooltip>
                        <Tooltip title={t("common.delete")}>
                          <IconButton
                            edge="end"
                            aria-label={`${t("common.delete")}: ${titleOf(r)}`}
                            onClick={() => setToDelete(r)}
                            sx={{ color: "text.secondary" }}
                          >
                            <DeleteOutlineRounded fontSize="small" />
                          </IconButton>
                        </Tooltip>
                      </Box>
                    }
                  >
                    <ListItemButton
                      onClick={() => openEdit(r)}
                      sx={{ px: 3, py: 1.5, gap: 2, pr: "128px !important", opacity: r.active ? 1 : 0.55 }}
                    >
                      <CategoryAvatar category={categoryById.get(r.categoryId ?? "")} transfer={r.type === "transfer"} />
                      <Box sx={{ flex: 1, minWidth: 0 }}>
                        <Typography noWrap sx={{ fontWeight: 500 }}>
                          {titleOf(r)}
                        </Typography>
                        <Typography variant="body2" color="text.secondary" noWrap>
                          {[
                            t(`recurring.${r.frequency}`),
                            r.active ? t("recurring.next", { date: dateFmt.format(r.nextRun) }) : t("recurring.paused"),
                            acc,
                          ].join(" · ")}
                        </Typography>
                      </Box>
                      <Typography sx={{ fontWeight: 500, whiteSpace: "nowrap", color: r.type === "income" ? "success.main" : "text.primary" }}>
                        {sign}
                        {money(r.amount)}
                      </Typography>
                    </ListItemButton>
                  </ListItem>
                </Fragment>
              );
            })}
          </List>
        )}
      </Card>

      {subs.length > 0 && (
        <Card sx={{ mt: 3 }}>
          <Box sx={{ px: 3, pt: 2.5, pb: 1 }}>
            <Typography variant="h6">{t("subs.title")}</Typography>
            <Typography variant="body2" color="text.secondary">
              {t("subs.desc")}
            </Typography>
          </Box>
          <List disablePadding>
            {subs.map((s, i) => (
              <Fragment key={s.key}>
                {i > 0 && <Divider component="li" sx={{ mx: 3 }} />}
                <ListItem disablePadding>
                  <ListItemButton disabled={s.tracked} onClick={() => openFromSubscription(s)} sx={{ px: 3, py: 1.5, gap: 2 }}>
                    <CategoryAvatar category={categoryById.get(s.categoryId ?? "")} />
                    <Box sx={{ flex: 1, minWidth: 0 }}>
                      <Typography noWrap sx={{ fontWeight: 500 }}>
                        {s.note}
                      </Typography>
                      <Typography variant="body2" color={s.increased ? "error.main" : "text.secondary"} noWrap>
                        {[
                          s.increased ? t("subs.increased", { prev: money(s.previousAmount) }) : null,
                          t("subs.next", { date: dateFmt.format(s.nextDate), n: s.count }),
                          s.tracked ? t("subs.tracked") : t("subs.track"),
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                      </Typography>
                    </Box>
                    <Typography sx={{ fontWeight: 500, whiteSpace: "nowrap", color: s.increased ? "error.main" : "text.primary" }}>{money(s.amount)}</Typography>
                  </ListItemButton>
                </ListItem>
              </Fragment>
            ))}
          </List>
        </Card>
      )}

      <FormDialog
        open={open}
        title={editing ? t("recurring.edit") : t("recurring.new")}
        saving={saving}
        error={error}
        onClose={() => setOpen(false)}
        onSubmit={submit}
        onExited={() => { setErrors({}); setError(null); }}
      >
        <MovementFields value={draft} onChange={setDraft} errors={errors} autoFocus personalOnly />
        <Box sx={{ display: "grid", gap: 2, gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr" }, mt: 2.5 }}>
          <TextField select label={t("recurring.frequency")} value={frequency} onChange={(e) => setFrequency(e.target.value as Frequency)} size="medium">
            {FREQUENCIES.map((f) => (
              <MenuItem key={f} value={f}>
                {t(`recurring.${f}`)}
              </MenuItem>
            ))}
          </TextField>
          <TextField
            type="date"
            label={t("recurring.nextRun")}
            value={nextRun}
            onChange={(e) => e.target.value && setNextRun(e.target.value)}
            size="medium"
            slotProps={{ inputLabel: { shrink: true } }}
          />
        </Box>
        <Typography variant="body2" color="text.secondary" sx={{ mt: 1.5 }}>
          {t("recurring.help")}
        </Typography>
      </FormDialog>

      <ConfirmDialog
        open={Boolean(toDelete)}
        title={t("common.delete")}
        message={t("common.confirmDelete", { name: toDelete ? titleOf(toDelete) : "" })}
        onConfirm={() => recurringRepo.remove(firestore(), uid, toDelete!.id)}
        onClose={() => setToDelete(null)}
      />
    </>
  );
}
