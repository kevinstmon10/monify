"use client";

import { createTheme } from "@mui/material/styles";

/**
 * Tema basado en el logo: verde jade como color de marca y dorado de la moneda
 * para el ahorro. Contrastes verificados (texto ≥ 4.5:1 sobre su superficie).
 *
 * Al migrar a React Native, estos mismos valores pasan a un tema de react-native-paper.
 */
export const theme = createTheme({
  cssVariables: { colorSchemeSelector: "class" },
  colorSchemes: {
    light: {
      palette: {
        primary: { main: "#007A55", dark: "#05603F", contrastText: "#FFFFFF" }, // 5.4:1 sobre blanco
        secondary: { main: "#F0B010", dark: "#D99A00", contrastText: "#3B2A00" }, // dorado del logo, texto 7.2:1
        success: { main: "#007A55", contrastText: "#FFFFFF" },
        error: { main: "#B91C1C" },
        warning: { main: "#B45309" },
        text: { primary: "#0F172A", secondary: "#475569" },
        divider: "#E2E8E5",
        background: { default: "#F3F7F5", paper: "#FFFFFF" },
      },
    },
    dark: {
      palette: {
        primary: { main: "#34D399", dark: "#05603F", contrastText: "#052E1F" }, // 8.7:1 sobre las tarjetas
        secondary: { main: "#FBBF24", dark: "#F0B010", contrastText: "#3B2A00" },
        success: { main: "#34D399", contrastText: "#052E1F" },
        error: { main: "#F87171" },
        warning: { main: "#FBBF24" },
        text: { primary: "#E2E8F0", secondary: "#9FB3AB" },
        divider: "#1F302A",
        background: { default: "#0C1714", paper: "#13211D" },
      },
    },
  },
  shape: { borderRadius: 14 },
  typography: {
    fontFamily: "var(--font-inter), system-ui, sans-serif",
    h1: { fontSize: "1.75rem", fontWeight: 600, letterSpacing: "-0.025em" },
    h2: { fontSize: "1.125rem", fontWeight: 600 },
    subtitle2: { fontWeight: 500 },
    button: { textTransform: "none", fontWeight: 600 },
    overline: { letterSpacing: "0.08em", fontWeight: 500 },
  },
  components: {
    MuiCssBaseline: {
      styleOverrides: {
        body: { fontVariantNumeric: "tabular-nums" },
        "@media (prefers-reduced-motion: reduce)": {
          "*, *::before, *::after": {
            transitionDuration: "0.01ms !important",
            animationDuration: "0.01ms !important",
          },
        },
      },
    },
    MuiAppBar: {
      defaultProps: { elevation: 0, color: "inherit" },
      styleOverrides: {
        root: ({ theme }) => ({
          backgroundColor: theme.vars.palette.background.paper,
          borderBottom: `1px solid ${theme.vars.palette.divider}`,
        }),
      },
    },
    MuiPaper: {
      defaultProps: { elevation: 0 },
      styleOverrides: {
        outlined: ({ theme }) => ({ borderColor: theme.vars.palette.divider }),
        root: { backgroundImage: "none" },
      },
    },
    MuiCard: { defaultProps: { variant: "outlined" } },
    MuiButton: {
      defaultProps: { disableElevation: true },
      styleOverrides: { root: { minHeight: 40, paddingInline: 20, borderRadius: 10 } },
    },
    MuiIconButton: { styleOverrides: { root: { minWidth: 40, minHeight: 40 } } },
    MuiTab: { styleOverrides: { root: { minHeight: 64, fontWeight: 500, textTransform: "none" } } },
    MuiTabs: { styleOverrides: { root: { minHeight: 64 } } },
    MuiTextField: { defaultProps: { size: "small" } },
    MuiLinearProgress: { styleOverrides: { root: { height: 6, borderRadius: 3 }, bar: { borderRadius: 3 } } },
    MuiDialog: { defaultProps: { slotProps: { paper: { variant: "outlined" } } } },
  },
});
