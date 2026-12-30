import React, { useState } from "react";
import {
  BigButton,
  Field,
  FilterBar,
  PageShell,
  StateBox,
  VoucherBadge,
  downloadCsv,
  downloadPdf,
  inputCls,
  inr,
  makeFilters,
  money,
  resolveRange,
  useLedgerData,
} from "./LedgerShared";

const VOUCHER_TYPES = [
  "opening",
  "sale",
  "receipt",
  "payment",
  "purchase",
  "expense",
  "reversal",
];

export default function DayBook() {
  const [filters, setFilters] = useState({ ...makeFilters(), range: "today" });
  const range = resolveRange(filters.range, filters.from, filters.to);
  const ready = Boolean(range.from && range.to);

  // Any filter change goes back to the first page.
  const updateFilters = (f) => setFilters({ ...f, page: 1 });

  const { data, loading, error, reload } = useLedgerData(
    "day-book",
    {
      from: range.from,
      to: range.to,
      branch_id: filters.branch_id || undefined,
      voucher_type: filters.voucher_type || undefined,
      page: filters.page,
    },
    ready,
  );

  const hasData = Boolean(data && !loading && !error);
  const pager = hasData ? data.data : null;
  const entries = pager ? pager.data : [];

  const flat = () => {
    const out = [];
    entries.forEach((e) =>
      e.lines.forEach((l) =>
        out.push([
          e.entry_date,
          e.entry_number,
          e.voucher_type,
          `${l.account_code} ${l.account_name}`,
          l.debit || "",
          l.credit || "",
          e.narration || "",
        ]),
      ),
    );
    return out;
  };
  const headers = ["Date", "Entry No", "Type", "Account", "Debit", "Credit", "Narration"];

  const exportCsv = () => downloadCsv(`day_book_${range.from}_${range.to}.csv`, headers, flat());
  const exportPdf = () =>
    downloadPdf({
      title: "Day Book",
      subtitle: `${range.from} to ${range.to} (page ${pager.current_page} of ${pager.last_page})`,
      headers,
      rows: flat().map((r) => r.map((v, i) => (i >= 4 && i <= 5 && v !== "" ? inr(v) : v))),
      filename: `day_book_${range.from}_${range.to}.pdf`,
      rightCols: [4, 5],
      landscape: true,
    });

  return (
    <PageShell title="Day Book" subtitle="Every journal entry in date order">
      <FilterBar
        filters={filters}
        setFilters={updateFilters}
        onReload={reload}
        loading={loading}
        onCsv={exportCsv}
        onPdf={exportPdf}
        canExport={hasData && entries.length > 0}
        extra={
          <Field label="Voucher Type">
            <select
              className={inputCls}
              value={filters.voucher_type}
              onChange={(e) => updateFilters({ ...filters, voucher_type: e.target.value })}
            >
              <option value="">All Types</option>
              {VOUCHER_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </Field>
        }
      />

      <StateBox loading={loading} error={error} />

      {hasData && entries.length === 0 && (
        <div className="rounded-3xl border border-gray-200 bg-gray-50 px-6 py-12 text-center text-2xl text-gray-500">
          No entries found for this filter.
        </div>
      )}

      {hasData &&
        entries.map((e) => (
          <div
            key={e.id}
            className={`rounded-3xl bg-white shadow-lg border p-6 mb-6 ${
              e.status === "reversed" ? "border-red-200 opacity-80" : "border-gray-200"
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
              <div className="flex flex-wrap items-center gap-3">
                <span className="text-2xl font-bold text-gray-900">{e.entry_number}</span>
                <VoucherBadge type={e.voucher_type} />
                {e.status === "reversed" && (
                  <span className="px-3 py-1 rounded-full text-base font-semibold bg-red-100 text-red-800 border border-red-300">
                    reversed
                  </span>
                )}
              </div>
              <div className="text-right">
                <div className="text-xl text-gray-600">{e.entry_date}</div>
                <div className="text-2xl font-bold">{money(e.amount)}</div>
              </div>
            </div>

            {e.narration && <p className="text-xl text-gray-600 mb-3">{e.narration}</p>}

            <div className="overflow-x-auto">
              <table className="w-full text-xl">
                <thead>
                  <tr className="bg-sky-100 text-gray-700 text-lg">
                    <th className="px-4 py-3 text-left">Account</th>
                    <th className="px-4 py-3 text-right">Debit</th>
                    <th className="px-4 py-3 text-right">Credit</th>
                  </tr>
                </thead>
                <tbody>
                  {e.lines.map((l, i) => (
                    <tr key={i} className="border-b border-gray-100">
                      <td className="px-4 py-3">
                        {l.account_code} {l.account_name}
                        {l.party_type && (
                          <span className="ml-2 text-base text-gray-500">
                            ({l.party_type} #{l.party_id})
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right">{l.debit > 0 ? inr(l.debit) : ""}</td>
                      <td className="px-4 py-3 text-right">{l.credit > 0 ? inr(l.credit) : ""}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ))}

      {hasData && pager.last_page > 1 && (
        <div className="flex flex-wrap items-center justify-center gap-6 mt-6">
          <BigButton
            onClick={() => setFilters({ ...filters, page: filters.page - 1 })}
            disabled={pager.current_page <= 1}
            color="bg-blue-600 hover:bg-blue-700"
            label="← Previous"
          />
          <span className="text-2xl font-semibold">
            Page {pager.current_page} of {pager.last_page} ({pager.total} entries)
          </span>
          <BigButton
            onClick={() => setFilters({ ...filters, page: filters.page + 1 })}
            disabled={pager.current_page >= pager.last_page}
            color="bg-blue-600 hover:bg-blue-700"
            label="Next →"
          />
        </div>
      )}
    </PageShell>
  );
}
