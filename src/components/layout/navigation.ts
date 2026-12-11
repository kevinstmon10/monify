import type { MessageKey } from "@core/i18n";

/** Secciones del menú superior. Compartible con una futura bottom-nav en React Native. */
export const NAV_ITEMS: { href: string; label: MessageKey }[] = [
  { href: "/dashboard", label: "nav.dashboard" },
  { href: "/transactions", label: "nav.transactions" },
  { href: "/reports", label: "nav.reports" },
  { href: "/accounts", label: "nav.accounts" },
  { href: "/budgets", label: "nav.budgets" },
  { href: "/recurring", label: "nav.recurring" },
  { href: "/savings", label: "nav.savings" },
];

/** Secciones secundarias, en el menú de la cuenta. */
export const ACCOUNT_MENU_ITEMS: { href: string; label: MessageKey }[] = [
  { href: "/categories", label: "nav.categories" },
  { href: "/settings", label: "nav.settings" },
];
