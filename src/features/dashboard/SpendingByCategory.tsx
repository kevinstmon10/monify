"use client";

import Box from "@mui/material/Box";
import Card from "@mui/material/Card";
import Tooltip from "@mui/material/Tooltip";
import Typography from "@mui/material/Typography";
import type { Transaction } from "@core/types/finance";
import { rootCategoryId } from "@core/utils/categories";
import { expenseByCategory } from "@core/utils/money";
import { CategoryAvatar } from "@/components/ui/CategoryAvatar";
import { EmptyState } from "@/components/ui/EmptyState";
import { useFinance } from "@/features/data/FinanceDataProvider";
import { useT } from "@/features/preferences/PreferencesProvider";
import { useIsDark, VIZ } from "@/theme/useIsDark";

const MAX_ROWS = 6;

/**
 * Gasto por categoría como lista de barras horizontales ordenadas.
 * Una sola serie: un solo color; la identidad la dan el icono y el nombre, no el color.
 */
export function SpendingByCategory({ items }: { items: Transaction[] }) {
  const t = useT();
  const { categoryById, money } = useFinance();
  const bar = VIZ[useIsDark() ? "dark" : "light"].bar;

  // Las subcategorías suman en su categoría principal.
  const rows = expenseByCategory(items, (id) => rootCategoryId(id, categoryById));
  const top = rows.slice(0, MAX_ROWS);
  const rest = rows.slice(MAX_ROWS).reduce((s, r) => s + r.amount, 0);
  const total = rows.reduce((s, r) => s + r.amount, 0);
  const max = Math.max(...top.map((r) => r.amount), rest, 1);

  const data = top.map((r) => {
    const c = categoryById.get(r.categoryId);
    return { key: r.categoryId || "none", name: c?.name ?? t("common.noCategory"), category: c, amount: r.amount };
  });
  if (rest > 0) data.push({ key: "others", name: t("dashboard.others"), category: undefined, amount: rest });

  return (
    <Card component="section" aria-labelledby="by-cat-title" sx={{ p: 3 }}>
      <Typography id="by-cat-title" variant="h2" sx={{ mb: 2.5 }}>
        {t("dashboard.byCategory")}
      </Typography>
      {data.length === 0 ? (
        <EmptyState title={t("dashboard.noExpenses")} />
      ) : (
        <Box component="ul" sx={{ listStyle: "none", p: 0, m: 0, display: "grid", gap: 2 }}>
          {data.map((d) => {
            const pct = total ? Math.round((d.amount / total) * 100) : 0;
            return (
              <Tooltip key={d.key} title={`${d.name}: ${money(d.amount)} (${pct} %)`} placement="top" followCursor>
                <Box component="li" sx={{ display: "flex", alignItems: "center", gap: 1.5 }}>
                  <CategoryAvatar category={d.category} size={32} />
                  <Box sx={{ flex: 1, minWidth: 0 }}>
                    <Box sx={{ display: "flex", justifyContent: "space-between", gap: 1, mb: 0.75 }}>
                      <Typography variant="body2" noWrap sx={{ fontWeight: 500 }}>
                        {d.name}
                      </Typography>
                      <Typography variant="body2" sx={{ whiteSpace: "nowrap" }}>
                        {money(d.amount)}
                        <Box component="span" sx={{ color: "text.secondary", ml: 1 }}>
                          {pct} %
                        </Box>
                      </Typography>
                    </Box>
                    <Box sx={{ height: 6, borderRadius: 1, bgcolor: "action.hover", overflow: "hidden" }}>
                      <Box sx={{ height: "100%", width: `${(d.amount / max) * 100}%`, bgcolor: bar, borderRadius: 1 }} />
                    </Box>
                  </Box>
                </Box>
              </Tooltip>
            );
          })}
        </Box>
      )}
    </Card>
  );
}
