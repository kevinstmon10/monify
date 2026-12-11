"use client";

import AppBar from "@mui/material/AppBar";
import Box from "@mui/material/Box";
import Container from "@mui/material/Container";
import Tab from "@mui/material/Tab";
import Tabs from "@mui/material/Tabs";
import Typography from "@mui/material/Typography";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { NotificationBell } from "@/features/notifications/NotificationBell";
import { useT } from "@/features/preferences/PreferencesProvider";
import { NAV_ITEMS } from "./navigation";
import { UserMenu } from "./UserMenu";

/** Barra superior: marca a la izquierda, menú en el centro y cuenta a la derecha. */
export function TopBar() {
  const pathname = usePathname();
  const t = useT();
  const current = NAV_ITEMS.find((i) => pathname.startsWith(i.href))?.href ?? false;

  return (
    <AppBar position="sticky">
      <Container maxWidth="lg" sx={{ display: "flex", alignItems: "center", gap: { xs: 1, sm: 4 } }}>
        <Box
          component={Link}
          href="/dashboard"
          aria-label="Monify"
          sx={{ display: "flex", alignItems: "center", gap: 1, textDecoration: "none", flexShrink: 0 }}
        >
          <Box component="img" src="/logo.png" alt="" width={32} height={32} sx={{ display: "block" }} />
          {/* En móvil solo el logo: las pestañas necesitan el espacio. */}
          <Typography variant="h2" component="span" sx={{ display: { xs: "none", sm: "block" }, color: "text.primary", fontWeight: 700, letterSpacing: "-0.02em" }}>
            Monify
          </Typography>
        </Box>

        <Box component="nav" aria-label={t("nav.main")} sx={{ flex: 1, minWidth: 0 }}>
          <Tabs value={current} variant="scrollable" scrollButtons="auto" allowScrollButtonsMobile>
            {NAV_ITEMS.map((item) => (
              <Tab key={item.href} label={t(item.label)} value={item.href} component={Link} href={item.href} />
            ))}
          </Tabs>
        </Box>

        <NotificationBell />
        <UserMenu />
      </Container>
    </AppBar>
  );
}
