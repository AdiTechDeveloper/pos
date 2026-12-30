import React from "react";
import { Link } from "react-router-dom";
import {
  Card,
  Notice,
  PageShell,
  Section,
  StateBox,
  money,
  resolveRange,
  useLedgerData,
  ymd,
} from "./LedgerShared";

const LINKS = [
  { to: "/ledger/cash-book", label: "Cash Book", color: "bg-emerald-600 hover:bg-emerald-700" },
  { to: "/ledger/bank-book", label: "Bank Book", color: "bg-sky-600 hover:bg-sky-700" },
  { to: "/ledger/expenses", label: "Expense Ledger", color: "bg-amber-600 hover:bg-amber-700" },
  { to: "/ledger/customers", label: "Customer Ledger", color: "bg-indigo-600 hover:bg-indigo-700" },
  { to: "/ledger/suppliers", label: "Supplier Ledger", color: "bg-purple-600 hover:bg-purple-700" },
  { to: "/ledger/profit-loss", label: "Profit & Loss", color: "bg-green-600 hover:bg-green-700" },
  { to: "/ledger/balance-sheet", label: "Balance Sheet", color: "bg-blue-600 hover:bg-blue-700" },
  { to: "/ledger/trial-balance", label: "Trial Balance", color: "bg-slate-600 hover:bg-slate-700" },
  { to: "/ledger/day-book", label: "Day Book", color: "bg-rose-600 hover:bg-rose-700" },
];

const sumBy = (rows, test) =>
  rows.filter((r) => test(r.code)).reduce((s, r) => s + Number(r.amount || 0), 0);

export default function LedgerDashboard() {
  const today = ymd(new Date());
  const month = resolveRange("this_month");

  const checks = useLedgerData("checks", {});
  const sheet = useLedgerData("balance-sheet", { as_on: today });
  const pl = useLedgerData("profit-loss", { from: month.from, to: month.to });

  const loading = checks.loading || sheet.loading || pl.loading;
  const error = checks.error || sheet.error || pl.error;
  const ready = Boolean(checks.data && sheet.data && pl.data && !loading && !error);

  const a = ready ? sheet.data.assets : [];
  const l = ready ? sheet.data.liabilities : [];
  const cash = sumBy(a, (c) => c.startsWith("1110"));
  const bank = sumBy(a, (c) => c === "1121" || c === "1130");
  const receivable = sumBy(a, (c) => c === "1140");
  const inventory = sumBy(a, (c) => c === "1150");
  const payable = sumBy(l, (c) => c === "2110");

  return (
    <PageShell title="Ledger Dashboard" subtitle={`Position as on ${today}`}>
      <StateBox loading={loading} error={error} />

      {ready && (
        <>
          {!checks.data.all_ok && (
            <Notice tone="red">
              Some reconciliation checks failed. Review them below before relying on
              the reports.
            </Notice>
          )}
          {sheet.data.warnings.map((w) => (
            <Notice key={w} tone="amber">
              {w}
            </Notice>
          ))}

          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-6 mb-6">
            <Card title="Cash in Hand" value={cash} variant="bg-emerald-50 text-emerald-700 border-emerald-200" />
            <Card title="Bank Balance" value={bank} variant="bg-sky-50 text-sky-700 border-sky-200" />
            <Card title="Customers Owe You" value={receivable} variant="bg-indigo-50 text-indigo-700 border-indigo-200" />
            <Card title="You Owe Suppliers" value={payable} variant="bg-rose-50 text-rose-700 border-rose-200" />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 mb-10">
            <Card title="Stock Value" value={inventory} variant="bg-amber-50 text-amber-700 border-amber-200" />
            <Card title="Sales This Month" value={pl.data.net_sales} variant="bg-blue-50 text-blue-700 border-blue-200" />
            <Card
              title={pl.data.net_profit < 0 ? "Net Loss This Month" : "Net Profit This Month"}
              value={pl.data.net_profit}
              variant={
                pl.data.net_profit < 0
                  ? "bg-red-50 text-red-700 border-red-200"
                  : "bg-green-50 text-green-700 border-green-200"
              }
            />
          </div>

          <Section title="Reports">
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-5">
              {LINKS.map((x) => (
                <Link
                  key={x.to}
                  to={x.to}
                  className={`flex items-center justify-center h-[80px] rounded-2xl text-2xl font-semibold text-white shadow-md ${x.color}`}
                >
                  {x.label}
                </Link>
              ))}
            </div>
          </Section>

          <Section
            title="Reconciliation Checks"
            right={
              <span
                className={`px-5 py-2 rounded-full text-xl font-semibold border ${
                  checks.data.all_ok
                    ? "bg-green-100 text-green-800 border-green-300"
                    : "bg-red-100 text-red-800 border-red-300"
                }`}
              >
                {checks.data.all_ok ? "All OK" : "Needs attention"}
              </span>
            }
          >
            <div className="overflow-x-auto">
              <table className="w-full text-xl">
                <thead>
                  <tr className="bg-sky-100 text-gray-700 text-lg">
                    <th className="px-4 py-4 text-left">Check</th>
                    <th className="px-4 py-4 text-right">Ledger</th>
                    <th className="px-4 py-4 text-right">POS Tables</th>
                    <th className="px-4 py-4 text-right">Difference</th>
                    <th className="px-4 py-4 text-center">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {checks.data.data.map((c) => (
                    <tr key={c.name} className="border-b border-gray-100">
                      <td className="px-4 py-4">{c.name}</td>
                      <td className="px-4 py-4 text-right">{money(c.ledger)}</td>
                      <td className="px-4 py-4 text-right">{money(c.pos_tables)}</td>
                      <td className={`px-4 py-4 text-right ${c.ok ? "" : "text-red-600 font-bold"}`}>
                        {money(c.difference)}
                      </td>
                      <td className="px-4 py-4 text-center">
                        <span
                          className={`px-4 py-1 rounded-full text-lg font-semibold border ${
                            c.ok
                              ? "bg-green-100 text-green-800 border-green-300"
                              : "bg-red-100 text-red-800 border-red-300"
                          }`}
                        >
                          {c.ok ? "OK" : "Mismatch"}
                        </span>
                      </td>
                    </tr>
                  ))}
                  <tr>
                    <td className="px-4 py-4">Pending posting failures</td>
                    <td colSpan={3} className="px-4 py-4 text-right">
                      {checks.data.pending_posting_failures}
                    </td>
                    <td className="px-4 py-4 text-center">
                      <span
                        className={`px-4 py-1 rounded-full text-lg font-semibold border ${
                          checks.data.pending_posting_failures === 0
                            ? "bg-green-100 text-green-800 border-green-300"
                            : "bg-red-100 text-red-800 border-red-300"
                        }`}
                      >
                        {checks.data.pending_posting_failures === 0 ? "OK" : "Review"}
                      </span>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </Section>
        </>
      )}
    </PageShell>
  );
}
