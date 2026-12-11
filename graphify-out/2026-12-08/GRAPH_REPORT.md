# Graph Report - Monify  (2026-12-08)

## Corpus Check
- 79 files · ~51,083 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 3 file(s) not represented in the graph (top: .example 1, (none) 1, .rules 1)

## Summary
- 571 nodes · 1836 edges · 18 communities (12 shown, 6 thin omitted)
- Extraction: 100% EXTRACTED · 0% INFERRED · 0% AMBIGUOUS
- Token cost: 0 input · 0 output

## Community Hubs (Navigation)
- accounts/page.tsx
- FinanceDataProvider.tsx
- widgets.tsx
- plotly.d.ts
- TransactionDialogProvider.tsx
- package.json
- dashboard/page.tsx
- compilerOptions
- app/layout.tsx
- Monify
- gen-icon-names.mjs
- AGENTS.md
- core/README.md
- savings/page.tsx
- settings/page.tsx
- ref_mui_x_charts_barchart
- ref_mui_x_charts_linechart
- ref_mui_x_charts_piechart

## God Nodes (most connected - your core abstractions)
1. `useFinance()` - 42 edges
2. `usePreferences()` - 36 edges
3. `firestore()` - 34 edges
4. `useT()` - 29 edges
5. `react` - 28 edges
6. `saveErrorMessage()` - 28 edges
7. `SavingsPage()` - 24 edges
8. `startOfMonth()` - 19 edges
9. `FinanceDataProvider()` - 19 edges
10. `DashboardPage()` - 16 edges

## Surprising Connections (you probably didn't know these)
- `run()` --calls--> `saveErrorMessage()`  [EXTRACTED]
  src/features/savings/SavingsAlerts.tsx → src/lib/errors.ts
- `AccountsPage()` --calls--> `accountBalances()`  [EXTRACTED]
  src/app/(app)/accounts/page.tsx → src/core/utils/money.ts
- `AccountsPage()` --calls--> `useFinance()`  [EXTRACTED]
  src/app/(app)/accounts/page.tsx → src/features/data/FinanceDataProvider.tsx
- `AccountsPage()` --calls--> `useT()`  [EXTRACTED]
  src/app/(app)/accounts/page.tsx → src/features/preferences/PreferencesProvider.tsx
- `openEdit()` --calls--> `amountInput()`  [EXTRACTED]
  src/app/(app)/accounts/page.tsx → src/core/utils/money.ts

## Import Cycles
- None detected.

## Communities (18 total, 6 thin omitted)

### Community 0 - "accounts/page.tsx"
Cohesion: 0.08
Nodes (63): ref_mui_icons_material_accountbalancerounded, ref_mui_icons_material_addrounded, ref_mui_icons_material_archiveoutlined, ref_mui_icons_material_closerounded, ref_mui_icons_material_createnewfolderoutlined, ref_mui_icons_material_creditcardrounded, ref_mui_icons_material_deleteoutlinerounded, ref_mui_icons_material_editoutlined (+55 more)

### Community 1 - "FinanceDataProvider.tsx"
Cohesion: 0.05
Nodes (79): ref_firebase_firestore, ref_mui_icons_material_checkrounded, ref_mui_icons_material_donotdisturbonoutlined, ref_mui_icons_material_eastrounded, ref_mui_icons_material_morehorizrounded, ref_mui_icons_material_savingsoutlined, ref_mui_icons_material_schedulerounded, ref_mui_icons_material_warningamberrounded (+71 more)

### Community 2 - "widgets.tsx"
Cohesion: 0.06
Nodes (78): ref_mui_icons_material_arrowdownwardrounded, ref_mui_icons_material_arrowforwardrounded, ref_mui_icons_material_arrowupwardrounded, ref_mui_icons_material_barchartrounded, ref_mui_icons_material_chevronleftrounded, ref_mui_icons_material_chevronrightrounded, ref_mui_icons_material_tablerowsrounded, ref_mui_material_linearprogress (+70 more)

### Community 4 - "TransactionDialogProvider.tsx"
Cohesion: 0.12
Nodes (36): AccountsPage(), openEdit(), submit(), BudgetsPage(), openEdit(), submit(), CategoriesPage(), remove() (+28 more)

### Community 5 - "package.json"
Cohesion: 0.04
Nodes (46): dependencies, @dnd-kit/core, @dnd-kit/sortable, @dnd-kit/utilities, @emotion/cache, @emotion/react, @emotion/styled, firebase (+38 more)

### Community 6 - "dashboard/page.tsx"
Cohesion: 0.08
Nodes (35): ref_mui_icons_material_dragindicatorrounded, ref_mui_icons_material_tunerounded, DashboardPage(), addPreset(), save(), saveCustom(), SIZE_SHORT, sizeForSpan() (+27 more)

### Community 7 - "compilerOptions"
Cohesion: 0.10
Nodes (19): compilerOptions, allowJs, esModuleInterop, incremental, isolatedModules, jsx, lib, module (+11 more)

### Community 8 - "app/layout.tsx"
Cohesion: 0.11
Nodes (14): nextConfig, ref_mui_material_cssbaseline, ref_mui_material_initcolorschemescript, ref_mui_material_nextjs_v16_approuter, ref_mui_material_styles, next, ref_next_font_google, inter (+6 more)

### Community 9 - "Monify"
Cohesion: 0.29
Nodes (6): Camino a React Native, Emuladores (opcional), Estructura, Modelo de datos (Firestore), Monify, Puesta en marcha

### Community 10 - "gen-icon-names.mjs"
Cohesion: 0.50
Nodes (3): ref_node_fs, dts, names

### Community 13 - "savings/page.tsx"
Cohesion: 0.10
Nodes (37): ref_mui_icons_material_checkcircleoutlinerounded, ref_mui_icons_material_emojieventsoutlined, ref_mui_icons_material_erroroutlinerounded, ref_mui_icons_material_eventrepeatrounded, ref_mui_material_cardactionarea, ref_mui_material_checkbox, ref_mui_material_formcontrollabel, ref_mui_material_switch (+29 more)

### Community 14 - "settings/page.tsx"
Cohesion: 0.05
Nodes (48): ref_firebase_app, ref_firebase_auth, ref_mui_icons_material_categoryrounded, ref_mui_icons_material_darkmodeoutlined, ref_mui_icons_material_lightmodeoutlined, ref_mui_icons_material_logoutrounded, ref_mui_icons_material_settingsbrightnessoutlined, ref_mui_icons_material_settingsrounded (+40 more)

## Knowledge Gaps
- **114 isolated node(s):** `nextConfig`, `name`, `version`, `private`, `dev` (+109 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 191 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **6 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `react` connect `accounts/page.tsx` to `FinanceDataProvider.tsx`, `widgets.tsx`, `TransactionDialogProvider.tsx`, `package.json`, `dashboard/page.tsx`, `savings/page.tsx`, `settings/page.tsx`?**
  _High betweenness centrality (0.146) - this node is a cross-community bridge._
- **Why does `useFinance()` connect `widgets.tsx` to `accounts/page.tsx`, `FinanceDataProvider.tsx`, `TransactionDialogProvider.tsx`, `dashboard/page.tsx`, `savings/page.tsx`, `settings/page.tsx`?**
  _High betweenness centrality (0.033) - this node is a cross-community bridge._
- **What connects `nextConfig`, `name`, `version` to the rest of the system?**
  _114 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `accounts/page.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.07511360598770382 - nodes in this community are weakly interconnected._
- **Should `FinanceDataProvider.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.05143570536828964 - nodes in this community are weakly interconnected._
- **Should `widgets.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.059096459096459095 - nodes in this community are weakly interconnected._
- **Should `TransactionDialogProvider.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.11733615221987315 - nodes in this community are weakly interconnected._