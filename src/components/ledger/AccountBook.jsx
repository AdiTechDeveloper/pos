import React, { useState } from "react";
import {
  BookTable,
  Card,
  FilterBar,
  Notice,
  PageShell,
  Section,
  StateBox,
  downloadCsv,
  downloadPdf,
  inr,
  makeFilters,
  resolveRange,
  useLedgerData,
} from "./LedgerShared";

function AccountBook({ group, title }) {
  const [filters, setFilters] = useState(makeFilters());
  const range = resolveRange(filters.range, filters.from, filters.to);
  const ready = Boolean(range.from && range.to);

  const { data, loading, error, reload } = useLedgerData(
    "account-book",
    {
      group,
      from: range.from,
      to: range.to,
      branch_id: filters.branch_id || undefined,
    },
    ready,
  );

  const showAccount = group === "expense" || (data?.accounts?.length || 0) > 1;
  const hasData = Boolean(data && !loading && !error);

  const exportRows = () =>
    data.data.map((r) => [
      r.date,
      r.entry_number,
      r.account,
      r.narration || "",
      r.debit || "",
      r.credit || "",
      r.balance,
    ]);
  const headers = ["Date", "Voucher", "Account", "Narration", "Debit", "Credit", "Balance"];

  const exportCsv = () =>
    downloadCsv(`${group}_book_${range.from}_${range.to}.csv`, headers, exportRows());

  const exportPdf = () =>
    downloadPdf({
      title,
      subtitle: `${range.from} to ${range.to}   |   Opening: ${inr(data.opening_balance)}   Closing: ${inr(data.closing_balance)}`,
      headers,
      rows: exportRows().map((r) => r.map((v, i) => (i >= 4 && v !== "" ? inr(v) : v))),
      filename: `${group}_book_${range.from}_${range.to}.pdf`,
      rightCols: [4, 5, 6],
      landscape: true,
    });

  return (
    <PageShell title={title} subtitle="Debit and credit entries with running balance">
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
          {group === "cash" && !filters.branch_id && data.accounts.length > 1 && (
            <Notice tone="amber">
              All branches are combined. Select a branch to see one branch cash book.
            </Notice>
          )}
          {data.closing_balance < 0 && group !== "expense" && (
            <Notice tone="red">
              The closing balance is negative. Check that opening balances and all
              receipts are posted.
            </Notice>
          )}
          {data.truncated && (
            <Notice tone="amber">
              Only the first 5,000 entries are shown. Narrow the date range to see
              the rest.
            </Notice>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-6 mb-10">
            <Card title="Opening Balance" value={data.opening_balance} variant="bg-slate-50 text-slate-700 border-slate-200" />
            <Card title="Total Debit" value={data.total_debit} variant="bg-emerald-50 text-emerald-700 border-emerald-200" />
            <Card title="Total Credit" value={data.total_credit} variant="bg-rose-50 text-rose-700 border-rose-200" />
            <Card title="Closing Balance" value={data.closing_balance} variant="bg-blue-50 text-blue-700 border-blue-200" />
          </div>

          {data.by_account.length > 0 && (
            <Section title="Summary by Account">
              <div className="overflow-x-auto">
                <table className="w-full text-xl">
                  <thead>
                    <tr className="bg-sky-100 text-gray-700 text-lg">
                      <th className="px-4 py-4 text-left">Account</th>
                      <th className="px-4 py-4 text-right">Debit</th>
                      <th className="px-4 py-4 text-right">Credit</th>
                      <th className="px-4 py-4 text-right">Net</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.by_account.map((a) => (
                      <tr key={a.account} className="border-b border-gray-100">
                        <td className="px-4 py-4">{a.account}</td>
                        <td className="px-4 py-4 text-right">{inr(a.debit)}</td>
                        <td className="px-4 py-4 text-right">{inr(a.credit)}</td>
                        <td className={`px-4 py-4 text-right font-semibold ${a.net < 0 ? "text-red-600" : ""}`}>
                          {inr(a.net)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Section>
          )}

          <Section title="Entries">
            <BookTable
              rows={data.data}
              opening={data.opening_balance}
              totalDebit={data.total_debit}
              totalCredit={data.total_credit}
              closing={data.closing_balance}
              showAccount={showAccount}
            />
          </Section>
        </>
      )}
    </PageShell>
  );
}

export const CashBook = () => <AccountBook group="cash" title="Cash Book" />;
export const BankBook = () => <AccountBook group="bank" title="Bank Book" />;
export const ExpenseLedger = () => (
  <AccountBook group="expense" title="Expense Ledger" />
);

export default AccountBook;
