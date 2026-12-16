"use client";

import CreditCardRounded from "@mui/icons-material/CreditCardRounded";
import TrendingUpRounded from "@mui/icons-material/TrendingUpRounded";
import DonutSmallRounded from "@mui/icons-material/DonutSmallRounded";
import EventRepeatRounded from "@mui/icons-material/EventRepeatRounded";
import GroupAddRounded from "@mui/icons-material/GroupAddRounded";
import NotificationsActiveRounded from "@mui/icons-material/NotificationsActiveRounded";
import NotificationsNoneRounded from "@mui/icons-material/NotificationsNoneRounded";
import NotificationsRounded from "@mui/icons-material/NotificationsRounded";
import SavingsRounded from "@mui/icons-material/SavingsRounded";
import Badge from "@mui/material/Badge";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Divider from "@mui/material/Divider";
import IconButton from "@mui/material/IconButton";
import ListItemIcon from "@mui/material/ListItemIcon";
import Menu from "@mui/material/Menu";
import MenuItem from "@mui/material/MenuItem";
import Tooltip from "@mui/material/Tooltip";
import Typography from "@mui/material/Typography";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { computeAlerts, type AppAlert } from "@core/utils/alerts";
import { accountBalances } from "@core/utils/money";
import { useFinance } from "@/features/data/FinanceDataProvider";
import { usePreferences } from "@/features/preferences/PreferencesProvider";

const SEEN_KEY = "monify:notified";
const ENABLED_KEY = "monify:notifications";

const supported = () => typeof window !== "undefined" && "Notification" in window;

/** Campana con los avisos activos. Si el usuario lo permite, también los manda como notificación del sistema. */
export function NotificationBell() {
  const { t, locale } = usePreferences();
  const router = useRouter();
  const { savings, recurring, budgets, accounts, transactions, categories, categoryById, money, loading, invites } = useFinance();
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const [permission, setPermission] = useState<NotificationPermission | "unsupported">("default");
  const [enabled, setEnabled] = useState(false);

  useEffect(() => {
    setPermission(supported() ? Notification.permission : "unsupported");
    setEnabled(localStorage.getItem(ENABLED_KEY) === "1");
    if ("serviceWorker" in navigator) void navigator.serviceWorker.register("/sw.js").catch(() => {});
  }, []);

  const alerts = useMemo(
    () =>
      loading
        ? []
        : computeAlerts({ savings, recurring, budgets, accounts, balances: accountBalances(accounts, transactions), transactions, categories, invites }),
    [loading, savings, recurring, budgets, accounts, transactions, categories, invites],
  );

  const dateFmt = new Intl.DateTimeFormat(locale, { weekday: "short", day: "numeric", month: "short" });
  const describe = (a: AppAlert): { title: string; body: string; href: string; Icon: typeof SavingsRounded; color: string } => {
    switch (a.kind) {
      case "savingsPending":
        return {
          title: t("notify.savingsTitle", { n: a.count }),
          body: t("notify.savingsBody", { amount: money(a.amount) }),
          href: "/dashboard",
          Icon: SavingsRounded,
          color: "secondary.dark",
        };
      case "recurringSoon": {
        const name = a.rule.note || categoryById.get(a.rule.categoryId ?? "")?.name || t(`type.${a.rule.type}`);
        return {
          title: t("notify.recurringTitle", { name }),
          body: t("notify.recurringBody", { amount: money(a.rule.amount), date: dateFmt.format(a.date) }),
          href: "/recurring",
          Icon: EventRepeatRounded,
          color: "primary.main",
        };
      }
      case "budget": {
        const name = categoryById.get(a.budget.categoryId)?.name ?? "";
        return {
          title: a.ratio > 1 ? t("notify.budgetOverTitle", { name }) : t("notify.budgetTitle", { name, pct: Math.round(a.ratio * 100) }),
          body: t("notify.budgetBody", { spent: money(a.spent), limit: money(a.limit) }),
          href: "/budgets",
          Icon: DonutSmallRounded,
          color: a.ratio > 1 ? "error.main" : "warning.main",
        };
      }
      case "invite":
        return {
          title: t("notify.inviteTitle", { owner: a.ownerName }),
          body: t("notify.inviteBody", { name: a.name }),
          href: "/accounts",
          Icon: GroupAddRounded,
          color: "primary.main",
        };
      case "cardDue":
        return {
          title: t("notify.cardTitle", { name: a.account.name }),
          body: t("notify.cardBody", { amount: money(a.owed), date: dateFmt.format(a.date) }),
          href: "/debts",
          Icon: CreditCardRounded,
          color: "warning.main",
        };
      case "priceUp":
        return {
          title: t("notify.subUpTitle", { name: a.note }),
          body: t("notify.subUpBody", { amount: money(a.amount), prev: money(a.previous) }),
          href: "/recurring",
          Icon: TrendingUpRounded,
          color: "error.main",
        };
    }
  };

  // Notificaciones del sistema: una vez por aviso (se recuerda en este dispositivo).
  useEffect(() => {
    if (!enabled || permission !== "granted" || alerts.length === 0) return;
    const seen = new Set<string>(JSON.parse(localStorage.getItem(SEEN_KEY) ?? "[]"));
    const fresh = alerts.filter((a) => !seen.has(a.id));
    if (!fresh.length) return;
    void (async () => {
      const reg = "serviceWorker" in navigator ? await navigator.serviceWorker.ready.catch(() => null) : null;
      for (const a of fresh) {
        const d = describe(a);
        const opts = { body: d.body, icon: "/icon-192.png", badge: "/icon-192.png", tag: a.id, data: { url: d.href } };
        try {
          if (reg) await reg.showNotification(d.title, opts);
          else new Notification(d.title, opts);
        } catch {
          /* el navegador no permite notificaciones aquí */
        }
        seen.add(a.id);
      }
      localStorage.setItem(SEEN_KEY, JSON.stringify([...seen].slice(-200)));
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [alerts, enabled, permission]);

  async function enable() {
    if (!supported()) return;
    const p = Notification.permission === "granted" ? "granted" : await Notification.requestPermission();
    setPermission(p);
    if (p === "granted") {
      localStorage.setItem(ENABLED_KEY, "1");
      setEnabled(true);
    }
  }
  function disable() {
    localStorage.setItem(ENABLED_KEY, "0");
    setEnabled(false);
  }

  const on = enabled && permission === "granted";
  return (
    <>
      <Tooltip title={t("notify.title")}>
        <IconButton aria-label={t("notify.aria", { n: alerts.length })} onClick={(e) => setAnchor(e.currentTarget)}>
          <Badge badgeContent={alerts.length} color="error" max={9}>
            {alerts.length ? <NotificationsRounded /> : <NotificationsNoneRounded />}
          </Badge>
        </IconButton>
      </Tooltip>
      <Menu
        anchorEl={anchor}
        open={Boolean(anchor)}
        onClose={() => setAnchor(null)}
        anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
        transformOrigin={{ vertical: "top", horizontal: "right" }}
        slotProps={{ paper: { sx: { width: 360, maxWidth: "calc(100vw - 24px)" } } }}
      >
        <Box sx={{ px: 2, py: 1.25 }}>
          <Typography sx={{ fontWeight: 600 }}>{t("notify.title")}</Typography>
        </Box>
        <Divider />
        {alerts.length === 0 && (
          <Box sx={{ px: 2, py: 3, textAlign: "center" }}>
            <Typography variant="body2" color="text.secondary">
              {t("notify.empty")}
            </Typography>
          </Box>
        )}
        {alerts.map((a) => {
          const d = describe(a);
          return (
            <MenuItem
              key={a.id}
              onClick={() => {
                setAnchor(null);
                router.push(d.href);
              }}
              sx={{ alignItems: "flex-start", whiteSpace: "normal", py: 1.25 }}
            >
              <ListItemIcon sx={{ mt: 0.25, color: d.color }}>
                <d.Icon fontSize="small" />
              </ListItemIcon>
              <Box>
                <Typography variant="body2" sx={{ fontWeight: 600 }}>
                  {d.title}
                </Typography>
                <Typography variant="caption" color="text.secondary">
                  {d.body}
                </Typography>
              </Box>
            </MenuItem>
          );
        })}
        <Divider />
        <Box sx={{ px: 2, py: 1.25 }}>
          {permission === "unsupported" ? (
            <Typography variant="caption" color="text.secondary">
              {t("notify.unsupported")}
            </Typography>
          ) : permission === "denied" ? (
            <Typography variant="caption" color="text.secondary">
              {t("notify.denied")}
            </Typography>
          ) : on ? (
            <Button size="small" color="inherit" startIcon={<NotificationsActiveRounded />} onClick={disable}>
              {t("notify.disable")}
            </Button>
          ) : (
            <Button size="small" startIcon={<NotificationsActiveRounded />} onClick={() => void enable()}>
              {t("notify.enable")}
            </Button>
          )}
          {permission !== "unsupported" && (
            <Typography variant="caption" color="text.secondary" component="p" sx={{ mt: 0.5 }}>
              {t("notify.whileOpen")}
            </Typography>
          )}
        </Box>
      </Menu>
    </>
  );
}
