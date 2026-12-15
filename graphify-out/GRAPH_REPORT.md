# Graph Report - monify  (2026-12-14)

## Corpus Check
- 112 files · ~53,739 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 4 file(s) not represented in the graph (top: .example 1, (none) 1, .log 1)

## Summary
- 719 nodes · 2587 edges · 27 communities (23 shown, 4 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 20 edges (avg confidence: 0.82)
- Token cost: 335,510 input · 0 output

## Community Hubs (Navigation)
- Default Categories & Core Model
- Plotly Charts & Reports
- MUI Pages & Components
- App Shell & Settings
- Debts, Alerts & Date Utils
- Customizable Dashboard
- Entity CRUD Forms
- Transactions & Recurring
- Core Unit Tests
- Docs & Architecture Decisions
- Savings Goals & Projections
- Runtime Dependencies
- TypeScript Config
- Dev Dependencies
- Pending Savings Alerts
- Firestore Rules Tests
- Firestore Repository
- NPM Scripts
- Plotly Type Shims
- MUI Next.js Integration
- App Icon 192
- App Icon 512
- Logo
- Rules Test Runner
- Apple Touch Icon
- Favicon

## God Nodes (most connected - your core abstractions)
1. `useFinance()` - 63 edges
2. `usePreferences()` - 52 edges
3. `@mui/material` - 51 edges
4. `firestore()` - 45 edges
5. `react` - 39 edges
6. `useT()` - 39 edges
7. `saveErrorMessage()` - 38 edges
8. `SavingsPage()` - 34 edges
9. `startOfMonth()` - 32 edges
10. `EmptyState()` - 30 edges

## Surprising Connections (you probably didn't know these)
- `types/ domain models` --shares_data_with--> `Firestore Data Model (users/{uid} subcollections)`  [INFERRED]
  src/core/README.md → README.md
- `services/ Firestore access (Firestore injected by parameter)` --references--> `Firebase (Auth with Google + Firestore)`  [EXTRACTED]
  src/core/README.md → README.md
- `core/ platform-independent business logic` --conceptually_related_to--> `src/core (pure TypeScript)`  [INFERRED]
  src/core/README.md → README.md
- `utils/ pure functions (money format, dates)` --implements--> `Amounts stored as integer cents`  [INFERRED]
  src/core/README.md → README.md
- `clearAll()` --calls--> `startOfMonth()`  [EXTRACTED]
  src/app/(app)/transactions/page.tsx → src/core/utils/dates.ts

## Import Cycles
- 2-file cycle: `src/features/dashboard/moreWidgets.tsx -> src/features/dashboard/widgets.tsx -> src/features/dashboard/moreWidgets.tsx`

## Hyperedges (group relationships)
- **React Native portability design (platform-free core, injected Firestore, swappable firebase client)** — src_core_readme_core, src_core_readme_services, readme_lib_firebase_client, readme_react_native_path, readme_react_native_expo [INFERRED 0.85]
- **Firestore per-user subcollections** — readme_users_collection, readme_accounts, readme_categories, readme_transactions, readme_budgets, readme_recurring [EXTRACTED 1.00]

## Communities (27 total, 4 thin omitted)

### Community 0 - "Default Categories & Core Model"
Cohesion: 0.06
Nodes (76): Draft, Draft, DEFAULT_CATEGORIES, DEFAULT_SUBCATEGORIES, DefaultCategory, DEFAULTS_VERSION, LEGACY_ICONS, ROOT_CATEGORIES (+68 more)

### Community 1 - "Plotly Charts & Reports"
Cohesion: 0.11
Nodes (52): SortableWidget(), ReportsPage(), currencySymbol(), loadPlotly(), moneyAxis(), PLOT_THEME, PlotData, PlotLayout (+44 more)

### Community 2 - "MUI Pages & Components"
Cohesion: 0.11
Nodes (36): @mui/icons-material, @mui/material, react, TYPE_ICON, TYPES, BudgetsPage(), STATUS_COLOR, CategoriesPage() (+28 more)

### Community 3 - "App Shell & Settings"
Cohesion: 0.06
Nodes (40): nextConfig, firebase, next, AppLayout(), SettingsPage(), save(), inter, metadata (+32 more)

### Community 4 - "Debts, Alerts & Date Utils"
Cohesion: 0.09
Nodes (43): DebtsPage(), freeDate(), debts, AppAlert, computeAlerts(), rootCategoryId(), computeCustomChart(), periodRange() (+35 more)

### Community 5 - "Customizable Dashboard"
Cohesion: 0.08
Nodes (39): DashboardPage(), addPreset(), save(), saveCustom(), titleOf(), update(), SIZE_SHORT, sizeForSpan() (+31 more)

### Community 6 - "Entity CRUD Forms"
Cohesion: 0.11
Nodes (38): AccountsPage(), card(), openEdit(), submit(), optMoney(), openEdit(), submit(), submit() (+30 more)

### Community 7 - "Transactions & Recurring"
Cohesion: 0.12
Nodes (36): FREQUENCIES, RecurringPage(), openEdit(), openNew(), submit(), TransactionsPage(), clearAll(), DEFAULT_ACCOUNT_ID (+28 more)

### Community 8 - "Core Unit Tests"
Cohesion: 0.10
Nodes (28): vitest, importTransactions(), base, cats, ctx, txs, account(), category() (+20 more)

### Community 9 - "Docs & Architecture Decisions"
Cohesion: 0.09
Nodes (29): generate-agent-files.js, Next.js Agent Rules (breaking-changes notice), node_modules/next/dist/docs, accounts, app/ routes (login, (app) protected), budgets (monthly per category), categories, .env.local / .env.example (+21 more)

### Community 10 - "Savings Goals & Projections"
Cohesion: 0.13
Nodes (23): GoalProgress(), isEnded(), ProjectionSummary(), SavingsPage(), emptyDraft(), openNew(), parse(), project() (+15 more)

### Community 11 - "Runtime Dependencies"
Cohesion: 0.10
Nodes (20): dependencies, @dnd-kit/core@^6.3.1, @dnd-kit/sortable@^10.0.0, @dnd-kit/utilities@^3.2.2, @emotion/cache@^11.14.0, @emotion/styled@^11.14.1, firebase@^13.4.0, @mui/icons-material@^9.6.0 (+12 more)

### Community 12 - "TypeScript Config"
Cohesion: 0.10
Nodes (19): compilerOptions, allowJs, esModuleInterop, incremental, isolatedModules, jsx, lib, module (+11 more)

### Community 13 - "Dev Dependencies"
Cohesion: 0.15
Nodes (17): devDependencies, firebase-tools@^13.35.1, material-symbols@^0.50.0, @types/node@^26.6.11, @types/react@^19.3.3, @types/react-dom@^19.3.0, typescript@^7.0.2, vitest@^5.1.2 (+9 more)

### Community 14 - "Pending Savings Alerts"
Cohesion: 0.22
Nodes (16): acceptPendingSaving(), cleanPending(), restorePendingSaving(), skipPendingSaving(), snoozePendingSaving(), Entry, SavingsAlerts(), accept() (+8 more)

### Community 15 - "Firestore Rules Tests"
Cohesion: 0.15
Nodes (8): @firebase/rules-unit-testing@^6.0.0, @firebase/rules-unit-testing, dts, names, ANA, BETO, CARLA, sharedDoc

### Community 17 - "NPM Scripts"
Cohesion: 0.29
Nodes (7): scripts, build, dev, start, test, test:rules, typecheck

### Community 19 - "MUI Next.js Integration"
Cohesion: 0.33
Nodes (4): @emotion/react@^11.14.0, @mui/material-nextjs@^9.6.0, @emotion/react, @mui/material-nextjs

### Community 20 - "App Icon 192"
Cohesion: 0.50
Nodes (4): Monify App Icon (192px), Gold Coin with Sprout and Plus Sign, Green-Gold Ribbon M Lettermark, Money Growth / Savings Concept

### Community 21 - "App Icon 512"
Cohesion: 0.67
Nodes (4): Monify App Icon (512px), Gold Coin with Sprout and Plus Sign, Ribbon-style 'M' Lettermark (green-to-gold gradient), Money Growth / Savings Theme

### Community 22 - "Logo"
Cohesion: 0.50
Nodes (4): Gold Coin with Sprout and Plus Sign, Ribbon-style 'M' Lettermark (green-to-gold gradient), Money Growth / Savings Motif, Monify Logo (logo.png)

### Community 24 - "Apple Touch Icon"
Cohesion: 1.00
Nodes (3): Monify Apple Touch Icon, Monify M Lettermark (green-to-orange gradient ribbon), Gold Coin with Sprout Motif (money growth)

### Community 25 - "Favicon"
Cohesion: 1.00
Nodes (3): App Icon (icon.png), Gold Coin with Sprout Motif (money growth), Monify M Brand Mark (green gradient ribbon M)

## Knowledge Gaps
- **9 isolated node(s):** `node_modules/next/dist/docs`, `generate-agent-files.js`, `firestore.rules`, `users/{uid} profile (defaultCurrency, language, theme)`, `Native Google sign-in (expo-auth-session / google-signin + signInWithCredential)` (+4 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 156 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **4 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `@mui/material` connect `MUI Pages & Components` to `Default Categories & Core Model`, `Plotly Charts & Reports`, `App Shell & Settings`, `Debts, Alerts & Date Utils`, `Customizable Dashboard`, `Entity CRUD Forms`, `Transactions & Recurring`, `Core Unit Tests`, `Runtime Dependencies`, `Dev Dependencies`, `Pending Savings Alerts`?**
  _High betweenness centrality (0.064) - this node is a cross-community bridge._
- **What connects `node_modules/next/dist/docs`, `generate-agent-files.js`, `firestore.rules` to the rest of the system?**
  _9 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `Default Categories & Core Model` be split into smaller, more focused modules?**
  _Cohesion score 0.05643896976483763 - nodes in this community are weakly interconnected._
- **Why does `useFinance()` connect `Plotly Charts & Reports` to `Default Categories & Core Model`, `MUI Pages & Components`, `App Shell & Settings`, `Debts, Alerts & Date Utils`, `Customizable Dashboard`, `Entity CRUD Forms`, `Transactions & Recurring`, `Core Unit Tests`, `Savings Goals & Projections`, `Pending Savings Alerts`?**
  _High betweenness centrality (0.052) - this node is a cross-community bridge._
- **Should `Plotly Charts & Reports` be split into smaller, more focused modules?**
  _Cohesion score 0.114880144730891 - nodes in this community are weakly interconnected._
- **Why does `Project Structure (src/)` connect `Docs & Architecture Decisions` to `App Shell & Settings`?**
  _High betweenness centrality (0.051) - this node is a cross-community bridge._
- **Should `MUI Pages & Components` be split into smaller, more focused modules?**
  _Cohesion score 0.10863095238095238 - nodes in this community are weakly interconnected._