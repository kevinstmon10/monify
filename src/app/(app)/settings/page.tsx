"use client";

import DarkModeOutlined from "@mui/icons-material/DarkModeOutlined";
import LightModeOutlined from "@mui/icons-material/LightModeOutlined";
import SettingsBrightnessOutlined from "@mui/icons-material/SettingsBrightnessOutlined";
import Alert from "@mui/material/Alert";
import Avatar from "@mui/material/Avatar";
import Box from "@mui/material/Box";
import Card from "@mui/material/Card";
import Divider from "@mui/material/Divider";
import MenuItem from "@mui/material/MenuItem";
import Snackbar from "@mui/material/Snackbar";
import TextField from "@mui/material/TextField";
import ToggleButton from "@mui/material/ToggleButton";
import ToggleButtonGroup from "@mui/material/ToggleButtonGroup";
import Typography from "@mui/material/Typography";
import { useColorScheme } from "@mui/material/styles";
import { useState } from "react";
import { CURRENCIES } from "@core/defaults";
import { LOCALES } from "@core/i18n";
import { updateSettings } from "@core/services/users";
import type { Locale, ThemeMode, UserSettings } from "@core/types/finance";
import { PageHeader } from "@/components/ui/PageHeader";
import { useAuth } from "@/features/auth/AuthProvider";
import { useFinance } from "@/features/data/FinanceDataProvider";
import { usePreferences } from "@/features/preferences/PreferencesProvider";
import { saveErrorMessage } from "@/lib/errors";
import { firestore } from "@/lib/firebase/client";

export default function SettingsPage() {
  const { t, locale, setLocale } = usePreferences();
  const { user } = useAuth();
  const { uid, currency } = useFinance();
  const { mode, setMode } = useColorScheme();
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const currencyName = (code: string) =>
    new Intl.DisplayNames([locale], { type: "currency" }).of(code) ?? code;

  async function save(patch: Partial<UserSettings>) {
    // Se aplica al instante en la interfaz y luego se guarda en el perfil (sincroniza dispositivos).
    if (patch.locale) setLocale(patch.locale);
    if (patch.themeMode) setMode(patch.themeMode);
    setError(null);
    try {
      await updateSettings(firestore(), uid, patch);
      setSaved(true);
    } catch (e) {
      console.error(e);
      setError(saveErrorMessage(e, t));
    }
  }

  return (
    <Box sx={{ maxWidth: 640 }}>
      <PageHeader title={t("settings.title")} />

      <Card sx={{ p: 3, mb: 2, display: "flex", alignItems: "center", gap: 2 }}>
        <Avatar
          src={user?.photoURL ?? undefined}
          alt=""
          slotProps={{ img: { referrerPolicy: "no-referrer" } }}
          sx={{ width: 48, height: 48, bgcolor: "primary.main" }}
        />
        <Box sx={{ minWidth: 0 }}>
          <Typography noWrap sx={{ fontWeight: 600 }}>
            {user?.displayName}
          </Typography>
          <Typography variant="body2" color="text.secondary" noWrap>
            {user?.email}
          </Typography>
        </Box>
      </Card>

      <Card>
        <Typography variant="h2" sx={{ px: 3, pt: 2.5, pb: 1.5 }}>
          {t("settings.preferences")}
        </Typography>
        <Divider />
        <Box sx={{ p: 3, display: "grid", gap: 3 }}>
          <TextField
            select
            label={t("settings.currency")}
            value={currency}
            onChange={(e) => void save({ defaultCurrency: e.target.value })}
            helperText={t("settings.currencyHelp")}
            size="medium"
          >
            {CURRENCIES.map((c) => (
              <MenuItem key={c} value={c}>
                {c} — {currencyName(c)}
              </MenuItem>
            ))}
          </TextField>

          <TextField
            select
            label={t("settings.language")}
            value={locale}
            onChange={(e) => void save({ locale: e.target.value as Locale })}
            size="medium"
          >
            {LOCALES.map((l) => (
              <MenuItem key={l.value} value={l.value}>
                {l.label}
              </MenuItem>
            ))}
          </TextField>

          <div>
            <Typography id="theme-label" variant="subtitle2" color="text.secondary" sx={{ mb: 1 }}>
              {t("settings.theme")}
            </Typography>
            <ToggleButtonGroup
              exclusive
              fullWidth
              value={mode ?? "system"}
              onChange={(_, v: ThemeMode | null) => v && void save({ themeMode: v })}
              aria-labelledby="theme-label"
            >
              <ToggleButton value="light" sx={{ gap: 1, minHeight: 44 }}>
                <LightModeOutlined fontSize="small" /> {t("settings.theme.light")}
              </ToggleButton>
              <ToggleButton value="dark" sx={{ gap: 1, minHeight: 44 }}>
                <DarkModeOutlined fontSize="small" /> {t("settings.theme.dark")}
              </ToggleButton>
              <ToggleButton value="system" sx={{ gap: 1, minHeight: 44 }}>
                <SettingsBrightnessOutlined fontSize="small" /> {t("settings.theme.system")}
              </ToggleButton>
            </ToggleButtonGroup>
          </div>

          {error && (
            <Alert severity="error" variant="outlined">
              {error}
            </Alert>
          )}
        </Box>
      </Card>

      <Snackbar
        open={saved}
        autoHideDuration={2500}
        onClose={() => setSaved(false)}
        message={t("settings.saved")}
        anchorOrigin={{ vertical: "bottom", horizontal: "center" }}
      />
    </Box>
  );
}
