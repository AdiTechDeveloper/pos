import React, { useState } from "react";
import {
  FilterBar,
  Notice,
  PageShell,
  StateBox,
  downloadCsv,
  downloadPdf,
  inr,
  makeFilters,
  useLedgerData,
} from "./LedgerShared";

export default function TrialBalance() {
  const [filters, setFilters] = useState(makeFilters());
  const { data, loading, error, reload } = useLedgerData(
    "trial-balance",
    { as_on: filters.as_on, branch_id: filters.branch_id || undefined },
    Boolean(filters.as_on),
  );
  const hasData = Boolean(data && !loading && !error);
  const balanced =
    hasData && Math.abs(data.totals.debit_balance - data.totals.credit_balance) < 0.01;

  const exportRows = () => [
    ...data.data.map((r) => [r.code, r.name, r.debit_balance || "", r.credit_balance || ""]),
    ["", "TOTAL", data.totals.debit_balance, data.totals.credit_balance],
  ];

  const exportCsv = () =>
    downloadCsv(`trial_balance_${data.as_on}.csv`, ["Code", "Account", "Debit", "Credit"], exportRows());

  const exportPdf = () =>
    downloadPdf({
      title: "Trial Balance",
      subtitle: `As on ${data.as_on}`,
      headers: ["Code", "Account", "Debit", "Credit"],
      rows: exportRows().map((r) => [r[0], r[1], r[2] === "" ? "" : inr(r[2]), r[3] === "" ? "" : inr(r[3])]),
      filename: `trial_balance_${data.as_on}.pdf`,
      rightCols: [2, 3],
    });

  const th = "px-4 py-4 text-lg font-semibold text-gray-700 bg-sky-100";
  const td = "px-4 py-4 text-xl";

  return (
    <PageShell title="Trial Balance" subtitle="Closing debit and credit balance of every account">
      <FilterBar
        filters={filters}
        setFilters={setFilters}
        mode="asOn"
        onReload={reload}
        loading={loading}
        onCsv={exportCsv}
        onPdf={exportPdf}
        canExport={hasData}
      />

      <StateBox loading={loading} error={error} />

      {hasData && (
        <>
          <Notice tone={balanced ? "green" : "red"}>
            {balanced
              ? "Trial balance is balanced: total debit equals total credit."
              : "Trial balance does not match. Review the reconciliation checks on the Ledger Dashboard."}
          </Notice>

          <div className="rounded-3xl bg-white shadow-xl border border-gray-200 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr>
                    <th className={`${th} text-left`}>Code</th>
                    <th className={`${th} text-left`}>Account</th>
                    <th className={`${th} text-right`}>Debit</th>
                    <th className={`${th} text-right`}>Credit</th>
                  </tr>
                </thead>
                <tbody>
                  {data.data.map((r) => (
                    <tr key={r.account_id} className="border-b border-gray-100 hover:bg-gray-50">
                      <td className={`${td} whitespace-nowrap`}>{r.code}</td>
                      <td className={td}>{r.name}</td>
                      <td className={`${td} text-right`}>{r.debit_balance ? inr(r.debit_balance) : ""}</td>
                      <td className={`${td} text-right`}>{r.credit_balance ? inr(r.credit_balance) : ""}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="bg-gray-100 border-t-2 border-gray-300 font-bold">
                    <td className={td} colSpan={2}>Total</td>
                    <td className={`${td} text-right`}>{inr(data.totals.debit_balance)}</td>
                    <td className={`${td} text-right`}>{inr(data.totals.credit_balance)}</td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>
        </>
      )}
    </PageShell>
  );
}
