import React, { useCallback, useEffect, useState } from "react";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { RefreshCw, FileSpreadsheet, FileDown } from "lucide-react";
import Layout from "../layout";
import { useAppData } from "../../context/AppDataContext";
import { ledgerGet } from "../../utils/api";

/* ------------------------------------------------------------------ */
/* Formatting helpers                                                  */
/* ------------------------------------------------------------------ */

export const inr = (n) =>
  Number(n || 0).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

export const money = (n) => `₹${inr(n)}`;

const pad = (n) => String(n).padStart(2, "0");

export const ymd = (d) =>
  `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

export const RANGE_OPTIONS = [
  { value: "today", label: "Today" },
  { value: "yesterday", label: "Yesterday" },
  { value: "last_7_days", label: "Last 7 Days" },
  { value: "this_month", label: "This Month" },
  { value: "last_month", label: "Last Month" },
  { value: "this_fy", label: "This Financial Year" },
  { value: "custom", label: "Custom" },
];

export function resolveRange(range, customFrom, customTo) {
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());

  switch (range) {
    case "today":
      return { from: ymd(today), to: ymd(today) };
    case "yesterday": {
      const y = new Date(today);
      y.setDate(y.getDate() - 1);
      return { from: ymd(y), to: ymd(y) };
    }
    case "last_7_days": {
      const s = new Date(today);
      s.setDate(s.getDate() - 6);
      return { from: ymd(s), to: ymd(today) };
    }
    case "last_month": {
      const first = new Date(today.getFullYear(), today.getMonth() - 1, 1);
      const last = new Date(today.getFullYear(), today.getMonth(), 0);
      return { from: ymd(first), to: ymd(last) };
    }
    case "this_fy": {
      const startYear =
        today.getMonth() >= 3 ? today.getFullYear() : today.getFullYear() - 1;
      return { from: `${startYear}-04-01`, to: ymd(today) };
    }
    case "custom":
      return { from: customFrom, to: customTo };
    case "this_month":
    default:
      return {
        from: ymd(new Date(today.getFullYear(), today.getMonth(), 1)),
        to: ymd(today),
      };
  }
}

export const makeFilters = () => ({
  range: "this_month",
  from: "",
  to: "",
  as_on: ymd(new Date()),
  branch_id: "",
  voucher_type: "",
  page: 1,
});

/* ------------------------------------------------------------------ */
/* Data hook                                                           */
/* ------------------------------------------------------------------ */

export function useLedgerData(path, params, ready = true) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [tick, setTick] = useState(0);
  const key = JSON.stringify(params);

  useEffect(() => {
    if (!ready) return undefined;
    let cancelled = false;
    setLoading(true);
    setError(null);

    ledgerGet(path, params)
      .then((res) => {
        if (!cancelled) setData(res.data);
      })
      .catch((err) => {
        if (!cancelled) {
          setData(null);
          setError(
            err.response?.data?.message || "Unable to load this report.",
          );
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [path, key, ready, tick]);

  const reload = useCallback(() => setTick((t) => t + 1), []);

  return { data, loading, error, reload };
}

/* ------------------------------------------------------------------ */
/* Export helpers                                                      */
/* ------------------------------------------------------------------ */

export function downloadCsv(filename, headers, rows) {
  const esc = (v) => {
    const s = v === null || v === undefined ? "" : String(v);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const csv = [headers, ...rows].map((r) => r.map(esc).join(",")).join("\n");
  const blob = new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export function downloadPdf({
  title,
  subtitle,
  headers,
  rows,
  filename,
  rightCols = [],
  landscape = false,
}) {
  const doc = new jsPDF({ orientation: landscape ? "landscape" : "portrait" });
  doc.setFontSize(14);
  doc.text(title, 14, 15);
  if (subtitle) {
    doc.setFontSize(10);
    doc.text(subtitle, 14, 22);
  }
  const columnStyles = {};
  rightCols.forEach((i) => {
    columnStyles[i] = { halign: "right" };
  });
  autoTable(doc, {
    head: [headers],
    body: rows,
    startY: subtitle ? 27 : 22,
    styles: { fontSize: 9 },
    columnStyles,
  });
  doc.save(filename);
}

/* ------------------------------------------------------------------ */
/* Layout pieces                                                       */
/* ------------------------------------------------------------------ */

export const PageShell = ({ title, subtitle, children }) => (
  <Layout>
    <div className="p-8 bg-white min-h-screen text-gray-900">
      <div className="flex items-center flex-wrap justify-between mb-6">
        <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
          <span
            style={{
              width: "5px",
              height: "34px",
              borderRadius: "999px",
              background: "linear-gradient(180deg, #2f63f6, #1f49dd)",
              display: "inline-block",
            }}
          />
          <div>
            <h3
              style={{
                fontSize: "24px",
                fontWeight: 800,
                color: "#111827",
                margin: 0,
                lineHeight: 1.2,
              }}
            >
              {title}
            </h3>
            {subtitle && (
              <p className="text-base text-gray-500 mt-1">{subtitle}</p>
            )}
          </div>
        </div>
      </div>
      {children}
    </div>
  </Layout>
);

export const StateBox = ({ loading, error }) => {
  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <div className="text-center">
          <div className="mx-auto mb-5 h-16 w-16 rounded-full border-4 border-blue-100 border-t-blue-600 animate-spin" />
          <p className="text-2xl font-semibold text-gray-900">Loading...</p>
        </div>
      </div>
    );
  }
  if (error) {
    return (
      <div className="rounded-3xl border border-red-200 bg-red-50 px-6 py-8 text-center">
        <p className="text-2xl font-semibold text-red-700">{error}</p>
      </div>
    );
  }
  return null;
};

export const Card = ({ title, value, sub, variant = "bg-blue-50 text-blue-700 border-blue-200", raw = false }) => (
  <div
    className={`${variant} p-6 rounded-3xl shadow-lg border hover:-translate-y-1 transform transition-all duration-300`}
  >
    <p className="text-xl font-semibold text-gray-700 mb-2">{title}</p>
    <h2 className="text-3xl font-bold text-gray-900">
      {raw ? value : money(value)}
    </h2>
    {sub && <p className="text-base text-gray-600 mt-2">{sub}</p>}
  </div>
);

export const Section = ({ title, right, children }) => (
  <div className="mb-10">
    <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
      <h2 className="text-3xl font-semibold text-gray-900">{title}</h2>
      {right}
    </div>
    <div className="rounded-3xl bg-white shadow-xl border border-gray-200 p-6">
      {children}
    </div>
  </div>
);

export const Notice = ({ tone = "amber", children }) => {
  const tones = {
    amber: "bg-amber-50 border-amber-300 text-amber-800",
    red: "bg-red-50 border-red-300 text-red-800",
    green: "bg-green-50 border-green-300 text-green-800",
  };
  return (
    <div className={`rounded-2xl border px-5 py-4 mb-4 text-xl ${tones[tone]}`}>
      {children}
    </div>
  );
};

export const BigButton = ({ onClick, color, icon: Icon, label, disabled, title }) => (
  <button
    type="button"
    onClick={onClick}
    disabled={disabled}
    title={title || label}
    className={`flex items-center justify-center gap-3 h-[60px] px-6 rounded-2xl text-xl font-semibold text-white shadow-md transition-colors disabled:opacity-50 ${color}`}
  >
    {Icon && <Icon size={24} />}
    {label}
  </button>
);

export const Field = ({ label, children }) => (
  <div className="shrink-0">
    <label className="text-2xl font-semibold text-gray-900">{label}</label>
    <div className="mt-3">{children}</div>
  </div>
);

export const inputCls =
  "block w-full rounded-2xl border border-gray-300 px-4 py-4 text-2xl bg-white";

/* ------------------------------------------------------------------ */
/* Filter bar                                                          */
/* ------------------------------------------------------------------ */

export function FilterBar({
  filters,
  setFilters,
  mode = "range", // "range" | "asOn"
  showBranch = true,
  extra = null,
  onCsv,
  onPdf,
  onReload,
  loading,
  canExport = true,
}) {
  const appData = useAppData();
  const branches = appData?.branches || [];

  useEffect(() => {
    appData?.loadBranches?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const set = (patch) => setFilters({ ...filters, ...patch });

  return (
    <div className="bg-white rounded-3xl shadow-xl border border-gray-200 p-6 mb-10">
      <div className="flex flex-wrap items-end justify-between gap-6">
        <div className="flex flex-wrap items-end gap-6">
          {mode === "range" && (
            <Field label="Date Range">
              <select
                className={inputCls}
                value={filters.range}
                onChange={(e) => set({ range: e.target.value })}
              >
                {RANGE_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            </Field>
          )}

          {mode === "asOn" && (
            <Field label="As On Date">
              <input
                type="date"
                className={inputCls}
                value={filters.as_on}
                onChange={(e) => set({ as_on: e.target.value })}
              />
            </Field>
          )}

          {showBranch && (
            <Field label="Branch">
              <select
                className={inputCls}
                value={filters.branch_id}
                onChange={(e) => set({ branch_id: e.target.value })}
              >
                <option value="">All Branches</option>
                {branches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
            </Field>
          )}

          {extra}
        </div>

        <div className="flex flex-wrap gap-4 shrink-0">
          <BigButton
            onClick={() => {
              setFilters(makeFilters());
              onReload && onReload();
            }}
            color="bg-gray-600 hover:bg-gray-700"
            label="Reset"
          />
          <BigButton
            onClick={onReload}
            color="bg-green-600 hover:bg-green-700"
            icon={() => <RefreshCw size={24} className={loading ? "animate-spin" : ""} />}
            label="Refresh"
          />
          {onCsv && (
            <BigButton
              onClick={onCsv}
              disabled={!canExport}
              color="bg-green-500 hover:bg-green-700"
              icon={FileSpreadsheet}
              label="CSV"
            />
          )}
          {onPdf && (
            <BigButton
              onClick={onPdf}
              disabled={!canExport}
              color="bg-red-500 hover:bg-red-700"
              icon={FileDown}
              label="PDF"
            />
          )}
        </div>
      </div>

      {mode === "range" && filters.range === "custom" && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mt-6">
          <Field label="From">
            <input
              type="date"
              className={inputCls}
              value={filters.from}
              onChange={(e) => set({ from: e.target.value })}
            />
          </Field>
          <Field label="To">
            <input
              type="date"
              className={inputCls}
              value={filters.to}
              onChange={(e) => set({ to: e.target.value })}
            />
          </Field>
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Book table (cash book, bank book, party statements)                 */
/* ------------------------------------------------------------------ */

const VOUCHER_COLORS = {
  opening: "bg-slate-100 text-slate-700 border-slate-300",
  sale: "bg-blue-100 text-blue-800 border-blue-300",
  receipt: "bg-green-100 text-green-800 border-green-300",
  payment: "bg-orange-100 text-orange-800 border-orange-300",
  purchase: "bg-indigo-100 text-indigo-800 border-indigo-300",
  expense: "bg-amber-100 text-amber-800 border-amber-300",
  reversal: "bg-red-100 text-red-800 border-red-300",
};

export const VoucherBadge = ({ type }) => (
  <span
    className={`px-3 py-1 rounded-full text-base font-semibold border ${
      VOUCHER_COLORS[type] || "bg-gray-100 text-gray-700 border-gray-300"
    }`}
  >
    {type}
  </span>
);

const defaultBalance = (b) => `${inr(Math.abs(b))} ${b < 0 ? "Cr" : "Dr"}`;

export function BookTable({
  rows,
  opening,
  totalDebit,
  totalCredit,
  closing,
  showAccount = false,
  fmtBalance = defaultBalance,
  openingLabel = "Opening Balance",
}) {
  const [limit, setLimit] = useState(200);
  const visible = rows.slice(0, limit);
  const th = "px-4 py-4 text-left text-lg font-semibold text-gray-700 bg-sky-100";
  const td = "px-4 py-4 text-xl text-gray-800 align-top";

  return (
    <div className="bg-white shadow-xl border border-gray-200 rounded-xl overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full">
          <thead>
            <tr>
              <th className={th}>Date</th>
              <th className={th}>Voucher</th>
              {showAccount && <th className={th}>Account</th>}
              <th className={th}>Narration</th>
              <th className={`${th} text-right`}>Debit</th>
              <th className={`${th} text-right`}>Credit</th>
              <th className={`${th} text-right`}>Balance</th>
            </tr>
          </thead>
          <tbody>
            <tr className="bg-gray-50 border-b border-gray-200">
              <td className={`${td} font-semibold`} colSpan={showAccount ? 6 : 5}>
                {openingLabel}
              </td>
              <td className={`${td} text-right font-semibold`}>
                {fmtBalance(opening)}
              </td>
            </tr>

            {visible.length === 0 && (
              <tr>
                <td
                  className="px-4 py-10 text-center text-xl text-gray-500"
                  colSpan={showAccount ? 7 : 6}
                >
                  No entries in this period.
                </td>
              </tr>
            )}

            {visible.map((r, i) => (
              <tr key={`${r.entry_number}-${i}`} className="border-b border-gray-100 hover:bg-gray-50">
                <td className={`${td} whitespace-nowrap`}>{r.date}</td>
                <td className={td}>
                  <div className="font-semibold">{r.entry_number}</div>
                  <VoucherBadge type={r.voucher_type} />
                </td>
                {showAccount && <td className={td}>{r.account}</td>}
                <td className={td}>{r.narration}</td>
                <td className={`${td} text-right`}>
                  {r.debit ? inr(r.debit) : ""}
                </td>
                <td className={`${td} text-right`}>
                  {r.credit ? inr(r.credit) : ""}
                </td>
                <td
                  className={`${td} text-right font-semibold whitespace-nowrap ${
                    r.balance < 0 ? "text-red-600" : ""
                  }`}
                >
                  {fmtBalance(r.balance)}
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="bg-gray-100 border-t-2 border-gray-200 font-bold text-gray-900">
              <td className={td} colSpan={showAccount ? 4 : 3}>
                Total
              </td>
              <td className={`${td} text-right`}>{inr(totalDebit)}</td>
              <td className={`${td} text-right`}>{inr(totalCredit)}</td>
              <td className={`${td} text-right whitespace-nowrap`}>
                {fmtBalance(closing)}
              </td>
            </tr>
          </tfoot>
        </table>
      </div>

      {rows.length > limit && (
        <div className="p-4 text-center">
          <BigButton
            onClick={() => setLimit(limit + 200)}
            color="bg-blue-600 hover:bg-blue-700"
            label={`Show more (${rows.length - limit} remaining)`}
          />
        </div>
      )}
    </div>
  );
}
