"use client";

import CheckRounded from "@mui/icons-material/CheckRounded";
import DoNotDisturbOnOutlined from "@mui/icons-material/DoNotDisturbOnOutlined";
import EastRounded from "@mui/icons-material/EastRounded";
import MoreHorizRounded from "@mui/icons-material/MoreHorizRounded";
import SavingsOutlined from "@mui/icons-material/SavingsOutlined";
import ScheduleRounded from "@mui/icons-material/ScheduleRounded";
import WarningAmberRounded from "@mui/icons-material/WarningAmberRounded";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Card from "@mui/material/Card";
import Divider from "@mui/material/Divider";
import IconButton from "@mui/material/IconButton";
import ListItemIcon from "@mui/material/ListItemIcon";
import ListItemText from "@mui/material/ListItemText";
import Menu from "@mui/material/Menu";
import MenuItem from "@mui/material/MenuItem";
import Snackbar from "@mui/material/Snackbar";
import Typography from "@mui/material/Typography";
import { useMemo, useState } from "react";
import {
  acceptPendingSaving,
  restorePendingSaving,
  skipPendingSaving,
  snoozePendingSaving,
} from "@core/services/finance";
import type { PendingSaving, SavingsRule } from "@core/types/finance";
import { visiblePending } from "@core/utils/savings";
import { useFinance } from "@/features/data/FinanceDataProvider";
import { usePreferences } from "@/features/preferences/PreferencesProvider";
import { saveErrorMessage } from "@/lib/errors";
import { firestore } from "@/lib/firebase/client";

const DAY = 86_400_000;
const SNOOZE_DAYS = [1, 3, 7] as const;
/** Cuántos se muestran antes de "Ver todos". */
const COLLAPSED = 3;
/** Botones de 44 px de alto: objetivo táctil cómodo en iPhone. */
const TOUCH = 44;

type Entry = { rule: SavingsRule; item: PendingSaving };
type Toast = { ok: boolean; text: string; undo?: Entry };

/** Mañana (o en n días) a las 8:00, hora local. */
function snoozeUntil(days: number): number {
  const d = new Date(Date.now() + days * DAY);
  d.setHours(8, 0, 0, 0);
  return d.getTime();
}

/** Tinte suave de un color de la paleta (funciona en claro y oscuro). */
const tint = (color: "primary" | "warning", opacity: number) => `rgba(var(--mui-palette-${color}-mainChannel) / ${opacity})`;

/**
 * Alertas del Resumen: apartados de ahorro que esperan confirmación.
 * Una acción principal por fila ("Guardar"); posponer y omitir quedan en el menú "Más".
 */
export function SavingsAlerts() {
  const { t, locale } = usePreferences();
  const { uid, savings, accountById, money, currency } = useFinance();
  const dayFmt = new Intl.DateTimeFormat(locale, { day: "numeric" });
  const monthFmt = new Intl.DateTimeFormat(locale, { month: "short" });
  const dateFmt = new Intl.DateTimeFormat(locale, { day: "numeric", month: "short" });

  const [busy, setBusy] = useState<Set<string>>(new Set());
  const [menu, setMenu] = useState<{ anchor: HTMLElement; entry: Entry } | null>(null);
  const [toast, setToast] = useState<Toast | null>(null);
  const [expanded, setExpanded] = useState(false);

  const entries = useMemo<Entry[]>(
    () =>
      savings
        .flatMap((rule) => visiblePending(rule).map((item) => ({ rule, item })))
        .sort((a, b) => a.item.date - b.item.date),
    [savings],
  );
  const total = entries.reduce((s, e) => s + e.item.amount, 0);
  const shown = expanded ? entries : entries.slice(0, COLLAPSED);

  const setItemBusy = (ids: string[], on: boolean) =>
    setBusy((prev) => {
      const next = new Set(prev);
      ids.forEach((id) => (on ? next.add(id) : next.delete(id)));
      return next;
    });

  async function run(ids: string[], action: () => Promise<unknown>, done: Toast) {
    setItemBusy(ids, true);
    try {
      await action();
      setToast(done);
    } catch (e) {
      console.error(e);
      setToast({ ok: false, text: saveErrorMessage(e, t) });
    } finally {
      setItemBusy(ids, false);
    }
  }

  const acceptOne = ({ rule, item }: Entry) =>
    acceptPendingSaving(firestore(), uid, rule.id, item.id, currency, t("savings.autoNote", { name: rule.name }));

  const accept = (e: Entry) => run([e.item.id], () => acceptOne(e), { ok: true, text: t("alerts.accepted", { amount: money(e.item.amount) }) });

  const acceptAll = () =>
    run(
      entries.map((e) => e.item.id),
      async () => {
        for (const e of entries) await acceptOne(e);
      },
      { ok: true, text: t("alerts.acceptedAll", { amount: money(total) }) },
    );

  const snackbar = (
    <Snackbar open={Boolean(toast)} autoHideDuration={toast?.undo ? 6000 : 4000} onClose={() => setToast(null)}>
      <Alert
        severity={toast?.ok ? "success" : "error"}
        variant="filled"
        onClose={() => setToast(null)}
        action={
          toast?.undo ? (
            <Button
              color="inherit"
              size="small"
              onClick={() => {
                const { rule, item } = toast.undo!;
                setToast(null);
                void restorePendingSaving(firestore(), uid, rule.id, item);
              }}
            >
              {t("alerts.undo")}
            </Button>
          ) : undefined
        }
      >
        {toast?.text}
      </Alert>
    </Snackbar>
  );

  // El aviso sigue visible aunque se haya resuelto el último pendiente.
  if (!entries.length) return snackbar;

  return (
    <>
      <Card component="section" aria-labelledby="savings-alerts-title" sx={{ mb: 2, overflow: "hidden" }}>
        {/* Encabezado: qué falta y cuánto suma. */}
        <Box
          sx={{
            px: { xs: 2, sm: 3 },
            py: 2,
            display: "flex",
            alignItems: "center",
            gap: 1.5,
            flexWrap: "wrap",
            bgcolor: tint("primary", 0.06),
          }}
        >
          <Box
            sx={{
              width: 40,
              height: 40,
              borderRadius: "50%",
              display: "grid",
              placeItems: "center",
              bgcolor: tint("primary", 0.14),
              color: "primary.main",
              flexShrink: 0,
            }}
          >
            <SavingsOutlined aria-hidden />
          </Box>
          <Box sx={{ flex: "1 1 180px", minWidth: 0 }}>
            <Typography id="savings-alerts-title" component="h2" sx={{ fontWeight: 600, lineHeight: 1.3 }}>
              {t("alerts.heading", { count: entries.length })}
            </Typography>
            <Typography variant="body2" color="text.secondary">
              {t("alerts.subheading", { amount: money(total) })}
            </Typography>
          </Box>
          {entries.length > 1 && (
            <Button
              variant="outlined"
              startIcon={<CheckRounded />}
              onClick={acceptAll}
              disabled={busy.size > 0}
              sx={{ minHeight: TOUCH, flexShrink: 0 }}
            >
              {t("alerts.acceptAll")}
            </Button>
          )}
        </Box>

        <Box component="ul" sx={{ listStyle: "none", m: 0, p: 0 }}>
          {shown.map((entry) => {
            const { rule, item } = entry;
            const from = accountById.get(item.fromAccountId)?.name ?? "—";
            const to = accountById.get(rule.accountId)?.name ?? "—";
            const late = item.date < Date.now() - DAY;
            const isBusy = busy.has(item.id);
            return (
              <Box component="li" key={item.id}>
                <Divider />
                <Box
                  sx={{
                    px: { xs: 2, sm: 3 },
                    py: 1.75,
                    display: "grid",
                    gridTemplateColumns: { xs: "auto 1fr", sm: "auto 1fr auto" },
                    columnGap: 2,
                    rowGap: 1.5,
                    alignItems: "center",
                    opacity: isBusy ? 0.6 : 1,
                    transition: "opacity 150ms ease-out",
                  }}
                >
                  {/* Fecha tipo calendario; en atrasados, tono de aviso + icono + texto. */}
                  <Box
                    sx={{
                      width: 48,
                      py: 0.75,
                      borderRadius: 2,
                      textAlign: "center",
                      bgcolor: late ? tint("warning", 0.14) : "action.hover",
                      color: late ? "warning.main" : "text.primary",
                    }}
                    aria-hidden
                  >
                    <Typography sx={{ fontWeight: 600, fontSize: "1.125rem", lineHeight: 1.1 }}>
                      {dayFmt.format(item.date)}
                    </Typography>
                    <Typography variant="caption" sx={{ textTransform: "uppercase", letterSpacing: "0.04em", lineHeight: 1 }}>
                      {monthFmt.format(item.date).replace(".", "")}
                    </Typography>
                  </Box>

                  <Box sx={{ minWidth: 0 }}>
                    <Box sx={{ display: "flex", alignItems: "baseline", gap: 1, flexWrap: "wrap" }}>
                      <Typography sx={{ fontWeight: 600, fontSize: "1.125rem" }}>{money(item.amount)}</Typography>
                      <Typography variant="body2" color="text.secondary" noWrap sx={{ minWidth: 0 }}>
                        {rule.name}
                      </Typography>
                    </Box>
                    <Typography
                      variant="body2"
                      color="text.secondary"
                      sx={{ display: "flex", alignItems: "center", gap: 0.5, flexWrap: "wrap" }}
                    >
                      <span>{from}</span>
                      <EastRounded sx={{ fontSize: 14 }} aria-label={t("alerts.to")} />
                      <span>{to}</span>
                      {late && (
                        <Box
                          component="span"
                          sx={{ display: "inline-flex", alignItems: "center", gap: 0.25, color: "warning.main", fontWeight: 500, ml: 0.5 }}
                        >
                          <WarningAmberRounded sx={{ fontSize: 16 }} aria-hidden />
                          {t("alerts.late", { date: dateFmt.format(item.date) })}
                        </Box>
                      )}
                    </Typography>
                  </Box>

                  {/* Acciones: en móvil ocupan toda la fila bajo el contenido. */}
                  <Box sx={{ gridColumn: { xs: "1 / -1", sm: "auto" }, display: "flex", gap: 1 }}>
                    <Button
                      variant="contained"
                      color="secondary"
                      startIcon={<CheckRounded />}
                      onClick={() => accept(entry)}
                      disabled={isBusy}
                      aria-label={`${t("alerts.accept")}: ${rule.name}, ${money(item.amount)}`}
                      sx={{ minHeight: TOUCH, flex: { xs: 1, sm: "none" }, px: 2.5 }}
                    >
                      {t("alerts.accept")}
                    </Button>
                    <IconButton
                      onClick={(e) => setMenu({ anchor: e.currentTarget, entry })}
                      disabled={isBusy}
                      aria-label={`${t("alerts.more")}: ${rule.name}`}
                      aria-haspopup="menu"
                      sx={{ width: TOUCH, height: TOUCH, border: 1, borderColor: "divider", borderRadius: 2 }}
                    >
                      <MoreHorizRounded />
                    </IconButton>
                  </Box>
                </Box>
              </Box>
            );
          })}
        </Box>

        {entries.length > COLLAPSED && (
          <>
            <Divider />
            <Button fullWidth onClick={() => setExpanded((v) => !v)} sx={{ minHeight: TOUCH, borderRadius: 0 }}>
              {expanded ? t("alerts.showLess") : t("alerts.showAll", { count: entries.length })}
            </Button>
          </>
        )}
      </Card>

      <Menu
        anchorEl={menu?.anchor}
        open={Boolean(menu)}
        onClose={() => setMenu(null)}
        anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
        transformOrigin={{ vertical: "top", horizontal: "right" }}
        slotProps={{ paper: { sx: { minWidth: 220 } } }}
      >
        <Typography variant="caption" color="text.secondary" sx={{ px: 2, pt: 1, pb: 0.5, display: "block" }}>
          {t("alerts.snoozeTitle")}
        </Typography>
        {SNOOZE_DAYS.map((days) => {
          const until = snoozeUntil(days);
          return (
            <MenuItem
              key={days}
              sx={{ minHeight: TOUCH }}
              onClick={() => {
                const { rule, item } = menu!.entry;
                setMenu(null);
                void run([item.id], () => snoozePendingSaving(firestore(), uid, rule.id, item.id, until), {
                  ok: true,
                  text: t("alerts.snoozed", { date: dateFmt.format(until) }),
                });
              }}
            >
              <ListItemIcon>
                <ScheduleRounded fontSize="small" />
              </ListItemIcon>
              <ListItemText primary={t(`alerts.snooze${days}`)} secondary={dateFmt.format(until)} />
            </MenuItem>
          );
        })}
        <Divider />
        <MenuItem
          sx={{ minHeight: TOUCH, color: "error.main" }}
          onClick={() => {
            const entry = menu!.entry;
            setMenu(null);
            void run([entry.item.id], () => skipPendingSaving(firestore(), uid, entry.rule.id, entry.item.id), {
              ok: true,
              text: t("alerts.skipped"),
              undo: entry,
            });
          }}
        >
          <ListItemIcon sx={{ color: "inherit" }}>
            <DoNotDisturbOnOutlined fontSize="small" />
          </ListItemIcon>
          <ListItemText primary={t("alerts.skipThis")} />
        </MenuItem>
      </Menu>

      {snackbar}
    </>
  );
}

