"use client";

import CategoryRounded from "@mui/icons-material/CategoryRounded";
import LogoutRounded from "@mui/icons-material/LogoutRounded";
import SettingsRounded from "@mui/icons-material/SettingsRounded";
import Avatar from "@mui/material/Avatar";
import Box from "@mui/material/Box";
import Divider from "@mui/material/Divider";
import IconButton from "@mui/material/IconButton";
import ListItemIcon from "@mui/material/ListItemIcon";
import Menu from "@mui/material/Menu";
import MenuItem from "@mui/material/MenuItem";
import Tooltip from "@mui/material/Tooltip";
import Typography from "@mui/material/Typography";
import Link from "next/link";
import { useState } from "react";
import { useAuth } from "@/features/auth/AuthProvider";
import { useT } from "@/features/preferences/PreferencesProvider";
import { ACCOUNT_MENU_ITEMS } from "./navigation";

const MENU_ICONS = { "/categories": CategoryRounded, "/settings": SettingsRounded } as const;

/** Avatar de Google en la esquina superior derecha con menú de cuenta. */
export function UserMenu() {
  const { user, signOut } = useAuth();
  const t = useT();
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  if (!user) return null;

  const name = user.displayName ?? t("auth.user");
  const initials = name
    .split(" ")
    .map((p) => p[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
  const open = Boolean(anchor);

  return (
    <>
      <Tooltip title={t("auth.accountShort")}>
        <IconButton
          onClick={(e) => setAnchor(e.currentTarget)}
          aria-label={t("auth.account", { name })}
          aria-controls={open ? "user-menu" : undefined}
          aria-haspopup="true"
          aria-expanded={open ? "true" : undefined}
          sx={{ p: 0.5 }}
        >
          <Avatar
            src={user.photoURL ?? undefined}
            alt={name}
            slotProps={{ img: { referrerPolicy: "no-referrer" } }}
            sx={{ width: 36, height: 36, fontSize: 14, bgcolor: "primary.main" }}
          >
            {initials}
          </Avatar>
        </IconButton>
      </Tooltip>

      <Menu
        id="user-menu"
        anchorEl={anchor}
        open={open}
        onClose={() => setAnchor(null)}
        anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
        transformOrigin={{ vertical: "top", horizontal: "right" }}
        slotProps={{
          paper: {
            variant: "outlined",
            sx: { mt: 1, minWidth: 260, borderRadius: 3 },
          },
        }}
      >
        <Box sx={{ px: 2, py: 1.5, display: "flex", alignItems: "center", gap: 1.5 }}>
          <Avatar
            src={user.photoURL ?? undefined}
            alt=""
            slotProps={{ img: { referrerPolicy: "no-referrer" } }}
            sx={{ width: 44, height: 44, bgcolor: "primary.main" }}
          >
            {initials}
          </Avatar>
          <Box sx={{ minWidth: 0 }}>
            <Typography variant="body2" noWrap sx={{ fontWeight: 600 }}>
              {name}
            </Typography>
            <Typography variant="caption" color="text.secondary" noWrap component="p">
              {user.email}
            </Typography>
          </Box>
        </Box>
        <Divider />
        {ACCOUNT_MENU_ITEMS.map((item) => {
          const Icon = MENU_ICONS[item.href as keyof typeof MENU_ICONS];
          return (
            <MenuItem
              key={item.href}
              component={Link}
              href={item.href}
              onClick={() => setAnchor(null)}
              sx={{ minHeight: 44, mt: 0.5 }}
            >
              <ListItemIcon>
                <Icon fontSize="small" />
              </ListItemIcon>
              {t(item.label)}
            </MenuItem>
          );
        })}
        <Divider />
        <MenuItem
          onClick={() => {
            setAnchor(null);
            void signOut();
          }}
          sx={{ minHeight: 44, mt: 0.5 }}
        >
          <ListItemIcon>
            <LogoutRounded fontSize="small" />
          </ListItemIcon>
          {t("auth.signOut")}
        </MenuItem>
      </Menu>
    </>
  );
}
