import React, { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import axios from "axios";
import { toast } from "react-toastify";
import {
  X,
  Wallet,
  Banknote,
  Smartphone,
  Landmark,
  ArrowLeftRight,
  Check,
} from "lucide-react";

const BASE_URL = process.env.REACT_APP_API_BASE_URL;

const getAuthHeader = () => {
  const user_detail = localStorage.getItem("user_detail");
  const user = user_detail ? JSON.parse(user_detail) : null;
  return user?.token
    ? { Accept: "application/json", Authorization: `Bearer ${user.token}` }
    : {};
};

const rupee = (v) =>
  `₹${Number(v || 0).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

const fmtDate = (d) =>
  d
    ? new Date(d).toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      })
    : "-";

const todayISO = () => {
  const d = new Date();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${m}-${day}`;
};

const toPaise = (v) => Math.round((parseFloat(v) || 0) * 100);

// Same rules as the purchase bill screen
const REF_PATTERN = /^[A-Za-z0-9][A-Za-z0-9/\-_. #]*$/;
const cleanRef = (v) =>
  String(v ?? "")
    .replace(/[^A-Za-z0-9/\-_. #]/g, "")
    .replace(/\s{2,}/g, " ")
    .replace(/^[^A-Za-z0-9]+/, "")
    .slice(0, 50);

const MODES = [
  { key: "cash", label: "Cash", Icon: Banknote },
  { key: "online", label: "Online", Icon: Smartphone },
  { key: "bank", label: "Bank", Icon: Landmark },
  { key: "split", label: "Split", Icon: ArrowLeftRight },
];

const inputCls =
  "w-full p-3 text-xl font-semibold text-slate-900 border-2 border-slate-200 rounded-xl outline-none focus:border-blue-500";

export default function SupplierPayModal({
  supplier,
  bills,
  preselectedBillIds,
  outstandingTotal,
  onClose,
  onSuccess,
}) {
  // Oldest bill first: this is also the order the server uses to apply the money
  const unpaid = useMemo(
    () =>
      (bills || [])
        .filter((b) => b.due_amount > 0)
        .sort((a, b) =>
          a.bill_date === b.bill_date
            ? a.id - b.id
            : a.bill_date < b.bill_date
              ? -1
              : 1,
        ),
    [bills],
  );

  const [selected, setSelected] = useState(() =>
    preselectedBillIds && preselectedBillIds.length
      ? preselectedBillIds
      : unpaid.map((b) => b.id),
  );
  const [mode, setMode] = useState("cash");
  const [amount, setAmount] = useState("");
  const [amountTouched, setAmountTouched] = useState(false);
  const [splits, setSplits] = useState({ cash: "", online: "", bank: "" });
  const [refs, setRefs] = useState({ online: "", bank: "" });
  const [date, setDate] = useState(todayISO());
  const [remarks, setRemarks] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const selectedBills = unpaid.filter((b) => selected.includes(b.id));
  const selectedDuePaise = selectedBills.reduce(
    (a, b) => a + toPaise(b.due_amount),
    0,
  );

  // Stop the page behind the popup from scrolling while it is open
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, []);

  // Keep the amount equal to the selected bills' due until the user types their own amount
  useEffect(() => {
    if (!amountTouched) {
      setAmount(selectedDuePaise ? (selectedDuePaise / 100).toFixed(2) : "");
    }
  }, [selectedDuePaise, amountTouched]);

  const splitSumPaise =
    toPaise(splits.cash) + toPaise(splits.online) + toPaise(splits.bank);
  const payPaise = toPaise(amount);
  const unassignedPaise = payPaise - splitSumPaise;

  const error = useMemo(() => {
    if (!selectedBills.length) return "Select at least one bill to pay.";
    if (payPaise <= 0) return "Enter the amount you are paying.";
    if (payPaise > selectedDuePaise)
      return `Amount is more than the selected bills' due (${rupee(selectedDuePaise / 100)}).`;
    if (date > todayISO()) return "Payment date cannot be in the future.";

    const needRef = mode === "split" ? ["online", "bank"] : [mode];
    for (const m of needRef) {
      if (m === "cash") continue;
      const active = mode === "split" ? toPaise(splits[m]) > 0 : true;
      if (!active) continue;
      const r = (refs[m] || "").trim();
      if (r.length < 4 || !REF_PATTERN.test(r))
        return `Enter a reference / transaction ID (min 4 characters) for the ${m} payment.`;
    }

    if (mode === "split") {
      if (splitSumPaise !== payPaise)
        return unassignedPaise > 0
          ? `${rupee(unassignedPaise / 100)} is not assigned to any payment mode yet.`
          : `Split amounts are ${rupee(Math.abs(unassignedPaise) / 100)} more than the total.`;
    }
    return null;
  }, [
    selectedBills.length,
    payPaise,
    selectedDuePaise,
    date,
    mode,
    refs,
    splits,
    splitSumPaise,
    unassignedPaise,
  ]);

  // Preview of how the money will be applied (oldest bill first)
  const preview = useMemo(() => {
    let left = Math.max(0, Math.min(payPaise, selectedDuePaise));
    return selectedBills
      .map((b) => {
        const due = toPaise(b.due_amount);
        const apply = Math.min(due, left);
        left -= apply;
        return { ...b, duePaise: due, apply, after: due - apply };
      })
      .filter((x) => x.apply > 0);
  }, [selectedBills, payPaise, selectedDuePaise]);

  const toggle = (id) =>
    setSelected((cur) =>
      cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id],
    );

  const allSelected = unpaid.length > 0 && selected.length === unpaid.length;

  const selectOverdue = () => {
    setAmountTouched(false);
    setSelected(unpaid.filter((b) => b.days_overdue > 0).map((b) => b.id));
  };

  const submit = async () => {
    if (error || submitting) return;
    setSubmitting(true);

    const payments =
      mode === "split"
        ? ["cash", "online", "bank"]
            .filter((m) => toPaise(splits[m]) > 0)
            .map((m) => ({
              method: m,
              amount: toPaise(splits[m]) / 100,
              reference: m === "cash" ? null : refs[m].trim(),
            }))
        : [
            {
              method: mode,
              amount: payPaise / 100,
              reference: mode === "cash" ? null : refs[mode].trim(),
            },
          ];

    try {
      const res = await axios.post(
        `${BASE_URL}/api/suppliers/${supplier.id}/payments`,
        {
          payments,
          bill_ids: selectedBills.map((b) => b.id),
          payment_date: date,
          remarks: remarks.trim() || null,
        },
        { headers: getAuthHeader() },
      );
      toast.success(res.data.message || "Payment recorded");
      onSuccess?.();
    } catch (e) {
      const errs = e.response?.data?.errors;
      const first = errs ? Object.values(errs)[0]?.[0] : null;
      toast.error(first || e.response?.data?.message || "Payment failed");
    } finally {
      setSubmitting(false);
    }
  };

  const outstandingAfter =
    Math.max(0, toPaise(outstandingTotal) - Math.min(payPaise, selectedDuePaise)) /
    100;

  // Rendered into document.body so the sidebar / header (z-index 999-1100) can never cover it
  return createPortal(
    <div
      className="fixed inset-0 bg-black/50 flex items-center justify-center p-4"
      style={{ zIndex: 2000 }}
    >
      <div
        className="bg-white rounded-3xl shadow-2xl w-full overflow-hidden flex flex-col"
        style={{ maxWidth: 1020, maxHeight: "92vh" }}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-7 py-5 border-b border-slate-200">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-blue-100 flex items-center justify-center text-blue-700">
              <Wallet size={20} />
            </div>
            <div>
              <h2 className="text-2xl font-extrabold text-slate-900">
                Pay Supplier
              </h2>
              <p className="text-xl text-slate-500 font-medium">
                {supplier.name} · Outstanding {rupee(outstandingTotal)}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-500 hover:text-slate-700"
            style={{ border: "none", background: "transparent", cursor: "pointer" }}
          >
            <X size={22} />
          </button>
        </div>

        {/* Body */}
        <div className="grid grid-cols-1 md:grid-cols-2 overflow-y-auto">
          {/* Bills */}
          <div className="p-7 md:border-r border-slate-200 flex flex-col gap-3">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <div className="text-2xl font-bold text-slate-700">
                Bills to pay
              </div>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setAmountTouched(false);
                    setSelected(allSelected ? [] : unpaid.map((b) => b.id));
                  }}
                  className="text-xl font-semibold text-blue-600"
                  style={{ border: "none", background: "transparent", cursor: "pointer" }}
                >
                  {allSelected ? "Clear all" : "Select all"}
                </button>
                <button
                  type="button"
                  onClick={selectOverdue}
                  className="text-xl font-semibold text-rose-600"
                  style={{ border: "none", background: "transparent", cursor: "pointer" }}
                >
                  Overdue only
                </button>
              </div>
            </div>

            <div
              className="flex flex-col gap-2 overflow-y-auto"
              style={{ maxHeight: 340 }}
            >
              {unpaid.length === 0 && (
                <p className="text-xl text-slate-400 py-6 text-center">
                  No unpaid bills.
                </p>
              )}
              {unpaid.map((b) => {
                const on = selected.includes(b.id);
                return (
                  <label
                    key={b.id}
                    className={`flex items-center gap-3 p-3 rounded-xl border-2 cursor-pointer ${
                      on
                        ? "bg-blue-50 border-blue-200"
                        : "bg-white border-slate-200"
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={on}
                      onChange={() => {
                        setAmountTouched(false);
                        toggle(b.id);
                      }}
                      style={{ width: 18, height: 18 }}
                    />
                    <div className="flex-1" style={{ minWidth: 0 }}>
                      <div className="text-xl font-bold text-slate-900">
                        Bill #{b.bill_no}
                      </div>
                      <div className="text-xl text-slate-500">
                        {fmtDate(b.bill_date)}
                        {b.due_date ? ` · due ${fmtDate(b.due_date)}` : ""}
                      </div>
                      {b.days_overdue > 0 && (
                        <span className="text-xl font-semibold text-rose-600">
                          {b.days_overdue} days late
                        </span>
                      )}
                    </div>
                    <div style={{ textAlign: "right" }}>
                      <div className="text-xl font-extrabold text-slate-900">
                        {rupee(b.due_amount)}
                      </div>
                      <div className="text-xl text-slate-400">
                        of {rupee(b.total_amount)}
                      </div>
                    </div>
                  </label>
                );
              })}
            </div>

            <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-200">
              <span className="text-xl font-semibold text-slate-600">
                Selected due ({selectedBills.length} bills)
              </span>
              <span className="text-xl font-extrabold text-slate-900">
                {rupee(selectedDuePaise / 100)}
              </span>
            </div>
          </div>

          {/* Payment details */}
          <div className="p-7 flex flex-col gap-4">
            <div>
              <label className="text-2xl font-bold text-slate-700">
                Amount to pay
              </label>
              <input
                type="number"
                min="0"
                step="0.01"
                value={amount}
                onChange={(e) => {
                  setAmountTouched(true);
                  setAmount(e.target.value);
                }}
                placeholder="0.00"
                className="mt-1 w-full p-4 text-4xl font-extrabold text-blue-700 text-center border-2 border-slate-200 rounded-xl bg-slate-50 outline-none focus:border-blue-500"
              />
              <div className="flex gap-2 mt-2 flex-wrap">
                <button
                  type="button"
                  onClick={() => {
                    setAmountTouched(false);
                    setAmount((selectedDuePaise / 100).toFixed(2));
                  }}
                  className="px-4 py-2 rounded-xl border-2 border-slate-200 font-bold text-xl text-slate-700"
                  style={{ background: "#fff", cursor: "pointer" }}
                >
                  Full {rupee(selectedDuePaise / 100)}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAmountTouched(true);
                    setAmount((Math.floor(selectedDuePaise / 2) / 100).toFixed(2));
                  }}
                  className="px-4 py-2 rounded-xl border-2 border-slate-200 font-bold text-xl text-slate-700"
                  style={{ background: "#fff", cursor: "pointer" }}
                >
                  Half
                </button>
              </div>
            </div>

            {/* Mode */}
            <div>
              <div className="text-2xl font-bold text-slate-700 mb-1">
                Payment mode
              </div>
              <div className="grid grid-cols-4 gap-2">
                {MODES.map(({ key, label, Icon }) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setMode(key)}
                    className="flex flex-col items-center gap-1 py-3 rounded-xl border-2 font-bold text-xl"
                    style={{
                      background: mode === key ? "#2f63f6" : "#fff",
                      color: mode === key ? "#fff" : "#374151",
                      borderColor: mode === key ? "#2f63f6" : "#E2E8F0",
                      cursor: "pointer",
                    }}
                  >
                    <Icon size={18} />
                    {label}
                  </button>
                ))}
              </div>
            </div>

            {mode !== "split" && mode !== "cash" && (
              <div>
                <label className="text-xl font-bold text-slate-600">
                  Reference / Transaction ID *
                </label>
                <input
                  type="text"
                  value={refs[mode]}
                  onChange={(e) =>
                    setRefs((r) => ({ ...r, [mode]: cleanRef(e.target.value) }))
                  }
                  placeholder="UTR / UPI ref / cheque no."
                  maxLength={50}
                  autoComplete="off"
                  className={`mt-1 ${inputCls}`}
                />
              </div>
            )}

            {mode === "split" && (
              <div className="flex flex-col gap-3">
                {["cash", "online", "bank"].map((m) => {
                  const meta = MODES.find((x) => x.key === m);
                  return (
                    <div
                      key={m}
                      className="p-3 rounded-xl border-2 border-slate-200"
                    >
                      <div className="flex items-center justify-between mb-2">
                        <span className="flex items-center gap-2 text-xl font-bold text-slate-700">
                          <meta.Icon size={16} /> {meta.label}
                        </span>
                        {unassignedPaise > 0 && (
                          <button
                            type="button"
                            onClick={() =>
                              setSplits((s) => ({
                                ...s,
                                [m]: (
                                  (toPaise(s[m]) + unassignedPaise) /
                                  100
                                ).toFixed(2),
                              }))
                            }
                            className="text-xl font-semibold text-blue-600"
                            style={{ border: "none", background: "transparent", cursor: "pointer" }}
                          >
                            Add remaining {rupee(unassignedPaise / 100)}
                          </button>
                        )}
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <input
                          type="number"
                          min="0"
                          step="0.01"
                          value={splits[m]}
                          onChange={(e) =>
                            setSplits((s) => ({ ...s, [m]: e.target.value }))
                          }
                          placeholder="0.00"
                          className={inputCls}
                        />
                        {m !== "cash" ? (
                          <input
                            type="text"
                            value={refs[m]}
                            onChange={(e) =>
                              setRefs((r) => ({ ...r, [m]: cleanRef(e.target.value) }))
                            }
                            placeholder="Reference / Txn ID *"
                            maxLength={50}
                            autoComplete="off"
                            className={inputCls}
                          />
                        ) : (
                          <div />
                        )}
                      </div>
                    </div>
                  );
                })}
                <div
                  className="flex items-center justify-between px-3 py-2 rounded-xl"
                  style={{
                    background: unassignedPaise === 0 && payPaise > 0 ? "#ECFDF5" : "#FFFBEB",
                  }}
                >
                  <span className="text-xl font-semibold text-slate-600">
                    Unassigned
                  </span>
                  <span
                    className="text-xl font-extrabold"
                    style={{
                      color: unassignedPaise === 0 && payPaise > 0 ? "#059669" : "#D97706",
                    }}
                  >
                    {rupee(unassignedPaise / 100)}
                  </span>
                </div>
              </div>
            )}

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xl font-bold text-slate-600">
                  Payment date
                </label>
                <input
                  type="date"
                  value={date}
                  max={todayISO()}
                  onChange={(e) => setDate(e.target.value)}
                  className={`mt-1 ${inputCls}`}
                />
              </div>
              <div>
                <label className="text-xl font-bold text-slate-600">
                  Remarks (optional)
                </label>
                <input
                  type="text"
                  value={remarks}
                  onChange={(e) => setRemarks(e.target.value)}
                  maxLength={255}
                  placeholder="e.g. Part payment"
                  className={`mt-1 ${inputCls}`}
                />
              </div>
            </div>

            {/* Summary + allocation preview */}
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
              <div className="flex items-center justify-between">
                <span className="text-xl text-slate-600">Paying now</span>
                <span className="text-xl font-extrabold text-slate-900">
                  {rupee(Math.min(payPaise, selectedDuePaise) / 100)}
                </span>
              </div>
              <div className="flex items-center justify-between mt-1">
                <span className="text-xl text-slate-600">
                  Remaining on selected bills
                </span>
                <span className="text-xl font-extrabold text-slate-900">
                  {rupee(
                    Math.max(0, selectedDuePaise - Math.min(payPaise, selectedDuePaise)) /
                      100,
                  )}
                </span>
              </div>
              <div className="flex items-center justify-between mt-1">
                <span className="text-xl text-slate-600">
                  Supplier outstanding after payment
                </span>
                <span
                  className="text-xl font-extrabold"
                  style={{ color: outstandingAfter > 0 ? "#E11D48" : "#059669" }}
                >
                  {rupee(outstandingAfter)}
                </span>
              </div>

              {preview.length > 0 && (
                <div className="mt-3 pt-3 border-t border-slate-200">
                  <div className="text-xl font-bold text-slate-600 mb-1">
                    How it will be applied (oldest bill first)
                  </div>
                  {preview.map((p) => (
                    <div
                      key={p.id}
                      className="flex items-center justify-between text-xl text-slate-700"
                    >
                      <span>Bill #{p.bill_no}</span>
                      <span>
                        {rupee(p.apply / 100)}{" "}
                        <span
                          style={{
                            color: p.after === 0 ? "#059669" : "#D97706",
                            fontWeight: 700,
                          }}
                        >
                          {p.after === 0
                            ? "· settled"
                            : `· ${rupee(p.after / 100)} left`}
                        </span>
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between gap-3 flex-wrap px-7 py-4 border-t border-slate-200 bg-white">
          <span
            className="text-xl font-semibold"
            style={{ color: error ? "#E11D48" : "#059669", maxWidth: 560 }}
          >
            {error || "Everything looks good. Review and confirm."}
          </span>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-3 rounded-xl border-2 border-slate-200 font-bold text-xl text-slate-700"
              style={{ background: "#fff", cursor: "pointer" }}
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={submit}
              disabled={!!error || submitting}
              className="flex items-center gap-2 px-6 py-3 rounded-xl font-extrabold text-xl text-white"
              style={{
                background: error || submitting ? "#94A3B8" : "#2f63f6",
                border: "none",
                cursor: error || submitting ? "not-allowed" : "pointer",
              }}
            >
              <Check size={18} />
              {submitting
                ? "Saving..."
                : `Pay ${rupee(Math.min(payPaise, selectedDuePaise) / 100)}`}
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}