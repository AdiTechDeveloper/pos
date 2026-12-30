import React, { useMemo, useState } from "react";
import {
  BigButton,
  BookTable,
  Card,
  FilterBar,
  PageShell,
  Section,
  StateBox,
  downloadCsv,
  downloadPdf,
  inputCls,
  inr,
  makeFilters,
  resolveRange,
  useLedgerData,
} from "./LedgerShared";

const CONFIG = {
  customer: {
    title: "Customer Ledger",
    positive: "Receivable",
    negative: "Advance",
    listCard: "Total Receivable",
    listCard2: "Total Advance",
  },
  supplier: {
    title: "Supplier Ledger",
    positive: "Payable",
    negative: "Advance Paid",
    listCard: "Total Payable",
    listCard2: "Total Advance Paid",
  },
};

function PartyLedger({ type }) {
  const cfg = CONFIG[type];
  const [filters, setFilters] = useState(makeFilters());
  const [selected, setSelected] = useState(null); // { id, name }
  const [search, setSearch] = useState("");

  const range = resolveRange(filters.range, filters.from, filters.to);
  const rangeReady = Boolean(range.from && range.to);

  const list = useLedgerData(
    "party",
    { type, to: range.to },
    !selected && rangeReady,
  );
  const statement = useLedgerData(
    "party",
    { type, party_id: selected?.id, from: range.from, to: range.to },
    Boolean(selected) && rangeReady,
  );

  const fmtBalance = (b) =>
    `${inr(Math.abs(b))} ${b < 0 ? cfg.negative : cfg.positive}`;

  const filtered = useMemo(() => {
    const rows = list.data?.data || [];
    const q = search.trim().toLowerCase();
    return q ? rows.filter((r) => r.name.toLowerCase().includes(q)) : rows;
  }, [list.data, search]);

  const active = selected ? statement : list;
  const hasData = Boolean(active.data && !active.loading && !active.error);

  const stmtTotals = useMemo(() => {
    const rows = statement.data?.data || [];
    return {
      debit: rows.reduce((s, r) => s + Number(r.debit || 0), 0),
      credit: rows.reduce((s, r) => s + Number(r.credit || 0), 0),
    };
  }, [statement.data]);

  /* ----------------------------- exports ----------------------------- */

  const exportCsv = () => {
    if (selected) {
      downloadCsv(
        `${type}_statement_${selected.name}_${range.from}_${range.to}.csv`,
        ["Date", "Voucher", "Narration", "Debit", "Credit", "Balance"],
        statement.data.data.map((r) => [r.date, r.entry_number, r.narration || "", r.debit || "", r.credit || "", r.balance]),
      );
    } else {
      downloadCsv(
        `${type}_balances_${range.to}.csv`,
        ["Name", "Debit", "Credit", "Balance"],
        filtered.map((r) => [r.name, r.debit, r.credit, r.balance]),
      );
    }
  };

  const exportPdf = () => {
    if (selected) {
      downloadPdf({
        title: `${cfg.title} - ${selected.name}`,
        subtitle: `${range.from} to ${range.to}   |   Opening: ${fmtBalance(statement.data.opening_balance)}   Closing: ${fmtBalance(statement.data.closing_balance)}`,
        headers: ["Date", "Voucher", "Narration", "Debit", "Credit", "Balance"],
        rows: statement.data.data.map((r) => [
          r.date,
          r.entry_number,
          r.narration || "",
          r.debit ? inr(r.debit) : "",
          r.credit ? inr(r.credit) : "",
          fmtBalance(r.balance),
        ]),
        filename: `${type}_statement_${range.from}_${range.to}.pdf`,
        rightCols: [3, 4, 5],
      });
    } else {
      downloadPdf({
        title: `${cfg.title} - Balances`,
        subtitle: `As on ${range.to}`,
        headers: ["Name", "Debit", "Credit", "Balance"],
        rows: filtered.map((r) => [r.name, inr(r.debit), inr(r.credit), fmtBalance(r.balance)]),
        filename: `${type}_balances_${range.to}.pdf`,
        rightCols: [1, 2, 3],
      });
    }
  };

  return (
    <PageShell
      title={selected ? `${cfg.title} - ${selected.name}` : cfg.title}
      subtitle={
        selected
          ? "Full statement with running balance"
          : `Balances as on ${range.to || "-"}. Tap a name to open the statement.`
      }
    >
      <FilterBar
        filters={filters}
        setFilters={setFilters}
        showBranch={false}
        onReload={active.reload}
        loading={active.loading}
        onCsv={exportCsv}
        onPdf={exportPdf}
        canExport={hasData}
      />

      {selected && (
        <div className="mb-6">
          <BigButton
            onClick={() => setSelected(null)}
            color="bg-blue-600 hover:bg-blue-700"
            label="← Back to list"
          />
        </div>
      )}

      <StateBox loading={active.loading} error={active.error} />

      {/* ------------------------- list mode ------------------------- */}
      {!selected && hasData && (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 mb-10">
            <Card title={cfg.listCard} value={list.data.total_outstanding} variant="bg-rose-50 text-rose-700 border-rose-200" />
            <Card title={cfg.listCard2} value={list.data.total_advance} variant="bg-emerald-50 text-emerald-700 border-emerald-200" />
          </div>

          <Section title={`${type === "customer" ? "Customers" : "Suppliers"} (${filtered.length})`}>
            <input
              className={`${inputCls} mb-5`}
              placeholder="Search by name..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <div className="overflow-x-auto">
              <table className="w-full text-xl">
                <thead>
                  <tr className="bg-sky-100 text-gray-700 text-lg">
                    <th className="px-4 py-4 text-left">Name</th>
                    <th className="px-4 py-4 text-right">Debit</th>
                    <th className="px-4 py-4 text-right">Credit</th>
                    <th className="px-4 py-4 text-right">Balance</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.length === 0 && (
                    <tr>
                      <td colSpan={4} className="px-4 py-10 text-center text-gray-500">
                        No outstanding balances.
                      </td>
                    </tr>
                  )}
                  {filtered.map((r) => (
                    <tr
                      key={r.party_id}
                      onClick={() => setSelected({ id: r.party_id, name: r.name })}
                      className="border-b border-gray-100 hover:bg-blue-50 cursor-pointer"
                    >
                      <td className="px-4 py-5 font-semibold text-blue-700">{r.name}</td>
                      <td className="px-4 py-5 text-right">{inr(r.debit)}</td>
                      <td className="px-4 py-5 text-right">{inr(r.credit)}</td>
                      <td
                        className={`px-4 py-5 text-right font-semibold whitespace-nowrap ${
                          r.balance < 0 ? "text-emerald-700" : "text-rose-700"
                        }`}
                      >
                        {fmtBalance(r.balance)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Section>
        </>
      )}

      {/* ---------------------- statement mode ----------------------- */}
      {selected && hasData && (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-6 mb-10">
            <Card raw title="Opening Balance" value={fmtBalance(statement.data.opening_balance)} variant="bg-slate-50 text-slate-700 border-slate-200" />
            <Card title="Total Debit" value={stmtTotals.debit} variant="bg-emerald-50 text-emerald-700 border-emerald-200" />
            <Card title="Total Credit" value={stmtTotals.credit} variant="bg-rose-50 text-rose-700 border-rose-200" />
            <Card raw title="Closing Balance" value={fmtBalance(statement.data.closing_balance)} variant="bg-blue-50 text-blue-700 border-blue-200" />
          </div>

          <Section title="Statement">
            <BookTable
              rows={statement.data.data}
              opening={statement.data.opening_balance}
              totalDebit={stmtTotals.debit}
              totalCredit={stmtTotals.credit}
              closing={statement.data.closing_balance}
              fmtBalance={fmtBalance}
            />
          </Section>
        </>
      )}
    </PageShell>
  );
}

export const CustomerLedger = () => <PartyLedger type="customer" />;
export const SupplierLedger = () => <PartyLedger type="supplier" />;

export default PartyLedger;
