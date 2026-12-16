"use client";

import CloseRounded from "@mui/icons-material/CloseRounded";
import Box from "@mui/material/Box";
import ButtonBase from "@mui/material/ButtonBase";
import Dialog from "@mui/material/Dialog";
import DialogContent from "@mui/material/DialogContent";
import DialogTitle from "@mui/material/DialogTitle";
import IconButton from "@mui/material/IconButton";
import Typography from "@mui/material/Typography";
import useMediaQuery from "@mui/material/useMediaQuery";
import { useTheme } from "@mui/material/styles";
import type { WidgetType } from "@core/types/dashboard";
import { MaterialSymbol } from "@/components/ui/MaterialSymbol";
import { usePreferences } from "@/features/preferences/PreferencesProvider";
import { WIDGET_META } from "./widgetMeta";

/** Catálogo de widgets: los predefinidos y la opción de crear una gráfica propia. */
export function AddWidgetDialog({
  open,
  onClose,
  onAdd,
  onCreateCustom,
}: {
  open: boolean;
  onClose: () => void;
  onAdd: (type: Exclude<WidgetType, "custom" | "stat">) => void;
  onCreateCustom: () => void;
}) {
  const { t } = usePreferences();
  const theme = useTheme();
  const fullScreen = useMediaQuery(theme.breakpoints.down("sm"));
  const presets = (Object.keys(WIDGET_META) as Exclude<WidgetType, "custom" | "stat">[]).map((type) => ({ type, ...WIDGET_META[type] }));

  return (
    <Dialog open={open} onClose={onClose} fullScreen={fullScreen} fullWidth maxWidth="sm" aria-labelledby="add-widget-title">
      <DialogTitle id="add-widget-title" sx={{ pr: 7 }}>
        {t("widgets.add")}
        <IconButton aria-label={t("common.close")} onClick={onClose} sx={{ position: "absolute", right: 12, top: 12 }}>
          <CloseRounded />
        </IconButton>
      </DialogTitle>
      <DialogContent>
        <Option
          icon="add_chart"
          title={t("charts.create")}
          description={t("charts.createDesc")}
          highlight
          onClick={onCreateCustom}
        />
        <Typography variant="overline" color="text.secondary" component="p" sx={{ mt: 2.5, mb: 1 }}>
          {t("widgets.presets")}
        </Typography>
        <Box sx={{ display: "grid", gap: 1, gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr" } }}>
          {presets.map((p) => (
            <Option key={p.type} icon={p.icon} title={t(p.title)} description={t(p.description)} onClick={() => onAdd(p.type)} />
          ))}
        </Box>
      </DialogContent>
    </Dialog>
  );
}

function Option({
  icon,
  title,
  description,
  highlight,
  onClick,
}: {
  icon: string;
  title: string;
  description: string;
  highlight?: boolean;
  onClick: () => void;
}) {
  return (
    <ButtonBase
      onClick={onClick}
      sx={{
        width: "100%",
        p: 2,
        gap: 2,
        borderRadius: 3,
        border: 1,
        borderColor: highlight ? "primary.main" : "divider",
        bgcolor: highlight ? "color-mix(in srgb, var(--mui-palette-primary-main) 6%, transparent)" : "transparent",
        justifyContent: "flex-start",
        alignItems: "flex-start",
        textAlign: "left",
        transition: "background-color 150ms",
        "&:hover": { bgcolor: "action.hover" },
        "&:focus-visible": { outline: 2, outlineColor: "primary.main", outlineOffset: 2 },
      }}
    >
      <Box sx={{ color: "primary.main", display: "grid", placeItems: "center", mt: 0.25 }}>
        <MaterialSymbol name={icon} size={24} filled={false} />
      </Box>
      <Box sx={{ minWidth: 0 }}>
        <Typography sx={{ fontWeight: 500 }}>{title}</Typography>
        <Typography variant="body2" color="text.secondary">
          {description}
        </Typography>
      </Box>
    </ButtonBase>
  );
}
