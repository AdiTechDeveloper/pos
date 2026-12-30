import React, { useEffect, useMemo, useState } from "react";
import axios from "axios";
import DataTable from "react-data-table-component";
import { Link, useNavigate, useParams } from "react-router-dom";
import { toast } from "react-toastify";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Cell,
} from "recharts";
import {
  Building2,
  Phone,
  MapPin,
  Pencil,
  Package,
  Wallet,
  Clock,
  ArrowLeftRight,
  TrendingUp,
  Scale,
  Banknote,
  Smartphone,
  Landmark,
} from "lucide-react";
import Layout from "./layout";
import SupplierPayModal from "./SupplierPayModal";
import { useAppData } from "../context/AppDataContext";

const BASE_URL = process.env.REACT_APP_API_BASE_URL;

/* ───────────────────────── helpers ───────────────────────── */

const rupee = (v) =>
  v === null || v === undefined
    ? "-"
    : `₹${Number(v).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;

const fmtDate = (d) =>
  d
    ? new Date(d).toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      })
    : "-";

const PILL = {
  good: "bg-emerald-50 text-emerald-700 border-emerald-200",
  warn: "bg-amber-50 text-amber-700 border-amber-200",
  bad: "bg-rose-50 text-rose-700 border-rose-200",
  info: "bg-blue-50 text-blue-700 border-blue-200",
  neutral: "bg-gray-50 text-gray-600 border-gray-200",
};

const Pill = ({ tone = "neutral", children }) => (
  <span
    className={`px-3 py-1 rounded-full text-xl font-medium border whitespace-nowrap ${PILL[tone]}`}
  >
    {children}
  </span>
);

const Txt = ({ children, strong, muted }) => (
  <span
    className={`text-xl ${
      strong ? "font-semibold text-gray-900" : muted ? "text-gray-400" : "text-gray-700"
    }`}
  >
    {children}
  </span>
);

const tableStyles = {
  headCells: {
    style: {
      fontWeight: 600,
      fontSize: "12px",
      textTransform: "uppercase",
      color: "#6B7280",
      backgroundColor: "#F9FAFB",
    },
  },
};

const pageProps = {
  pagination: true,
  paginationPerPage: 10,
  paginationRowsPerPageOptions: [10, 25, 50, 100],
  highlightOnHover: true,
  responsive: true,
  customStyles: tableStyles,
};

const KpiCard = ({ icon: Icon, tone, label, value, sub, valueColor }) => {
  const tones = {
    blue: { bg: "#EFF6FF", fg: "#2563EB" },
    green: { bg: "#ECFDF5", fg: "#059669" },
    rose: { bg: "#FFF1F2", fg: "#E11D48" },
    amber: { bg: "#FFFBEB", fg: "#D97706" },
  }[tone];

  return (
    <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5 flex items-center gap-4">
      <div
        style={{
          width: 46,
          height: 46,
          borderRadius: 14,
          background: tones.bg,
          color: tones.fg,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          flexShrink: 0,
        }}
      >
        <Icon size={22} />
      </div>
      <div style={{ minWidth: 0 }}>
        <div className="text-xl text-gray-500">{label}</div>
        <div
          style={{
            fontSize: 20,
            fontWeight: 800,
            color: valueColor || "#111827",
            lineHeight: 1.25,
            overflow: "hidden",
            textOverflow: "ellipsis",
            whiteSpace: "nowrap",
          }}
        >
          {value}
        </div>
        {sub && <div className="text-xl text-gray-400">{sub}</div>}
      </div>
    </div>
  );
};

const SearchBox = ({ value, onChange, placeholder }) => (
  <div className="wg-filter flex-grow">
    <form className="form-search" onSubmit={(e) => e.preventDefault()}>
      <fieldset className="name">
        <input
          type="text"
          placeholder={placeholder}
          value={value}
          onChange={(e) => onChange(e.target.value)}
        />
      </fieldset>
      <div className="button-submit">
        <button type="submit">
          <i className="icon-search"></i>
        </button>
      </div>
    </form>
  </div>
);

const CustomTooltip = ({ active, payload, label }) => {
  if (!active || !payload || !payload.length) return null;
  return (
    <div className="bg-white border border-gray-200 shadow-lg rounded-xl px-4 py-2.5 text-sm">
      <div className="font-semibold text-gray-800">{label}</div>
      <div className="text-blue-600 font-bold">{rupee(payload[0].value)}</div>
    </div>
  );
};

const BILL_STATUS = {
  paid: { label: "Paid", tone: "good" },
  partial: { label: "Partial", tone: "warn" },
  due: { label: "Pending", tone: "info" },
  overdue: { label: "Overdue", tone: "bad" },
};

const AGING_BUCKETS = [
  { key: "not_due", label: "Not yet due", color: "#3B82F6" },
  { key: "overdue_1_30", label: "1-30 days overdue", color: "#F59E0B" },
  { key: "overdue_31_60", label: "31-60 days overdue", color: "#F97316" },
  { key: "overdue_60_plus", label: "60+ days overdue", color: "#E11D48" },
  { key: "no_terms", label: "No payment terms set", color: "#9CA3AF" },
];

const MODE_META = {
  cash: { label: "Cash", tone: "good", Icon: Banknote, color: "#059669", bg: "#ECFDF5" },
  online: { label: "Online", tone: "info", Icon: Smartphone, color: "#2563EB", bg: "#EFF6FF" },
  bank: { label: "Bank", tone: "warn", Icon: Landmark, color: "#D97706", bg: "#FFFBEB" },
};

/* ───────────────────────── page ───────────────────────── */

export default function SupplierProfile() {
  const { id } = useParams();
  const navigate = useNavigate();
  const user_data = JSON.parse(localStorage.getItem("user_detail"));
  const role = user_data?.user?.role;
  const appData = useAppData();
  const branches = appData?.branches || [];

  const [branchId, setBranchId] = useState("");
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState("products");
  const [productSearch, setProductSearch] = useState("");
  const [billFilter, setBillFilter] = useState("all");
  const [payOpen, setPayOpen] = useState(false);
  const [payBillIds, setPayBillIds] = useState([]);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    if (role === "admin") appData?.loadBranches?.();
    // eslint-disable-next-line
  }, []);

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      try {
        const res = await axios.get(`${BASE_URL}/api/suppliers/${id}/profile`, {
          params: branchId ? { branch_id: branchId } : {},
          headers: {
            Accept: "application/json",
            Authorization: `Bearer ${user_data.token}`,
          },
        });
        setData(res.data);
      } catch (e) {
        toast.error(e.response?.data?.message || "Failed to load supplier");
      } finally {
        setLoading(false);
      }
    };
    load();
    // eslint-disable-next-line
  }, [id, branchId, reloadKey]);

  const supplier = data?.supplier;
  const s = data?.summary;
  const aging = data?.aging;

  const products = useMemo(() => {
    const q = productSearch.trim().toLowerCase();
    const rows = data?.products || [];
    return q
      ? rows.filter(
          (p) =>
            p.product_name?.toLowerCase().includes(q) ||
            String(p.sku || "")
              .toLowerCase()
              .includes(q),
        )
      : rows;
  }, [data, productSearch]);

  const bills = useMemo(() => {
    const rows = data?.bills || [];
    if (billFilter === "all") return rows;
    if (billFilter === "unpaid") return rows.filter((b) => b.due_amount > 0);
    return rows.filter((b) => b.status === billFilter);
  }, [data, billFilter]);

  const overpaying = useMemo(
    () => (data?.products || []).filter((p) => p.is_cheapest === false),
    [data],
  );

  const monthlyTotal = (data?.monthly || []).reduce((a, m) => a + m.total, 0);
  const maxMonth = Math.max(...(data?.monthly || []).map((m) => m.total), 0);

  const agingTotal = aging
    ? AGING_BUCKETS.reduce((a, b) => a + (aging[b.key] || 0), 0)
    : 0;

  const goEdit = () => {
    localStorage.setItem("supplier_detail", JSON.stringify(supplier));
    navigate(`/suppliers/edit/${supplier.id}`);
  };

  const openPay = (ids = []) => {
    setPayBillIds(ids);
    setPayOpen(true);
  };

  const netPayable = s ? s.total_purchase - s.total_returned : 0;
  const paidPct =
    netPayable > 0 ? Math.min(100, Math.round((s.total_paid / netPayable) * 100)) : 0;

  /* ───── Products table ───── */
  const productColumns = [
    {
      name: "Product",
      selector: (r) => r.product_name,
      sortable: true,
      grow: 2,
      wrap: true,
      cell: (r) => (
        <div>
          <Txt strong>{r.product_name}</Txt>
          <div>
            <Txt muted>{r.sku}</Txt>
          </div>
        </div>
      ),
    },
    {
      name: "Total Qty",
      selector: (r) => r.total_qty,
      sortable: true,
      right: true,
      cell: (r) => <Txt>{r.total_qty}</Txt>,
    },
    {
      name: "Total Value",
      selector: (r) => r.total_value,
      sortable: true,
      right: true,
      cell: (r) => <Txt strong>{rupee(r.total_value)}</Txt>,
    },
    {
      name: "Last Rate",
      selector: (r) => r.last_effective_rate ?? 0,
      sortable: true,
      right: true,
      cell: (r) => <Txt strong>{rupee(r.last_effective_rate)}</Txt>,
    },
    {
      name: "Average",
      selector: (r) => r.avg_effective_rate ?? 0,
      sortable: true,
      right: true,
      cell: (r) => <Txt>{rupee(r.avg_effective_rate)}</Txt>,
    },
    {
      name: "Lowest / Highest",
      right: true,
      grow: 1.2,
      cell: (r) => (
        <Txt>
          {rupee(r.lowest_effective_rate)} / {rupee(r.highest_effective_rate)}
        </Txt>
      ),
    },
    {
      name: "Last Bought",
      selector: (r) => r.last_purchase_date,
      sortable: true,
      cell: (r) => (
        <div>
          <Txt>{fmtDate(r.last_purchase_date)}</Txt>
          <div>
            <Txt muted>Bill #{r.last_bill_no}</Txt>
          </div>
        </div>
      ),
    },
    {
      name: "Vs Other Suppliers",
      selector: (r) => r.diff_vs_best_pct ?? 0,
      sortable: true,
      grow: 1.8,
      wrap: true,
      cell: (r) => {
        if (!r.best_other_supplier) return <Pill tone="neutral">Only supplier</Pill>;
        if (r.is_cheapest)
          return (
            <div>
              <Pill tone="good">Cheapest</Pill>
              <div>
                <Txt muted>
                  {Math.abs(r.diff_vs_best_pct || 0)}% below{" "}
                  {r.best_other_supplier.supplier_name}
                </Txt>
              </div>
            </div>
          );
        return (
          <div>
            <Pill tone={r.diff_vs_best_pct <= 5 ? "warn" : "bad"}>
              +{r.diff_vs_best_pct}% costlier
            </Pill>
            <div>
              <Txt muted>
                {r.best_other_supplier.supplier_name} @{" "}
                {rupee(r.best_other_supplier.rate)}
              </Txt>
            </div>
          </div>
        );
      },
    },
  ];

  /* ───── Bills table ───── */
  const billColumns = [
    {
      name: "Bill No",
      selector: (r) => r.bill_no,
      sortable: true,
      cell: (r) => <Txt strong>{r.bill_no}</Txt>,
    },
    {
      name: "Date",
      selector: (r) => r.bill_date,
      sortable: true,
      cell: (r) => <Txt>{fmtDate(r.bill_date)}</Txt>,
    },
    {
      name: "Branch",
      selector: (r) => r.branch || "",
      wrap: true,
      cell: (r) => <Txt>{r.branch || "-"}</Txt>,
    },
    {
      name: "Total",
      selector: (r) => r.total_amount,
      sortable: true,
      right: true,
      cell: (r) => <Txt strong>{rupee(r.total_amount)}</Txt>,
    },
    {
      name: "Paid",
      selector: (r) => r.paid_amount,
      sortable: true,
      right: true,
      cell: (r) => <Txt>{rupee(r.paid_amount)}</Txt>,
    },
    {
      name: "Returned",
      selector: (r) => r.returned_amount,
      right: true,
      cell: (r) => <Txt>{rupee(r.returned_amount)}</Txt>,
    },
    {
      name: "Due",
      selector: (r) => r.due_amount,
      sortable: true,
      right: true,
      cell: (r) => (
        <span
          className="text-xl font-semibold"
          style={{ color: r.due_amount > 0 ? "#E11D48" : "#059669" }}
        >
          {rupee(r.due_amount)}
        </span>
      ),
    },
    {
      name: "Due Date",
      selector: (r) => r.due_date || "",
      sortable: true,
      cell: (r) =>
        r.due_date ? (
          <div>
            <Txt>{fmtDate(r.due_date)}</Txt>
            {r.days_overdue > 0 && (
              <div className="text-xl font-medium" style={{ color: "#E11D48" }}>
                {r.days_overdue} days late
              </div>
            )}
          </div>
        ) : (
          <Txt muted>-</Txt>
        ),
    },
    {
      name: "Status",
      center: true,
      cell: (r) => {
        const st = BILL_STATUS[r.status];
        return <Pill tone={st.tone}>{st.label}</Pill>;
      },
    },
    {
      name: "Action",
      center: true,
      width: "100px",
      cell: (r) =>
        r.due_amount > 0 ? (
          <button
            type="button"
            onClick={() => openPay([r.id])}
            className="px-4 py-1.5 rounded-lg text-xl font-semibold text-white"
            style={{ background: "#2f63f6", border: "none", cursor: "pointer" }}
          >
            Pay
          </button>
        ) : (
          <Txt muted>-</Txt>
        ),
    },
  ];

  /* ───── Payments table ───── */
  const paymentColumns = [
    {
      name: "Date",
      selector: (r) => r.payment_date || "",
      sortable: true,
      width: "130px",
      cell: (r) => <Txt>{fmtDate(r.payment_date)}</Txt>,
    },
    {
      name: "Amount Paid",
      selector: (r) => r.total,
      sortable: true,
      right: true,
      cell: (r) => <Txt strong>{rupee(r.total)}</Txt>,
    },
    {
      name: "Mode",
      grow: 2,
      wrap: true,
      cell: (r) => {
        const entries = Object.entries(r.splits || {});
        return (
          <div className="flex items-center gap-2 flex-wrap py-1">
            {entries.map(([m, amt]) => {
              const meta = MODE_META[m] || MODE_META.cash;
              return (
                <span
                  key={m}
                  className={`flex items-center gap-1.5 px-3 py-1 rounded-full text-xl font-medium border whitespace-nowrap ${PILL[meta.tone]}`}
                >
                  <meta.Icon size={13} />
                  {meta.label} {rupee(amt)}
                </span>
              );
            })}
            {entries.length > 1 && <Txt muted>Split payment</Txt>}
          </div>
        );
      },
    },
    {
      name: "Reference",
      wrap: true,
      cell: (r) => (
        <Txt>{r.references && r.references.length ? r.references.join(", ") : "-"}</Txt>
      ),
    },
    {
      name: "Bills Covered",
      grow: 1.5,
      wrap: true,
      cell: (r) => (
        <div className="py-1">
          {(r.bills || []).map((b, i) => (
            <div key={i}>
              <Txt>
                Bill #{b.bill_no} · {rupee(b.amount)}
              </Txt>
            </div>
          ))}
        </div>
      ),
    },
    {
      name: "Entered From",
      width: "150px",
      cell: (r) =>
        r.source === "supplier" ? (
          <Pill tone="info">Supplier page</Pill>
        ) : (
          <Pill tone="neutral">Bill entry</Pill>
        ),
    },
    {
      name: "Remarks",
      grow: 1.5,
      wrap: true,
      cell: (r) => <Txt muted>{r.remarks || "-"}</Txt>,
    },
  ];

  /* ───── UI pieces ───── */
  const tabBtn = (key, label, Icon, count) => (
    <button
      type="button"
      onClick={() => setTab(key)}
      className="flex items-center gap-2 px-4 py-2 rounded-lg text-xl font-semibold transition-colors"
      style={{
        background: tab === key ? "#2f63f6" : "transparent",
        color: tab === key ? "#fff" : "#4B5563",
        border: "none",
        cursor: "pointer",
      }}
    >
      <Icon size={16} />
      {label}
      {count !== undefined && (
        <span
          style={{
            background: tab === key ? "rgba(255,255,255,0.2)" : "#F3F4F6",
            color: tab === key ? "#fff" : "#6B7280",
            borderRadius: 999,
            padding: "0 8px",
            fontSize: 12,
            fontWeight: 700,
          }}
        >
          {count}
        </span>
      )}
    </button>
  );

  const creditText =
    supplier?.credit_days === null || supplier?.credit_days === undefined
      ? "Not set"
      : supplier.credit_days === 0
        ? "Immediate payment"
        : `${supplier.credit_days} days credit`;

  const usedPct = s?.credit_used_pct;
  const usedColor =
    usedPct === null || usedPct === undefined
      ? "#10B981"
      : usedPct > 90
        ? "#E11D48"
        : usedPct > 70
          ? "#F59E0B"
          : "#10B981";

  return (
    <Layout>
      <div className="main-content-inner">
        <div className="main-content-wrap">
          {/* Header */}
          <div className="flex items-center flex-wrap justify-between gap20 mb-27">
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
                  Supplier Profile
                </h3>
                <p
                  style={{
                    fontSize: "13px",
                    color: "#6b7280",
                    margin: "2px 0 0 0",
                  }}
                >
                  Payment terms, purchases, outstanding balance and product
                  rates
                </p>
              </div>
            </div>
            <ul className="breadcrumbs flex items-center flex-wrap justify-start gap10">
              <li>
                <Link to="/">
                  <div className="text-tiny">Dashboard</div>
                </Link>
              </li>
              <li>
                <i className="icon-chevron-right"></i>
              </li>
              <li>
                <Link to="/suppliers">
                  <div className="text-tiny">Suppliers</div>
                </Link>
              </li>
              <li>
                <i className="icon-chevron-right"></i>
              </li>
              <li>
                <div className="text-tiny">{supplier?.name || "Profile"}</div>
              </li>
            </ul>
          </div>

          {loading && !data ? (
            <div className="h-64 bg-gray-50 rounded-xl animate-pulse" />
          ) : !data ? (
            <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-10 text-xl text-center text-gray-400">
              Supplier not found.
            </div>
          ) : (
            <>
              {/* Identity + payment terms */}
              <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 mb-6">
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "flex-start",
                    flexWrap: "wrap",
                    gap: 24,
                  }}
                >
                  {/* Left: who the supplier is */}
                  <div style={{ display: "flex", gap: 16, flex: "1 1 320px", minWidth: 0 }}>
                    <div
                      style={{
                        width: 56,
                        height: 56,
                        borderRadius: 16,
                        background: "#EFF6FF",
                        color: "#2563EB",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        flexShrink: 0,
                      }}
                    >
                      <Building2 size={26} />
                    </div>
                    <div style={{ minWidth: 0 }}>
                      <h3
                        style={{
                          fontSize: 20,
                          fontWeight: 800,
                          color: "#111827",
                          margin: 0,
                        }}
                      >
                        {supplier.name}
                      </h3>
                      <div className="flex items-center gap-2 mt-2 flex-wrap">
                        <Pill tone="info">GSTIN: {supplier.gstin || "-"}</Pill>
                        {supplier.state && (
                          <Pill tone="neutral">{supplier.state}</Pill>
                        )}
                      </div>
                      <div className="flex items-center gap-2 mt-3 text-gray-700">
                        <Phone size={14} style={{ flexShrink: 0 }} />
                        <Txt>{supplier.contact || "-"}</Txt>
                      </div>
                      <div className="flex items-start gap-2 mt-1 text-gray-700">
                        <MapPin size={14} style={{ marginTop: 3, flexShrink: 0 }} />
                        <Txt>{supplier.address || "-"}</Txt>
                      </div>
                    </div>
                  </div>

                  {/* Right: actions + payment terms */}
                  <div
                    style={{
                      width: 420,
                      maxWidth: "100%",
                      flex: "0 1 420px",
                      display: "flex",
                      flexDirection: "column",
                      gap: 12,
                    }}
                  >
                    {/* Actions row */}
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "flex-end",
                        gap: 8,
                      }}
                    >
                      {role === "admin" && (
                        <select
                          value={branchId}
                          onChange={(e) => setBranchId(e.target.value)}
                          className="border border-gray-300 rounded-lg px-3 text-xl bg-white"
                          style={{ height: 38, flex: "1 1 auto", minWidth: 0, maxWidth: 190,padding:'8px' }}
                        >
                          <option value="">All Branches</option>
                          {branches.map((b) => (
                            <option key={b.id} value={b.id}>
                              {b.name}
                            </option>
                          ))}
                        </select>
                      )}
                      <button
                        type="button"
                        onClick={goEdit}
                        className="flex items-center justify-center gap-1.5 px-4 rounded-lg text-xl font-semibold border border-gray-300 bg-white text-gray-700"
                        style={{
                          height: 38,
                          cursor: "pointer",
                          whiteSpace: "nowrap",
                          flexShrink: 0,
                        }}
                      >
                        <Pencil size={14} style={{ flexShrink: 0 }} /> Edit
                      </button>
                      {s.outstanding_due > 0 ? (
                        <button
                          type="button"
                          onClick={() => openPay([])}
                          className="flex items-center justify-center gap-1.5 px-5 rounded-lg text-xl font-semibold text-white"
                          style={{
                            height: 38,
                            background: "#2f63f6",
                            border: "none",
                            cursor: "pointer",
                            whiteSpace: "nowrap",
                            flexShrink: 0,
                          }}
                        >
                          <Wallet size={15} style={{ flexShrink: 0 }} /> Pay Now
                        </button>
                      ) : (
                        <span style={{ flexShrink: 0 }}>
                          <Pill tone="good">All settled</Pill>
                        </span>
                      )}
                    </div>

                    {/* Payment terms panel */}
                    <div
                      style={{
                        background: "#F9FAFB",
                        border: "1px solid #F1F3F6",
                        borderRadius: 14,
                        padding: 16,
                      }}
                    >
                      <div
                        className="text-xl text-gray-500"
                        style={{
                          fontWeight: 600,
                          textTransform: "uppercase",
                          letterSpacing: "0.04em",
                          fontSize: 12,
                        }}
                      >
                        Payment Terms
                      </div>

                      <div
                        style={{
                          display: "grid",
                          gridTemplateColumns: "1fr 1fr",
                          gap: 16,
                          marginTop: 10,
                        }}
                      >
                        <div>
                          <div className="text-xl text-gray-400">Credit period</div>
                          <div
                            style={{
                              fontSize: 18,
                              fontWeight: 800,
                              color:
                                supplier.credit_days === null ||
                                supplier.credit_days === undefined
                                  ? "#9CA3AF"
                                  : "#111827",
                            }}
                          >
                            {creditText}
                          </div>
                        </div>
                        <div>
                          <div className="text-xl text-gray-400">Credit limit</div>
                          <div
                            style={{
                              fontSize: 18,
                              fontWeight: 800,
                              color: supplier.credit_limit > 0 ? "#111827" : "#9CA3AF",
                            }}
                          >
                            {supplier.credit_limit > 0
                              ? rupee(supplier.credit_limit)
                              : "No limit"}
                          </div>
                        </div>
                      </div>

                      {supplier.credit_limit > 0 && (
                        <div style={{ marginTop: 12 }}>
                          <div className="flex items-center justify-between">
                            <Txt>
                              Used {rupee(s.outstanding_due)} of{" "}
                              {rupee(supplier.credit_limit)}
                            </Txt>
                            <span
                              className="text-xl font-semibold"
                              style={{ color: usedColor }}
                            >
                              {usedPct}%
                            </span>
                          </div>
                          <div className="w-full bg-gray-200 rounded-full h-1.5 mt-1">
                            <div
                              className="h-1.5 rounded-full"
                              style={{
                                width: `${Math.min(100, usedPct || 0)}%`,
                                background: usedColor,
                              }}
                            />
                          </div>
                        </div>
                      )}

                      {supplier.payment_terms && (
                        <div
                          style={{
                            marginTop: 12,
                            paddingTop: 10,
                            borderTop: "1px dashed #E5E7EB",
                          }}
                        >
                          <div className="text-xl text-gray-400">Note</div>
                          <Txt>{supplier.payment_terms}</Txt>
                        </div>
                      )}

                      {(supplier.credit_days === null ||
                        supplier.credit_days === undefined) && (
                        <div
                          style={{
                            marginTop: 12,
                            paddingTop: 10,
                            borderTop: "1px dashed #E5E7EB",
                          }}
                        >
                          <Txt muted>
                            Add credit days by editing this supplier to track
                            due dates and overdue amounts.
                          </Txt>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              {/* KPIs */}
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-4 mb-6">
                <KpiCard
                  icon={Package}
                  tone="blue"
                  label="Total Purchased"
                  value={rupee(s.total_purchase)}
                  sub={`${s.bill_count} bills · ${s.product_count} products`}
                />
                <KpiCard
                  icon={TrendingUp}
                  tone="green"
                  label="Total Paid"
                  value={rupee(s.total_paid)}
                  sub={
                    s.avg_payment_days !== null
                      ? `Paid ${s.avg_payment_days} days after billing on average`
                      : "No payments yet"
                  }
                />
                <KpiCard
                  icon={ArrowLeftRight}
                  tone="amber"
                  label="Returns / Credit Notes"
                  value={rupee(s.total_returned)}
                />
                <KpiCard
                  icon={Wallet}
                  tone="rose"
                  label="Outstanding"
                  value={rupee(s.outstanding_due)}
                  valueColor={s.outstanding_due > 0 ? "#E11D48" : "#059669"}
                  sub={`Due in next 7 days: ${rupee(s.due_in_7_days)}`}
                />
                <KpiCard
                  icon={Clock}
                  tone="rose"
                  label="Overdue"
                  value={rupee(s.overdue_amount)}
                  valueColor={s.overdue_amount > 0 ? "#E11D48" : "#059669"}
                  sub={
                    s.credit_days === null || s.credit_days === undefined
                      ? "Set credit days to track overdue"
                      : "Past the credit period"
                  }
                />
              </div>

              {/* Payment status + paid by mode */}
              <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 mb-6">
                <div className="flex items-center justify-between flex-wrap gap-3 mb-3">
                  <h3 className="text-xl font-bold text-gray-800">
                    Payment status
                  </h3>
                  <div className="flex items-center gap-4 flex-wrap">
                    <Txt>
                      Payable {rupee(netPayable)}
                    </Txt>
                    <Txt>
                      Paid <b>{rupee(s.total_paid)}</b>
                    </Txt>
                    <span
                      className="text-xl font-semibold"
                      style={{ color: s.outstanding_due > 0 ? "#E11D48" : "#059669" }}
                    >
                      Remaining {rupee(s.outstanding_due)}
                    </span>
                  </div>
                </div>
                <div className="w-full bg-gray-100 rounded-full h-2.5">
                  <div
                    className="h-2.5 rounded-full bg-emerald-500"
                    style={{ width: `${paidPct}%` }}
                  />
                </div>
                <div className="text-xl text-gray-400 mt-1">
                  {paidPct}% of the payable amount (purchases minus returns) is paid
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mt-4">
                  {["cash", "online", "bank"].map((m) => {
                    const meta = MODE_META[m];
                    const amt = s.paid_by_method?.[m] || 0;
                    const share = s.total_paid > 0 ? Math.round((amt / s.total_paid) * 100) : 0;
                    return (
                      <div
                        key={m}
                        className="flex items-center gap-3 rounded-xl p-4 border border-gray-100"
                        style={{ background: meta.bg }}
                      >
                        <div
                          style={{
                            width: 40,
                            height: 40,
                            borderRadius: 12,
                            background: "#fff",
                            color: meta.color,
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                          }}
                        >
                          <meta.Icon size={18} />
                        </div>
                        <div>
                          <div className="text-xl text-gray-500">Paid by {meta.label}</div>
                          <div style={{ fontSize: 18, fontWeight: 800, color: "#111827" }}>
                            {rupee(amt)}
                          </div>
                          <div className="text-xl text-gray-400">{share}% of paid</div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Outstanding by due date */}
              <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 mb-6">
                <div className="flex items-center justify-between flex-wrap gap-3 mb-4">
                  <h3 className="text-xl font-bold text-gray-800">
                    Outstanding by due date
                  </h3>
                  <Txt strong>{rupee(agingTotal)}</Txt>
                </div>

                {agingTotal > 0 ? (
                  <div
                    style={{
                      display: "flex",
                      height: 12,
                      borderRadius: 999,
                      overflow: "hidden",
                      background: "#F3F4F6",
                    }}
                  >
                    {AGING_BUCKETS.filter((b) => aging[b.key] > 0).map((b) => (
                      <div
                        key={b.key}
                        title={`${b.label}: ${rupee(aging[b.key])}`}
                        style={{
                          width: `${(aging[b.key] / agingTotal) * 100}%`,
                          background: b.color,
                        }}
                      />
                    ))}
                  </div>
                ) : (
                  <div
                    style={{
                      height: 12,
                      borderRadius: 999,
                      background: "#D1FAE5",
                    }}
                  />
                )}

                <div className="grid grid-cols-2 lg:grid-cols-5 gap-4 mt-4">
                  {AGING_BUCKETS.map((b) => (
                    <div key={b.key}>
                      <div className="flex items-center gap-2">
                        <span
                          style={{
                            width: 10,
                            height: 10,
                            borderRadius: 999,
                            background: b.color,
                            display: "inline-block",
                          }}
                        />
                        <Txt>{b.label}</Txt>
                      </div>
                      <div
                        style={{ fontSize: 17, fontWeight: 800, color: "#111827" }}
                      >
                        {rupee(aging[b.key])}
                      </div>
                    </div>
                  ))}
                </div>

                {overpaying.length > 0 && (
                  <div
                    className="flex items-center justify-between flex-wrap gap-3 mt-5"
                    style={{
                      background: "#FFFBEB",
                      border: "1px solid #FDE68A",
                      borderRadius: 12,
                      padding: "10px 14px",
                    }}
                  >
                    <span className="flex items-center gap-2 text-xl text-amber-700">
                      <Scale size={16} />
                      Another supplier has a lower rate for{" "}
                      <b>{overpaying.length} products</b> bought from this
                      supplier.
                    </span>
                    <Link
                      to="/suppliers/compare"
                      className="text-xl font-semibold"
                      style={{ color: "#2563EB" }}
                    >
                      Compare suppliers
                    </Link>
                  </div>
                )}
              </div>

              {/* Tabs */}
              <div className="inline-flex bg-white border border-gray-100 shadow-sm rounded-xl p-1 gap-1 mb-6 flex-wrap">
                {tabBtn("products", "Products", Package, s.product_count)}
                {tabBtn("bills", "Bills", Wallet, s.bill_count)}
                {tabBtn("payments", "Payments", Banknote, (data.payments || []).length)}
                {tabBtn("trend", "Monthly Trend", TrendingUp)}
              </div>

              {/* Products */}
              {tab === "products" && (
                <div className="wg-box mb-50">
                  <div className="flex items-center justify-between gap10 flex-wrap mb-3">
                    <SearchBox
                      value={productSearch}
                      onChange={setProductSearch}
                      placeholder="Search products by name or SKU..."
                    />
                  </div>
                  <DataTable
                    columns={productColumns}
                    data={products}
                    noDataComponent={
                      <p className="text-xl text-gray-400 py-8">
                        No products found for this supplier.
                      </p>
                    }
                    {...pageProps}
                  />
                  <p className="text-xl text-gray-400 mt-3">
                    Rates are per unit, after discount, excluding GST, with free
                    quantity counted as units, so they can be compared fairly
                    with other suppliers.
                  </p>
                  <div className="divider"></div>
                </div>
              )}

              {/* Bills */}
              {tab === "bills" && (
                <div className="wg-box mb-50">
                  <div className="flex items-center gap-2 flex-wrap mb-3">
                    {[
                      ["all", "All"],
                      ["unpaid", "Unpaid"],
                      ["overdue", "Overdue"],
                      ["paid", "Paid"],
                    ].map(([k, l]) => (
                      <button
                        key={k}
                        type="button"
                        onClick={() => setBillFilter(k)}
                        className="px-4 py-1.5 rounded-full text-xl font-medium border"
                        style={{
                          background: billFilter === k ? "#111827" : "#fff",
                          color: billFilter === k ? "#fff" : "#374151",
                          borderColor: billFilter === k ? "#111827" : "#D1D5DB",
                          cursor: "pointer",
                        }}
                      >
                        {l}
                      </button>
                    ))}
                  </div>
                  <DataTable
                    columns={billColumns}
                    data={bills}
                    noDataComponent={
                      <p className="text-xl text-gray-400 py-8">
                        No bills found.
                      </p>
                    }
                    {...pageProps}
                  />
                  <div className="divider"></div>
                </div>
              )}

              {/* Payments */}
              {tab === "payments" && (
                <div className="wg-box mb-50">
                  <DataTable
                    columns={paymentColumns}
                    data={data.payments || []}
                    noDataComponent={
                      <p className="text-xl text-gray-400 py-8">
                        No payments recorded for this supplier yet.
                      </p>
                    }
                    {...pageProps}
                  />
                  <p className="text-xl text-gray-400 mt-3">
                    Payments made here and payments entered inside a purchase
                    bill both appear in this list. A payment split across cash,
                    online and bank is shown as one entry.
                  </p>
                  <div className="divider"></div>
                </div>
              )}

              {/* Monthly trend */}
              {tab === "trend" && (
                <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 mb-50">
                  <div className="flex items-center justify-between flex-wrap gap-3 mb-4">
                    <div>
                      <h3 className="text-xl font-bold text-gray-800">
                        Monthly purchases
                      </h3>
                      <p className="text-xl text-gray-400">Last 12 months</p>
                    </div>
                    <span className="flex items-center gap-1.5 text-xl font-semibold px-3 py-1.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                      <TrendingUp size={14} />
                      Total: {rupee(monthlyTotal)}
                    </span>
                  </div>
                  <ResponsiveContainer width="100%" height={280}>
                    <BarChart
                      data={data.monthly}
                      margin={{ top: 4, right: 8, left: 0, bottom: 0 }}
                    >
                      <CartesianGrid
                        strokeDasharray="3 3"
                        vertical={false}
                        stroke="#F1F3F6"
                      />
                      <XAxis
                        dataKey="month"
                        tick={{ fontSize: 12, fill: "#6B7280" }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <YAxis
                        tick={{ fontSize: 12, fill: "#6B7280" }}
                        axisLine={false}
                        tickLine={false}
                        tickFormatter={(v) =>
                          v >= 100000
                            ? `${(v / 100000).toFixed(1)}L`
                            : v >= 1000
                              ? `${Math.round(v / 1000)}k`
                              : v
                        }
                      />
                      <Tooltip
                        content={<CustomTooltip />}
                        cursor={{ fill: "rgba(0,0,0,0.03)" }}
                      />
                      <Bar dataKey="total" radius={[6, 6, 0, 0]}>
                        {data.monthly.map((entry, i) => (
                          <Cell
                            key={i}
                            fill={
                              entry.total === maxMonth && maxMonth > 0
                                ? "#2377FC"
                                : "#BFDBFE"
                            }
                          />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </>
          )}
        </div>
      </div>
      {payOpen && data && (
        <SupplierPayModal
          key={payBillIds.join("-") || "all"}
          supplier={supplier}
          bills={data.bills}
          preselectedBillIds={payBillIds}
          outstandingTotal={s.outstanding_due}
          onClose={() => setPayOpen(false)}
          onSuccess={() => {
            setPayOpen(false);
            setReloadKey((k) => k + 1);
          }}
        />
      )}
    </Layout>
  );
}