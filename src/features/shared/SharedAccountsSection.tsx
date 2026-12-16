"use client";

import { AmountField } from "@/components/ui/AmountField";
import AddRounded from "@mui/icons-material/AddRounded";
import CloseRounded from "@mui/icons-material/CloseRounded";
import GroupRounded from "@mui/icons-material/GroupRounded";
import MailOutlineRounded from "@mui/icons-material/MailOutlineRounded";
import PersonRemoveRounded from "@mui/icons-material/PersonRemoveRounded";
import SettingsRounded from "@mui/icons-material/SettingsRounded";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Card from "@mui/material/Card";
import Chip from "@mui/material/Chip";
import Divider from "@mui/material/Divider";
import IconButton from "@mui/material/IconButton";
import MenuItem from "@mui/material/MenuItem";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Tooltip from "@mui/material/Tooltip";
import Typography from "@mui/material/Typography";
import { useState } from "react";
import {
  acceptInvite,
  cancelInvite,
  createSharedAccount,
  declineInvite,
  deleteSharedAccount,
  inviteToShared,
  normalizeEmail,
  removeMember,
  updateSharedAccount,
} from "@core/services/shared";
import type { AccountType, SharedAccount } from "@core/types/finance";
import { amountInput, toMinorUnits } from "@core/utils/money";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { FormDialog } from "@/components/ui/FormDialog";
import { useFinance } from "@/features/data/FinanceDataProvider";
import { useT } from "@/features/preferences/PreferencesProvider";
import { saveErrorMessage } from "@/lib/errors";
import { firestore } from "@/lib/firebase/client";

const TYPES: AccountType[] = ["bank", "cash", "savings", "credit_card", "investment", "other"];
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const splitEmails = (v: string) => v.split(/[\s,;]+/).map(normalizeEmail).filter(Boolean);

/** Cuentas compartidas: invitaciones recibidas, mis cuentas compartidas y su administración. */
export function SharedAccountsSection({ balances }: { balances: Record<string, number> }) {
  const t = useT();
  const { sharedAccounts, invites, me, money, currency, numLocale } = useFinance();
  const [createOpen, setCreateOpen] = useState(false);
  const [manageId, setManageId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const manage = sharedAccounts.find((s) => s.id === manageId) ?? null;

  const others = (s: SharedAccount) =>
    s.members.filter((m) => m !== me.uid).map((m) => s.memberNames[m] ?? "?");

  async function run(fn: () => Promise<void>) {
    setError(null);
    try {
      await fn();
    } catch (e) {
      console.error(e);
      setError(saveErrorMessage(e, t));
    }
  }

  return (
    <Box component="section" sx={{ mt: 4 }} aria-labelledby="shared-title">
      <Box sx={{ display: "flex", alignItems: "center", gap: 1, mb: 1 }}>
        <Typography id="shared-title" variant="overline" color="text.secondary" component="h2" sx={{ flex: 1 }}>
          {t("shared.title")}
        </Typography>
        <Button size="small" startIcon={<AddRounded />} onClick={() => setCreateOpen(true)}>
          {t("shared.new")}
        </Button>
      </Box>

      {error && (
        <Alert severity="error" variant="outlined" onClose={() => setError(null)} sx={{ mb: 1.5 }}>
          {error}
        </Alert>
      )}

      <Stack spacing={1.5}>
        {invites.map((inv) => (
          <Alert
            key={inv.id}
            severity="info"
            variant="outlined"
            icon={<MailOutlineRounded />}
            action={
              <Box sx={{ display: "flex", gap: 0.5, alignSelf: "center" }}>
                <Button size="small" color="inherit" onClick={() => void run(() => declineInvite(firestore(), inv.id, me.email))}>
                  {t("shared.decline")}
                </Button>
                <Button size="small" variant="contained" onClick={() => void run(() => acceptInvite(firestore(), inv.id, me))}>
                  {t("shared.accept")}
                </Button>
              </Box>
            }
          >
            {t("shared.invited", { owner: inv.ownerName, name: inv.name })}
          </Alert>
        ))}

        {sharedAccounts.length === 0 && invites.length === 0 ? (
          <Card sx={{ p: 2.5, display: "flex", gap: 2, alignItems: "center" }}>
            <Box aria-hidden sx={{ width: 44, height: 44, borderRadius: 2.5, display: "grid", placeItems: "center", bgcolor: "action.hover", color: "text.secondary", flexShrink: 0 }}>
              <GroupRounded fontSize="small" />
            </Box>
            <Typography variant="body2" color="text.secondary">
              {t("shared.emptyDesc")}
            </Typography>
          </Card>
        ) : (
          <Box sx={{ display: "grid", gap: 1.5, gridTemplateColumns: { xs: "1fr", md: "1fr 1fr" } }}>
            {sharedAccounts.map((s) => {
              const bal = balances[s.id] ?? 0;
              const names = others(s);
              return (
                <Card key={s.id} sx={{ p: 2.5, display: "flex", alignItems: "center", gap: 2 }}>
                  <Box aria-hidden sx={{ width: 44, height: 44, borderRadius: 2.5, display: "grid", placeItems: "center", bgcolor: "rgba(var(--mui-palette-primary-mainChannel) / 0.12)", color: "primary.main", flexShrink: 0 }}>
                    <GroupRounded fontSize="small" />
                  </Box>
                  <Box sx={{ flex: 1, minWidth: 0 }}>
                    <Typography noWrap sx={{ fontWeight: 500 }}>
                      {s.name}
                    </Typography>
                    <Typography variant="body2" color="text.secondary" noWrap>
                      {names.length ? t("shared.with", { names: names.join(", ") }) : s.invites.length ? t("shared.waiting", { n: s.invites.length }) : t("shared.alone")}
                    </Typography>
                  </Box>
                  <Typography sx={{ fontWeight: 600, color: bal < 0 ? "error.main" : "text.primary", whiteSpace: "nowrap" }}>{money(bal)}</Typography>
                  <IconButton aria-label={t("shared.manageAria", { name: s.name })} onClick={() => setManageId(s.id)}>
                    <SettingsRounded />
                  </IconButton>
                </Card>
              );
            })}
          </Box>
        )}
      </Stack>

      <CreateSharedDialog open={createOpen} onClose={() => setCreateOpen(false)} currency={currency} numLocale={numLocale} />
      <ManageSharedDialog shared={manage} onClose={() => setManageId(null)} numLocale={numLocale} />
    </Box>
  );
}

function CreateSharedDialog({ open, onClose, currency, numLocale }: { open: boolean; onClose: () => void; currency: SharedAccount["currency"]; numLocale: string }) {
  const t = useT();
  const { me } = useFinance();
  const [name, setName] = useState("");
  const [type, setType] = useState<AccountType>("bank");
  const [initial, setInitial] = useState("0");
  const [emails, setEmails] = useState("");
  const [fieldErr, setFieldErr] = useState<{ name?: boolean; initial?: boolean; emails?: string }>({});
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function submit() {
    const list = splitEmails(emails);
    const bad = list.find((e) => !EMAIL_RE.test(e));
    const minor = toMinorUnits(initial || "0", numLocale);
    const errs = {
      name: !name.trim() || undefined,
      initial: !Number.isFinite(minor) || undefined,
      emails: bad ? t("shared.badEmail", { email: bad }) : list.includes(normalizeEmail(me.email)) ? t("shared.selfEmail") : undefined,
    };
    setFieldErr(errs);
    if (errs.name || errs.initial || errs.emails) return;
    setSaving(true);
    setError(null);
    try {
      await createSharedAccount(firestore(), me, { name: name.trim(), type, currency, initialBalance: minor }, list);
      onClose();
    } catch (e) {
      console.error(e);
      setError(saveErrorMessage(e, t));
    } finally {
      setSaving(false);
    }
  }

  return (
    <FormDialog
      open={open}
      title={t("shared.new")}
      saving={saving}
      error={error}
      onClose={onClose}
      onSubmit={submit}
      onExited={() => {
        setName("");
        setType("bank");
        setInitial("0");
        setEmails("");
        setFieldErr({});
        setError(null);
      }}
    >
      <Stack spacing={2.5}>
        <Typography variant="body2" color="text.secondary">
          {t("shared.intro")}
        </Typography>
        <TextField label={t("accounts.name")} value={name} onChange={(e) => setName(e.target.value)} error={!!fieldErr.name} helperText={fieldErr.name ? t("common.required") : t("shared.nameHelp")} autoFocus fullWidth />
        <TextField select label={t("accounts.type")} value={type} onChange={(e) => setType(e.target.value as AccountType)} fullWidth>
          {TYPES.map((k) => (
            <MenuItem key={k} value={k}>
              {t(`accounts.type.${k}`)}
            </MenuItem>
          ))}
        </TextField>
        <AmountField
          label={t("accounts.initialBalance")}
          value={initial}
          onValueChange={(v) => setInitial(v)}
          error={!!fieldErr.initial}
          helperText={fieldErr.initial ? t("tx.invalidAmount") : t("accounts.initialBalanceHelp")}
          slotProps={{ htmlInput: { inputMode: "decimal" } }}
          fullWidth
        />
        <TextField
          label={t("shared.inviteLabel")}
          value={emails}
          onChange={(e) => setEmails(e.target.value)}
          error={!!fieldErr.emails}
          helperText={fieldErr.emails ?? t("shared.inviteHelp")}
          placeholder="nombre@gmail.com"
          type="email"
          slotProps={{ htmlInput: { autoCapitalize: "none", autoCorrect: "off" } }}
          fullWidth
        />
      </Stack>
    </FormDialog>
  );
}

function ManageSharedDialog({ shared, onClose, numLocale }: { shared: SharedAccount | null; onClose: () => void; numLocale: string }) {
  const t = useT();
  const { me } = useFinance();
  const [name, setName] = useState("");
  const [initial, setInitial] = useState("");
  const [email, setEmail] = useState("");
  const [emailErr, setEmailErr] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [confirm, setConfirm] = useState<null | { kind: "delete" } | { kind: "leave" } | { kind: "remove"; uid: string; name: string }>(null);
  const [loadedId, setLoadedId] = useState<string | null>(null);

  // Carga los valores al abrir otra cuenta.
  if (shared && loadedId !== shared.id) {
    setLoadedId(shared.id);
    setName(shared.name);
    setInitial(amountInput(shared.initialBalance, numLocale));
    setEmail("");
    setEmailErr(null);
    setError(null);
  }

  const isOwner = shared?.ownerUid === me.uid;
  const db = firestore();

  async function run(fn: () => Promise<void>) {
    setError(null);
    try {
      await fn();
    } catch (e) {
      console.error(e);
      setError(saveErrorMessage(e, t));
    }
  }

  async function submit() {
    if (!shared) return;
    const minor = toMinorUnits(initial || "0", numLocale);
    if (!name.trim() || !Number.isFinite(minor)) return setError(t("common.required"));
    setSaving(true);
    await run(async () => {
      await updateSharedAccount(db, shared.id, { name: name.trim(), initialBalance: minor });
      onClose();
    });
    setSaving(false);
  }

  async function invite() {
    if (!shared) return;
    const e = normalizeEmail(email);
    if (!EMAIL_RE.test(e)) return setEmailErr(t("shared.badEmail", { email: e || "—" }));
    if (e === normalizeEmail(me.email)) return setEmailErr(t("shared.selfEmail"));
    setEmailErr(null);
    await run(async () => {
      await inviteToShared(db, shared.id, e);
      setEmail("");
    });
  }

  return (
    <>
      <FormDialog
        open={Boolean(shared)}
        title={t("shared.manage")}
        saving={saving}
        error={error}
        onClose={onClose}
        onSubmit={submit}
        onExited={() => setLoadedId(null)}
        extraActions={
          shared && (
            <Button color="error" onClick={() => setConfirm(isOwner ? { kind: "delete" } : { kind: "leave" })}>
              {isOwner ? t("shared.delete") : t("shared.leave")}
            </Button>
          )
        }
      >
        {shared && (
          <Stack spacing={2.5}>
            <TextField label={t("accounts.name")} value={name} onChange={(e) => setName(e.target.value)} fullWidth />
            <AmountField label={t("accounts.initialBalance")} value={initial} onValueChange={(v) => setInitial(v)} slotProps={{ htmlInput: { inputMode: "decimal" } }} fullWidth />
            <Divider />
            <Box>
              <Typography variant="subtitle2" sx={{ mb: 1 }}>
                {t("shared.members")}
              </Typography>
              <Stack spacing={0.5}>
                {shared.members.map((m) => (
                  <Box key={m} sx={{ display: "flex", alignItems: "center", gap: 1, minHeight: 40 }}>
                    <Typography sx={{ flex: 1 }} noWrap>
                      {shared.memberNames[m] ?? "?"}
                      {m === me.uid && ` (${t("shared.you")})`}
                    </Typography>
                    {m === shared.ownerUid && <Chip size="small" label={t("shared.owner")} />}
                    {isOwner && m !== me.uid && (
                      <Tooltip title={t("shared.removeMember")}>
                        <IconButton aria-label={`${t("shared.removeMember")}: ${shared.memberNames[m] ?? ""}`} onClick={() => setConfirm({ kind: "remove", uid: m, name: shared.memberNames[m] ?? "" })}>
                          <PersonRemoveRounded fontSize="small" />
                        </IconButton>
                      </Tooltip>
                    )}
                  </Box>
                ))}
                {shared.invites.map((e) => (
                  <Box key={e} sx={{ display: "flex", alignItems: "center", gap: 1, minHeight: 40 }}>
                    <Typography sx={{ flex: 1 }} color="text.secondary" noWrap>
                      {e}
                    </Typography>
                    <Chip size="small" variant="outlined" label={t("shared.pending")} />
                    <Tooltip title={t("shared.cancelInvite")}>
                      <IconButton aria-label={`${t("shared.cancelInvite")}: ${e}`} onClick={() => void run(() => cancelInvite(db, shared.id, e))}>
                        <CloseRounded fontSize="small" />
                      </IconButton>
                    </Tooltip>
                  </Box>
                ))}
              </Stack>
            </Box>
            <Box sx={{ display: "flex", gap: 1, alignItems: "flex-start" }}>
              <TextField
                label={t("shared.inviteOne")}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    void invite();
                  }
                }}
                error={!!emailErr}
                helperText={emailErr ?? t("shared.inviteHelpOne")}
                type="email"
                size="small"
                slotProps={{ htmlInput: { autoCapitalize: "none", autoCorrect: "off" } }}
                sx={{ flex: 1 }}
              />
              <Button variant="outlined" onClick={() => void invite()} sx={{ mt: 0.25 }}>
                {t("shared.invite")}
              </Button>
            </Box>
          </Stack>
        )}
      </FormDialog>
      <ConfirmDialog
        open={Boolean(confirm)}
        title={confirm?.kind === "delete" ? t("shared.deleteTitle") : confirm?.kind === "leave" ? t("shared.leaveTitle") : t("shared.removeTitle", { name: confirm?.kind === "remove" ? confirm.name : "" })}
        message={confirm?.kind === "delete" ? t("shared.deleteMsg") : confirm?.kind === "leave" ? t("shared.leaveMsg") : t("shared.removeMsg")}
        confirmLabel={confirm?.kind === "delete" ? t("common.delete") : confirm?.kind === "leave" ? t("shared.leave") : t("shared.removeMember")}
        onClose={() => setConfirm(null)}
        onConfirm={async () => {
          if (!shared || !confirm) return;
          const c = confirm;
          await run(async () => {
            if (c.kind === "delete") await deleteSharedAccount(db, shared.id);
            else if (c.kind === "leave") await removeMember(db, shared.id, me.uid);
            else await removeMember(db, shared.id, c.uid);
          });
          setConfirm(null);
          if (c.kind !== "remove") onClose();
        }}
      />
    </>
  );
}
