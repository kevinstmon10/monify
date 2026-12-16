import * as Print from "expo-print";
import * as Sharing from "expo-sharing";
import type { Category, Millis, Transaction } from "@core/types/finance";
import type { Translator } from "@core/i18n";
import { budgetRule } from "@core/utils/budgetRule";
import { startOfMonth } from "@core/utils/dates";
import { monthReport } from "@core/utils/reports";

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

interface Input {
  /** Mes (cualquier ms dentro) o año completo. */
  period: { kind: "month"; month: Millis } | { kind: "year"; year: number };
  transactions: Transaction[];
  categoryById: Map<string, Category>;
  money: (minor: number) => string;
  t: Translator;
  locale: string;
}

/** Reporte imprimible: totales, regla 50/30/20, gasto por categoría y, en el anual, el detalle por mes. */
export function reportHtml({ period, transactions, categoryById, money, t, locale }: Input): string {
  const months = period.kind === "month" ? [startOfMonth(period.month)] : Array.from({ length: 12 }, (_, i) => new Date(period.year, i, 1).getTime());
  const reports = months.map((m) => monthReport(transactions, m, categoryById));
  const income = reports.reduce((s, r) => s + r.income, 0);
  const expense = reports.reduce((s, r) => s + r.expense, 0);
  const byCat = new Map<string, number>();
  for (const r of reports) for (const c of r.expenseChanges) byCat.set(c.categoryId, (byCat.get(c.categoryId) ?? 0) + c.current);
  const cats = [...byCat].filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]);
  const rules = months.map((m) => budgetRule(transactions, m, categoryById));
  const needs = rules.reduce((s, r) => s + r.needs, 0);
  const wants = rules.reduce((s, r) => s + r.wants, 0);
  const pct = (x: number) => (income > 0 ? `${Math.round((x / income) * 100)}%` : "—");
  const title =
    period.kind === "month"
      ? new Intl.DateTimeFormat(locale, { month: "long", year: "numeric" }).format(months[0])
      : String(period.year);
  const row = (cells: string[], bold = false) => `<tr${bold ? ' class="b"' : ""}>${cells.map((c, i) => `<td${i ? ' class="n"' : ""}>${c}</td>`).join("")}</tr>`;

  return `<!DOCTYPE html><html><head><meta charset="utf-8"><style>
    body{font-family:-apple-system,Helvetica,sans-serif;color:#111;margin:32px;font-size:12px}
    h1{font-size:22px;margin:0}h2{font-size:15px;margin:24px 0 8px;border-bottom:1px solid #ddd;padding-bottom:4px}
    .muted{color:#666}.cards{display:flex;gap:12px;margin-top:16px}.card{flex:1;border:1px solid #e5e5e5;border-radius:10px;padding:10px}
    .card b{display:block;font-size:17px;margin-top:4px}.in{color:#008a17}.out{color:#d92d20}
    table{width:100%;border-collapse:collapse}td{padding:5px 4px;border-bottom:1px solid #f0f0f0}.n{text-align:right;font-variant-numeric:tabular-nums}.b td{font-weight:700}
  </style></head><body>
    <h1>${esc(t("pdf.title"))} · ${esc(title.charAt(0).toUpperCase() + title.slice(1))}</h1>
    <div class="muted">Monify · ${esc(new Intl.DateTimeFormat(locale, { dateStyle: "long" }).format(Date.now()))}</div>
    <div class="cards">
      <div class="card">${esc(t("dashboard.income"))}<b class="in">${esc(money(income))}</b></div>
      <div class="card">${esc(t("dashboard.expenses"))}<b class="out">${esc(money(expense))}</b></div>
      <div class="card">${esc(t("reports.saved"))}<b class="${income - expense < 0 ? "out" : "in"}">${esc(money(income - expense))}</b>${esc(pct(income - expense))}</div>
    </div>
    <h2>${esc(t("rule503020.title"))}</h2>
    <table>
      ${row([esc(t("rule503020.needs")) + " (50%)", esc(money(needs)), pct(needs)])}
      ${row([esc(t("rule503020.wants")) + " (30%)", esc(money(wants)), pct(wants)])}
      ${row([esc(t("rule503020.saved")) + " (20%)", esc(money(income - needs - wants)), pct(income - needs - wants)])}
    </table>
    <h2>${esc(t("pdf.byCategory"))}</h2>
    <table>
      ${cats.map(([id, v]) => row([esc(categoryById.get(id)?.name ?? t("common.noCategory")), esc(money(v)), expense ? `${Math.round((v / expense) * 100)}%` : ""])).join("")}
      ${row([esc(t("pdf.total")), esc(money(expense)), ""], true)}
    </table>
    ${
      period.kind === "year"
        ? `<h2>${esc(t("pdf.byMonth"))}</h2><table>
      ${row([esc(t("pdf.month")), esc(t("dashboard.income")), esc(t("dashboard.expenses")), esc(t("reports.saved"))], true)}
      ${reports.map((r, i) => row([esc(new Intl.DateTimeFormat(locale, { month: "long" }).format(months[i])), esc(money(r.income)), esc(money(r.expense)), esc(money(r.net))])).join("")}
    </table>`
        : ""
    }
  </body></html>`;
}

/** Genera el PDF y abre la hoja de compartir (guardar en Archivos, mandar por correo, imprimir…). */
export async function shareReportPdf(input: Input): Promise<void> {
  const { uri } = await Print.printToFileAsync({ html: reportHtml(input) });
  await Sharing.shareAsync(uri, { mimeType: "application/pdf", UTI: "com.adobe.pdf", dialogTitle: input.t("pdf.title") });
}
