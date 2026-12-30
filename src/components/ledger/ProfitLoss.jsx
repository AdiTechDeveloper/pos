import React, { useState } from "react";
import {
  Card,
  FilterBar,
  PageShell,
  StateBox,
  downloadCsv,
  downloadPdf,
  inr,
  makeFilters,
  money,
  resolveRange,
  useLedgerData,
} from "./LedgerShared";

/* Build the statement as a flat list so screen, CSV and PDF all match. */
function buildRows(d) {
  const rows = [];
  const head = (label) => rows.push({ kind: "head", label });
  const line = (label, amount, indent = true) =>
    rows.push({ kind: "line", label, amount, indent });
  const total = (label, amount, tone) =>
    rows.push({ kind: "total", label, amount, tone });

  head("Revenue");
  d.sales.forEach((x) => line(`${x.code} ${x.name}`, x.amount));
  d.sales_returns.forEach((x) => line(`Less: ${x.code} ${x.name}`, -x.amount));
  total("Net Sales", d.net_sales);

  head("Cost of Goods Sold");
  d.cogs.forEach((x) => line(`${x.code} ${x.name}`, x.amount));
  total("Gross Profit", d.gross_profit, d.gross_profit < 0 ? "red" : "green");

  if (d.other_income.length) {
    head("Other Income");
    d.other_income.forEach((x) => line(`${x.code} ${x.name}`, x.amount));
  }

  head("Expenses");
  if (!d.expenses.length) line("No expenses in this period", null);
  d.expenses.forEach((x) => line(`${x.code} ${x.name}`, x.amount));
  total("Total Expenses", d.total_expenses);

  total(
    d.net_profit < 0 ? "Net Loss" : "Net Profit",
    d.net_profit,
    d.net_profit < 0 ? "red" : "green",
  );
  return rows;
}

export default function ProfitLoss() {
  const [filters, setFilters] = useState(makeFilters());
  const range = resolveRange(filters.range, filters.from, filters.to);
  const ready = Boolean(range.from && range.to);

  const { data, loading, error, reload } = useLedgerData(
    "profit-loss",
    { from: range.from, to: range.to, branch_id: filters.branch_id || undefined },
    ready,
  );
  const hasData = Boolean(data && !loading && !error);
  const rows = hasData ? buildRows(data) : [];

  const exportCsv = () =>
    downloadCsv(
      `profit_loss_${range.from}_${range.to}.csv`,
      ["Particulars", "Amount"],
      rows.map((r) => [r.label, r.amount ?? ""]),
    );

  const exportPdf = () =>
    downloadPdf({
      title: "Profit & Loss Statement",
      subtitle: `${range.from} to ${range.to}`,
      headers: ["Particulars", "Amount"],
      rows: rows.map((r) => [r.label, r.amount === null || r.amount === undefined ? "" : inr(r.amount)]),
      filename: `profit_loss_${range.from}_${range.to}.pdf`,
      rightCols: [1],
    });

  const toneCls = { green: "text-emerald-700", red: "text-red-600" };

  return (
    <PageShell title="Profit & Loss" subtitle="Income minus cost of goods sold and expenses">
      <FilterBar
        filters={filters}
        setFilters={setFilters}
        onReload={reload}
        loading={loading}
        onCsv={exportCsv}
        onPdf={exportPdf}
        canExport={hasData}
      />

      <StateBox loading={loading} error={error} />

      {hasData && (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-6 mb-10">
            <Card title="Net Sales" value={data.net_sales} variant="bg-blue-50 text-blue-700 border-blue-200" />
            <Card title="Gross Profit" value={data.gross_profit} sub={`Margin ${data.gross_margin_percent}%`} variant="bg-amber-50 text-amber-700 border-amber-200" />
            <Card title="Total Expenses" value={data.total_expenses} variant="bg-rose-50 text-rose-700 border-rose-200" />
            <Card
              title={data.net_profit < 0 ? "Net Loss" : "Net Profit"}
              value={data.net_profit}
              variant={
                data.net_profit < 0
                  ? "bg-red-50 text-red-700 border-red-200"
                  : "bg-emerald-50 text-emerald-700 border-emerald-200"
              }
            />
          </div>

          <div className="rounded-3xl bg-white shadow-xl border border-gray-200 p-6">
            <table className="w-full text-2xl">
              <tbody>
                {rows.map((r, i) => {
                  if (r.kind === "head") {
                    return (
                      <tr key={i} className="bg-sky-100">
                        <td colSpan={2} className="px-4 py-4 text-xl font-bold text-gray-800">
                          {r.label}
                        </td>
                      </tr>
                    );
                  }
                  if (r.kind === "total") {
                    return (
                      <tr key={i} className="bg-gray-100 border-t-2 border-gray-300">
                        <td className="px-4 py-5 font-bold">{r.label}</td>
                        <td className={`px-4 py-5 text-right font-bold ${toneCls[r.tone] || ""}`}>
                          {money(r.amount)}
                        </td>
                      </tr>
                    );
                  }
                  return (
                    <tr key={i} className="border-b border-gray-100">
                      <td className="px-4 py-4 pl-10 text-gray-700">{r.label}</td>
                      <td className="px-4 py-4 text-right">
                        {r.amount === null ? "" : money(r.amount)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}
    </PageShell>
  );
}
