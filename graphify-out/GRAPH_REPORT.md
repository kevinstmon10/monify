# Graph Report - Monify  (2026-12-08)

## Corpus Check
- 97 files · ~68,278 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 3 file(s) not represented in the graph (top: .example 1, (none) 1, .rules 1)

## Summary
- 707 nodes · 2533 edges · 42 communities (34 shown, 8 thin omitted)
- Extraction: 100% EXTRACTED · 0% INFERRED · 0% AMBIGUOUS · INFERRED: 3 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Community Hubs (Navigation)
- recurring/page.tsx
- SavingsAlerts.tsx
- widgets.tsx
- plotly.d.ts
- SharedAccountsSection.tsx
- package.json
- charts.ts
- compilerOptions
- app/layout.tsx
- Monify
- gen-icon-names.mjs
- AGENTS.md
- core/README.md
- savings.ts
- UserMenu.tsx
- ref_mui_x_charts_barchart
- ref_mui_x_charts_linechart
- ref_mui_x_charts_piechart
- TransactionDialogProvider.tsx
- ImportDialog.tsx
- types/finance.ts
- services/finance.ts
- transactions/page.tsx
- dashboard/page.tsx
- AuthProvider.tsx
- alerts.ts
- dependencies
- accounts/page.tsx
- FormDialog.tsx
- NotificationBell.tsx
- budgets/page.tsx
- defaults.ts
- PreferencesProvider.tsx
- FinanceDataProvider.tsx
- savings/page.tsx
- ref_mui_material_box
- client.ts
- DashboardPage
- devDependencies
- next
- scripts

## God Nodes (most connected - your core abstractions)
1. `useFinance()` - 63 edges
2. `usePreferences()` - 52 edges
3. `firestore()` - 44 edges
4. `useT()` - 39 edges
5. `react` - 38 edges
6. `saveErrorMessage()` - 38 edges
7. `startOfMonth()` - 30 edges
8. `SavingsPage()` - 24 edges
9. `addMonths()` - 22 edges
10. `toMinorUnits()` - 22 edges

## Surprising Connections (you probably didn't know these)
- `clearAll()` --calls--> `startOfMonth()`  [EXTRACTED]
  src/app/(app)/transactions/page.tsx → src/core/utils/dates.ts
- `run()` --calls--> `saveErrorMessage()`  [EXTRACTED]
  src/features/savings/SavingsAlerts.tsx → src/lib/errors.ts
- `AccountsPage()` --calls--> `isDebtAccount()`  [EXTRACTED]
  src/app/(app)/accounts/page.tsx → src/core/utils/debts.ts
- `AccountsPage()` --calls--> `nextMonthDay()`  [EXTRACTED]
  src/app/(app)/accounts/page.tsx → src/core/utils/debts.ts
- `AccountsPage()` --calls--> `accountBalances()`  [EXTRACTED]
  src/app/(app)/accounts/page.tsx → src/core/utils/money.ts

## Import Cycles
- None detected.

## Communities (42 total, 8 thin omitted)

### Community 0 - "recurring/page.tsx"
Cohesion: 0.22
Nodes (14): ref_mui_icons_material_addrounded, ref_mui_icons_material_createnewfolderoutlined, ref_mui_icons_material_deleteoutlinerounded, ref_mui_icons_material_receiptlongrounded, ref_mui_icons_material_repeatrounded, ref_mui_material_divider, ref_mui_material_iconbutton, ref_mui_material_list (+6 more)

### Community 1 - "SavingsAlerts.tsx"
Cohesion: 0.15
Nodes (19): ref_mui_icons_material_checkrounded, ref_mui_icons_material_donotdisturbonoutlined, ref_mui_icons_material_eastrounded, ref_mui_icons_material_morehorizrounded, ref_mui_icons_material_savingsoutlined, ref_mui_icons_material_schedulerounded, ref_mui_material_listitemtext, acceptPendingSaving() (+11 more)

### Community 2 - "widgets.tsx"
Cohesion: 0.08
Nodes (75): ref_mui_icons_material_arrowforwardrounded, ref_mui_icons_material_barchartrounded, ref_mui_icons_material_chevronleftrounded, ref_mui_icons_material_chevronrightrounded, ref_mui_icons_material_tablerowsrounded, ref_mui_icons_material_trendingdownrounded, ref_mui_icons_material_trendingflatrounded, ref_mui_material_skeleton (+67 more)

### Community 4 - "SharedAccountsSection.tsx"
Cohesion: 0.09
Nodes (45): ref_mui_icons_material_grouprounded, ref_mui_icons_material_mailoutlinerounded, ref_mui_icons_material_personremoverounded, AccountsPage(), openEdit(), submit(), BudgetsPage(), openEdit() (+37 more)

### Community 5 - "package.json"
Cohesion: 0.11
Nodes (18): name, private, version, @dnd-kit/utilities, @emotion/cache, @emotion/react, @emotion/styled, firebase (+10 more)

### Community 6 - "charts.ts"
Cohesion: 0.15
Nodes (18): ChartGroupBy, ChartKind, ChartMetric, ChartPeriod, CustomChartConfig, DashboardWidget, WidgetSize, chartKindsFor() (+10 more)

### Community 7 - "compilerOptions"
Cohesion: 0.10
Nodes (19): compilerOptions, allowJs, esModuleInterop, incremental, isolatedModules, jsx, lib, module (+11 more)

### Community 8 - "app/layout.tsx"
Cohesion: 0.18
Nodes (10): ref_mui_material_cssbaseline, ref_mui_material_initcolorschemescript, ref_mui_material_nextjs_v16_approuter, ref_mui_material_styles, ref_next_font_google, inter, metadata, viewport (+2 more)

### Community 9 - "Monify"
Cohesion: 0.29
Nodes (6): Camino a React Native, Emuladores (opcional), Estructura, Modelo de datos (Firestore), Monify, Puesta en marcha

### Community 10 - "gen-icon-names.mjs"
Cohesion: 0.50
Nodes (3): ref_node_fs, dts, names

### Community 13 - "savings.ts"
Cohesion: 0.17
Nodes (26): GoalProgress(), isEnded(), SavingsPage(), emptyDraft(), openNew(), parse(), submit(), Frequency (+18 more)

### Community 14 - "UserMenu.tsx"
Cohesion: 0.15
Nodes (14): ref_mui_icons_material_categoryrounded, ref_mui_icons_material_logoutrounded, ref_mui_icons_material_settingsrounded, ref_mui_material_appbar, ref_mui_material_avatar, ref_mui_material_listitemicon, ref_mui_material_menu, ref_mui_material_tab (+6 more)

### Community 18 - "TransactionDialogProvider.tsx"
Cohesion: 0.09
Nodes (44): ref_mui_icons_material_addaphotorounded, ref_mui_material_autocomplete, ref_mui_material_chip, ref_mui_material_container, ref_mui_material_fab, DeleteButton(), RecurringPage(), openEdit() (+36 more)

### Community 19 - "ImportDialog.tsx"
Cohesion: 0.11
Nodes (29): ref_mui_icons_material_downloadrounded, ref_mui_icons_material_uploadfilerounded, ref_mui_icons_material_uploadrounded, ref_mui_material_alert, ref_mui_material_checkbox, ref_mui_material_formcontrollabel, ref_mui_material_linearprogress, ref_mui_material_snackbar (+21 more)

### Community 20 - "types/finance.ts"
Cohesion: 0.15
Nodes (18): DEFAULT_CATEGORIES, paths, AuthUserLike, Account, Budget, Category, CurrencyCode, SharedAccount (+10 more)

### Community 21 - "services/finance.ts"
Cohesion: 0.17
Nodes (16): ref_firebase_firestore, makeConverter(), TIME_FIELDS, budgetsRepo, categoriesRepo, importTransactions(), recurringRepo, runRecurring() (+8 more)

### Community 22 - "transactions/page.tsx"
Cohesion: 0.19
Nodes (15): ref_mui_icons_material_checkcirclerounded, ref_mui_icons_material_darkmodeoutlined, ref_mui_icons_material_lightmodeoutlined, ref_mui_icons_material_requestquoterounded, ref_mui_icons_material_searchrounded, ref_mui_icons_material_settingsbrightnessoutlined, ref_mui_material_card, ref_mui_material_collapse (+7 more)

### Community 23 - "dashboard/page.tsx"
Cohesion: 0.12
Nodes (16): @dnd-kit/core, @dnd-kit/sortable, ref_mui_icons_material_arrowdownwardrounded, ref_mui_icons_material_arrowupwardrounded, ref_mui_icons_material_dragindicatorrounded, ref_mui_icons_material_tunerounded, SIZE_SHORT, sizeForSpan() (+8 more)

### Community 24 - "AuthProvider.tsx"
Cohesion: 0.18
Nodes (12): ref_firebase_auth, ref_mui_material_circularprogress, ref_next_navigation, LoginPage(), Home(), UserMenu(), AuthContext, AuthProvider() (+4 more)

### Community 25 - "alerts.ts"
Cohesion: 0.18
Nodes (16): Millis, PendingSaving, SavingsRule, computeAlerts(), assumedMinPayment(), Debt, debtPlan, debtsFromAccounts() (+8 more)

### Community 26 - "dependencies"
Cohesion: 0.13
Nodes (15): dependencies, @dnd-kit/core, @dnd-kit/sortable, @dnd-kit/utilities, @emotion/cache, @emotion/react, @emotion/styled, firebase (+7 more)

### Community 27 - "accounts/page.tsx"
Cohesion: 0.13
Nodes (14): ref_mui_icons_material_accountbalancerounded, ref_mui_icons_material_archiveoutlined, ref_mui_icons_material_editoutlined, ref_mui_icons_material_morevertrounded, ref_mui_icons_material_paymentsrounded, ref_mui_icons_material_swaphorizrounded, ref_mui_icons_material_trendinguprounded, ref_mui_icons_material_unarchiveoutlined (+6 more)

### Community 28 - "FormDialog.tsx"
Cohesion: 0.21
Nodes (11): ref_mui_icons_material_closerounded, ref_mui_material_button, ref_mui_material_buttonbase, ref_mui_material_dialog, ref_mui_material_dialogactions, ref_mui_material_dialogcontent, ref_mui_material_dialogcontenttext, ref_mui_material_dialogtitle (+3 more)

### Community 29 - "NotificationBell.tsx"
Cohesion: 0.15
Nodes (13): ref_mui_icons_material_creditcardrounded, ref_mui_icons_material_donutsmallrounded, ref_mui_icons_material_eventrepeatrounded, ref_mui_icons_material_groupaddrounded, ref_mui_icons_material_notificationsactiverounded, ref_mui_icons_material_notificationsnonerounded, ref_mui_icons_material_notificationsrounded, ref_mui_icons_material_savingsrounded (+5 more)

### Community 30 - "budgets/page.tsx"
Cohesion: 0.23
Nodes (11): ref_mui_icons_material_erroroutlinerounded, ref_mui_material_cardactionarea, ref_mui_material_menuitem, STATUS_COLOR, CategoryAvatar(), categoryMenuItems(), EmptyState(), categoryPath() (+3 more)

### Community 31 - "defaults.ts"
Cohesion: 0.16
Nodes (14): Draft, CATEGORY_COLORS, CATEGORY_ICONS, CURRENCIES, DEFAULT_ACCOUNT_ID, DEFAULT_SUBCATEGORIES, DefaultCategory, DEFAULTS_VERSION (+6 more)

### Community 32 - "PreferencesProvider.tsx"
Cohesion: 0.24
Nodes (11): en, es, MessageKey, dictionaries, LOCALES, translate(), Translator, Locale (+3 more)

### Community 33 - "FinanceDataProvider.tsx"
Cohesion: 0.26
Nodes (14): applySavingsPlan(), byDateDesc(), seedDefaults(), upgradeDefaults(), sharedToAccount(), ensureUserProfile(), subscribeProfile(), categoryTree() (+6 more)

### Community 34 - "savings/page.tsx"
Cohesion: 0.19
Nodes (11): ref_mui_icons_material_checkcircleoutlinerounded, ref_mui_icons_material_emojieventsoutlined, ref_mui_icons_material_warningamberrounded, ref_mui_material_switch, Draft, FieldErrors, STATUS_UI, T (+3 more)

### Community 35 - "ref_mui_material_box"
Cohesion: 0.33
Nodes (7): ref_mui_material_box, ref_mui_material_inputadornment, IconPicker(), label(), MaterialSymbol(), MATERIAL_SYMBOL_NAMES, iconSymbol()

### Community 36 - "client.ts"
Cohesion: 0.31
Nodes (7): ref_firebase_app, env, getFirebaseConfig(), raw, required, firebaseApp(), installCacheRecovery()

### Community 37 - "DashboardPage"
Cohesion: 0.36
Nodes (6): DashboardPage(), addPreset(), save(), saveCustom(), updateDashboard(), newWidgetId()

### Community 38 - "devDependencies"
Cohesion: 0.33
Nodes (6): devDependencies, material-symbols, @types/node, @types/react, @types/react-dom, typescript

### Community 40 - "scripts"
Cohesion: 0.40
Nodes (5): scripts, build, dev, start, typecheck

## Knowledge Gaps
- **119 isolated node(s):** `nextConfig`, `name`, `version`, `private`, `dev` (+114 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 204 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **8 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `react` connect `transactions/page.tsx` to `recurring/page.tsx`, `SavingsAlerts.tsx`, `widgets.tsx`, `SharedAccountsSection.tsx`, `package.json`, `charts.ts`, `UserMenu.tsx`, `TransactionDialogProvider.tsx`, `ImportDialog.tsx`, `dashboard/page.tsx`, `AuthProvider.tsx`, `accounts/page.tsx`, `FormDialog.tsx`, `NotificationBell.tsx`, `budgets/page.tsx`, `PreferencesProvider.tsx`, `FinanceDataProvider.tsx`, `savings/page.tsx`, `ref_mui_material_box`?**
  _High betweenness centrality (0.129) - this node is a cross-community bridge._
- **Why does `useFinance()` connect `widgets.tsx` to `recurring/page.tsx`, `FinanceDataProvider.tsx`, `savings/page.tsx`, `SavingsAlerts.tsx`, `SharedAccountsSection.tsx`, `DashboardPage`, `charts.ts`, `savings.ts`, `TransactionDialogProvider.tsx`, `ImportDialog.tsx`, `transactions/page.tsx`, `dashboard/page.tsx`, `accounts/page.tsx`, `NotificationBell.tsx`, `budgets/page.tsx`?**
  _High betweenness centrality (0.053) - this node is a cross-community bridge._
- **Why does `dependencies` connect `dependencies` to `package.json`?**
  _High betweenness centrality (0.037) - this node is a cross-community bridge._
- **What connects `nextConfig`, `name`, `version` to the rest of the system?**
  _119 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `SavingsAlerts.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.14736842105263157 - nodes in this community are weakly interconnected._
- **Should `widgets.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.08083028083028083 - nodes in this community are weakly interconnected._
- **Should `SharedAccountsSection.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.09288824383164006 - nodes in this community are weakly interconnected._