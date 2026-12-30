import React, { useState } from "react";
import {
  Card,
  FilterBar,
  Notice,
  PageShell,
  StateBox,
  downloadCsv,
  downloadPdf,
  inr,
  makeFilters,
  money,
  useLedgerData,
} from "./LedgerShared";

const visible = (rows) => rows.filter((r) => Math.abs(r.amount) >= 0.005);

function Column({ title, groups, total, totalLabel }) {
  return (
    <div className="rounded-3xl bg-white shadow-xl border border-gray-200 p-6">
      <h2 className="text-3xl font-semibold text-gray-900 mb-4">{title}</h2>
      <table className="w-full text-2xl">
        <tbody>
          {groups.map((g) => (
            <React.Fragment key={g.label}>
              <tr className="bg-sky-100">
                <td colSpan={2} className="px-4 py-3 text-xl font-bold text-gray-800">
                  {g.label}
                </td>
              </tr>
              {g.rows.length === 0 && (
                <tr>
                  <td colSpan={2} className="px-4 py-3 pl-8 text-gray-400">
                    None
                  </td>
                </tr>
              )}
              {g.rows.map((r) => (
                <tr key={`${g.label}-${r.name}`} className="border-b border-gray-100">
                  <td className="px-4 py-4 pl-8 text-gray-700">{r.name}</td>
                  <td className={`px-4 py-4 text-right ${r.amount < 0 ? "text-red-600" : ""}`}>
                    {money(r.amount)}
                  </td>
                </tr>
              ))}
            </React.Fragment>
          ))}
          <tr className="bg-gray-100 border-t-2 border-gray-300">
            <td className="px-4 py-5 font-bold">{totalLabel}</td>
            <td className="px-4 py-5 text-right font-bold">{money(total)}</td>
          </tr>
        </tbody>
      </table>
    </div>
  );
}

export default function BalanceSheet() {
  const [filters, setFilters] = useState(makeFilters());
  const { data, loading, error, reload } = useLedgerData(
    "balance-sheet",
    { as_on: filters.as_on },
    Boolean(filters.as_on),
  );
  const hasData = Boolean(data && !loading && !error);

  let liabilityGroups = [];
  let assetGroups = [];
  if (hasData) {
    assetGroups = [{ label: "Current Assets", rows: visible(data.assets) }];
    liabilityGroups = [
      { label: "Liabilities", rows: visible(data.liabilities) },
      {
        label: "Equity",
        rows: [
          ...visible(data.equity),
          { name: "Net Profit (since start)", amount: data.net_profit_since_start },
        ],
      },
    ];
  }

  const flat = () => {
    const out = [];
    [...assetGroups.map((g) => ["Assets", g]), ...liabilityGroups.map((g) => [g.label, g])].forEach(
      ([section, g]) => g.rows.forEach((r) => out.push([section, r.name, r.amount])),
    );
    out.push(["Assets", "TOTAL ASSETS", data.total_assets]);
    out.push(["Liabilities", "TOTAL LIABILITIES", data.total_liabilities]);
    out.push(["Equity", "TOTAL EQUITY", data.total_equity]);
    return out;
  };

  const exportCsv = () =>
    downloadCsv(`balance_sheet_${data.as_on}.csv`, ["Section", "Particulars", "Amount"], flat());

  const exportPdf = () =>
    downloadPdf({
      title: "Balance Sheet",
      subtitle: `As on ${data.as_on}`,
      headers: ["Section", "Particulars", "Amount"],
      rows: flat().map((r) => [r[0], r[1], inr(r[2])]),
      filename: `balance_sheet_${data.as_on}.pdf`,
      rightCols: [2],
    });

  return (
    <PageShell title="Balance Sheet" subtitle="What the business owns and owes on a given date">
      <FilterBar
        filters={filters}
        setFilters={setFilters}
        mode="asOn"
        showBranch={false}
        onReload={reload}
        loading={loading}
        onCsv={exportCsv}
        onPdf={exportPdf}
        canExport={hasData}
      />

      <StateBox loading={loading} error={error} />

      {hasData && (
        <>
          {Math.abs(data.difference) >= 0.01 ? (
            <Notice tone="red">
              The balance sheet is out of balance by {money(data.difference)}. Open
              Ledger Dashboard and review the reconciliation checks.
            </Notice>
          ) : (
            <Notice tone="green">Balanced: Assets equal Liabilities plus Equity.</Notice>
          )}
          {data.warnings.map((w) => (
            <Notice key={w} tone="amber">
              {w}
            </Notice>
          ))}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 mb-10">
            <Card title="Total Assets" value={data.total_assets} variant="bg-blue-50 text-blue-700 border-blue-200" />
            <Card title="Total Liabilities" value={data.total_liabilities} variant="bg-rose-50 text-rose-700 border-rose-200" />
            <Card title="Total Equity" value={data.total_equity} variant="bg-emerald-50 text-emerald-700 border-emerald-200" />
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
            <Column
              title="Liabilities & Equity"
              groups={liabilityGroups}
              total={data.total_liabilities + data.total_equity}
              totalLabel="Total"
            />
            <Column
              title="Assets"
              groups={assetGroups}
              total={data.total_assets}
              totalLabel="Total"
            />
          </div>
        </>
      )}
    </PageShell>
  );
}
