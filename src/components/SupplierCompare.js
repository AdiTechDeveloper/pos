import React, { useEffect, useMemo, useState } from "react";
import axios from "axios";
import DataTable from "react-data-table-component";
import { Link } from "react-router-dom";
import { toast } from "react-toastify";
import {
  Users,
  Package,
  ArrowLeftRight,
  Scale,
  Trophy,
  Wallet,
  TrendingDown,
} from "lucide-react";
import Layout from "./layout";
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

const creditLabel = (days) =>
  days === null || days === undefined
    ? "-"
    : days === 0
      ? "Immediate"
      : `${days} days`;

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

const Txt = ({ children, strong, muted, style }) => (
  <span
    className={`text-xl ${
      strong ? "font-semibold text-gray-900" : muted ? "text-gray-400" : "text-gray-700"
    }`}
    style={style}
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

const KpiCard = ({ icon: Icon, tone, label, value, sub }) => {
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
            color: "#111827",
            lineHeight: 1.25,
            overflow: "hidden",
            textOverflow: "ellipsis",
            whiteSpace: "nowrap",
          }}
          title={typeof value === "string" ? value : undefined}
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

const BasisNote = () => (
  <p className="text-xl text-gray-400 mt-3">
    Rates are per unit, after discount, excluding GST, with free quantity counted
    as units. The latest purchase rate is compared. Products are matched by name,
    so the same item saved as separate product records is still compared.
  </p>
);

const rateTone = (pct) => (pct === 0 ? "good" : pct <= 5 ? "warn" : "bad");

/* Nested table shown when a product row is expanded */
const SupplierRates = ({ data: p }) => (
  <div
    style={{
      padding: "12px 16px 16px 16px",
      background: "#F9FAFB",
      borderTop: "1px solid #F1F3F6",
    }}
  >
    <div style={{ overflowX: "auto" }}>
      <table style={{ width: "100%", borderCollapse: "collapse" }}>
        <thead>
          <tr>
            {[
              ["Supplier", "left"],
              ["Latest Rate", "right"],
              ["Average", "right"],
              ["Lowest / Highest", "right"],
              ["Last Bought", "left"],
              ["Total Qty", "right"],
              ["Credit", "left"],
              ["", "left"],
            ].map(([h, a]) => (
              <th
                key={h || "status"}
                style={{
                  textAlign: a,
                  padding: "8px 12px",
                  fontSize: 12,
                  fontWeight: 600,
                  textTransform: "uppercase",
                  color: "#6B7280",
                  borderBottom: "1px solid #E5E7EB",
                  whiteSpace: "nowrap",
                }}
              >
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {p.supplier_rates.map((r) => (
            <tr
              key={r.supplier_id}
              style={{
                background:
                  r.is_cheapest && p.supplier_count > 1 ? "#ECFDF5" : "#fff",
              }}
            >
              <td style={{ padding: "10px 12px" }}>
                <Link
                  to={`/suppliers/profile/${r.supplier_id}`}
                  className="text-xl font-semibold"
                  style={{ color: "#2563EB" }}
                >
                  {r.supplier_name}
                </Link>
              </td>
              <td style={{ padding: "10px 12px", textAlign: "right" }}>
                <Txt strong>{rupee(r.latest_effective_rate)}</Txt>
              </td>
              <td style={{ padding: "10px 12px", textAlign: "right" }}>
                <Txt>{rupee(r.average_rate)}</Txt>
              </td>
              <td style={{ padding: "10px 12px", textAlign: "right" }}>
                <Txt>
                  {rupee(r.lowest_rate)} / {rupee(r.highest_rate)}
                </Txt>
              </td>
              <td style={{ padding: "10px 12px" }}>
                <Txt>{fmtDate(r.last_purchase_date)}</Txt>
                <div>
                  <Txt muted>Bill #{r.last_bill_no}</Txt>
                </div>
              </td>
              <td style={{ padding: "10px 12px", textAlign: "right" }}>
                <Txt>{r.total_qty}</Txt>
              </td>
              <td style={{ padding: "10px 12px" }}>
                <Txt>{creditLabel(r.credit_days)}</Txt>
              </td>
              <td style={{ padding: "10px 12px" }}>
                {p.supplier_count === 1 ? (
                  <Pill tone="neutral">Only supplier</Pill>
                ) : r.is_cheapest ? (
                  <Pill tone="good">Cheapest</Pill>
                ) : (
                  <Pill tone={r.vs_cheapest_pct <= 5 ? "warn" : "bad"}>
                    +{r.vs_cheapest_pct}% costlier
                  </Pill>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  </div>
);

/* ───────────────────────── page ───────────────────────── */

export default function SupplierCompare() {
  const user_data = JSON.parse(localStorage.getItem("user_detail"));
  const appData = useAppData();
  const suppliers = useMemo(() => appData?.suppliers || [], [appData?.suppliers]);

  const [mode, setMode] = useState("overview"); // overview | product | head
  const [overviewSearch, setOverviewSearch] = useState("");
  const [search, setSearch] = useState("");
  const [debounced, setDebounced] = useState("");
  const [commonOnly, setCommonOnly] = useState(true);
  const [supA, setSupA] = useState("");
  const [supB, setSupB] = useState("");
  const [products, setProducts] = useState([]);
  const [productTotal, setProductTotal] = useState(0);
  const [totalPurchased, setTotalPurchased] = useState(0);
  const [overview, setOverview] = useState(null);
  const [loading, setLoading] = useState(false);

  const headers = {
    Accept: "application/json",
    Authorization: `Bearer ${user_data.token}`,
  };

  useEffect(() => {
    appData?.loadSuppliers?.();
    // eslint-disable-next-line
  }, []);

  useEffect(() => {
    const t = setTimeout(() => setDebounced(search.trim()), 400);
    return () => clearTimeout(t);
  }, [search]);

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      try {
        if (mode === "overview") {
          const res = await axios.get(
            `${BASE_URL}/api/suppliers/comparison-summary`,
            { headers },
          );
          setOverview(res.data);
          return;
        }

        if (mode === "head" && (!supA || !supB || supA === supB)) {
          setProducts([]);
          return;
        }

        const params =
          mode === "head"
            ? { supplier_ids: [supA, supB], common_only: 1 }
            : {
                ...(debounced ? { search: debounced } : {}),
                ...(commonOnly ? { common_only: 1 } : {}),
              };

        const res = await axios.get(
          `${BASE_URL}/api/suppliers/rate-comparison`,
          { params, headers },
        );
        setProducts(res.data.products || []);
        setProductTotal(res.data.total_products || 0);
        setTotalPurchased(res.data.total_products_purchased || 0);
      } catch (e) {
        toast.error(e.response?.data?.message || "Failed to load comparison");
      } finally {
        setLoading(false);
      }
    };
    load();
    // eslint-disable-next-line
  }, [mode, debounced, commonOnly, supA, supB]);

  const supplierById = (id) =>
    suppliers.find((s) => String(s.id) === String(id));

  /* ───── All suppliers ───── */
  const overviewRows = useMemo(() => {
    if (!overview) return [];
    const stats = new Map(
      overview.suppliers.map((s) => [String(s.supplier_id), s]),
    );

    return suppliers
      .map((s) => {
        const st = stats.get(String(s.id));
        return {
          id: s.id,
          name: s.name,
          credit_days: s.credit_days,
          total_purchase: Number(s.total_purchase || 0),
          outstanding_due: Number(s.outstanding_due || 0),
          products_compared: st?.products_compared || 0,
          cheapest_count: st?.cheapest_count || 0,
          avg_premium_pct: st?.avg_premium_pct ?? null,
        };
      })
      .sort((a, b) => {
        if (a.avg_premium_pct === null && b.avg_premium_pct === null)
          return b.total_purchase - a.total_purchase;
        if (a.avg_premium_pct === null) return 1;
        if (b.avg_premium_pct === null) return -1;
        return a.avg_premium_pct - b.avg_premium_pct;
      });
  }, [overview, suppliers]);

  const filteredOverview = useMemo(() => {
    const q = overviewSearch.trim().toLowerCase();
    return q
      ? overviewRows.filter((r) => r.name?.toLowerCase().includes(q))
      : overviewRows;
  }, [overviewRows, overviewSearch]);

  const bestSupplier = overviewRows.find((r) => r.avg_premium_pct !== null);
  const totalOutstanding = overviewRows.reduce(
    (sum, r) => sum + r.outstanding_due,
    0,
  );

  const overviewColumns = [
    {
      name: "Supplier",
      selector: (r) => r.name,
      sortable: true,
      grow: 2,
      wrap: true,
      cell: (r) => (
        <Link
          to={`/suppliers/profile/${r.id}`}
          className="text-xl font-semibold"
          style={{ color: "#2563EB" }}
        >
          {r.name}
        </Link>
      ),
    },
    {
      name: "Credit",
      selector: (r) => (r.credit_days === null ? -1 : Number(r.credit_days)),
      sortable: true,
      width: "120px",
      cell: (r) => <Txt>{creditLabel(r.credit_days)}</Txt>,
    },
    {
      name: "Total Purchased",
      selector: (r) => r.total_purchase,
      sortable: true,
      right: true,
      cell: (r) => <Txt strong>{rupee(r.total_purchase)}</Txt>,
    },
    {
      name: "Outstanding",
      selector: (r) => r.outstanding_due,
      sortable: true,
      right: true,
      cell: (r) => (
        <span
          className="text-xl font-semibold"
          style={{ color: r.outstanding_due > 0 ? "#E11D48" : "#059669" }}
        >
          {rupee(r.outstanding_due)}
        </span>
      ),
    },
    {
      name: "Cheapest On",
      selector: (r) =>
        r.products_compared ? r.cheapest_count / r.products_compared : -1,
      sortable: true,
      width: "190px",
      cell: (r) =>
        r.products_compared ? (
          <div style={{ width: "100%" }}>
            <Txt strong>
              {r.cheapest_count} of {r.products_compared} products
            </Txt>
            <div className="w-full bg-gray-100 rounded-full h-1.5 mt-1">
              <div
                className="h-1.5 rounded-full bg-emerald-500"
                style={{
                  width: `${(r.cheapest_count / r.products_compared) * 100}%`,
                }}
              />
            </div>
          </div>
        ) : (
          <Txt muted>-</Txt>
        ),
    },
    {
      name: "Avg. Above Cheapest",
      selector: (r) => (r.avg_premium_pct === null ? 9999 : r.avg_premium_pct),
      sortable: true,
      center: true,
      width: "200px",
      cell: (r) =>
        r.avg_premium_pct === null ? (
          <Pill tone="neutral">No shared products</Pill>
        ) : r.avg_premium_pct === 0 ? (
          <Pill tone="good">Cheapest on all</Pill>
        ) : (
          <Pill tone={rateTone(r.avg_premium_pct)}>
            +{r.avg_premium_pct}%
          </Pill>
        ),
    },
    {
      name: "Action",
      width: "90px",
      center: true,
      cell: (r) => (
        <div className="list-icon-function">
          <div className="item eye">
            <Link title="View profile" to={`/suppliers/profile/${r.id}`}>
              <i className="icon-eye"></i>
            </Link>
          </div>
        </div>
      ),
    },
  ];

  /* ───── Product wise ───── */
  const productColumns = [
    {
      name: "Product",
      selector: (p) => p.product_name,
      sortable: true,
      grow: 2,
      wrap: true,
      cell: (p) => (
        <div>
          <Txt strong>{p.product_name}</Txt>
          <div>
            <Txt muted>{p.sku}</Txt>
          </div>
        </div>
      ),
    },
    {
      name: "Suppliers",
      selector: (p) => p.supplier_count,
      sortable: true,
      center: true,
      width: "110px",
      cell: (p) => <Txt>{p.supplier_count}</Txt>,
    },
    {
      name: "Cheapest Supplier",
      selector: (p) => p.lowest_current_supplier?.supplier_name || "",
      sortable: true,
      grow: 1.5,
      wrap: true,
      cell: (p) =>
        p.supplier_count > 1 ? (
          <span className="flex items-center gap-1.5 text-xl font-semibold text-emerald-700">
            <Trophy size={14} />
            {p.lowest_current_supplier?.supplier_name}
          </span>
        ) : (
          <Txt muted>Only {p.lowest_current_supplier?.supplier_name}</Txt>
        ),
    },
    {
      name: "Best Rate",
      selector: (p) => p.lowest_current_supplier?.latest_effective_rate ?? 0,
      sortable: true,
      right: true,
      cell: (p) => (
        <Txt strong>{rupee(p.lowest_current_supplier?.latest_effective_rate)}</Txt>
      ),
    },
    {
      name: "Highest Rate",
      selector: (p) =>
        Math.max(
          ...p.supplier_rates.map((r) => r.latest_effective_rate ?? 0),
          0,
        ),
      sortable: true,
      right: true,
      cell: (p) => (
        <Txt>
          {rupee(
            Math.max(
              ...p.supplier_rates.map((r) => r.latest_effective_rate ?? 0),
              0,
            ),
          )}
        </Txt>
      ),
    },
    {
      name: "Price Gap",
      selector: (p) => p.price_gap_pct,
      sortable: true,
      center: true,
      width: "150px",
      cell: (p) =>
        p.supplier_count < 2 ? (
          <Pill tone="neutral">1 supplier</Pill>
        ) : p.price_gap_pct === 0 ? (
          <Pill tone="good">Same rate</Pill>
        ) : (
          <Pill tone={p.price_gap_pct >= 10 ? "bad" : "warn"}>
            {p.price_gap_pct}% gap
          </Pill>
        ),
    },
  ];

  /* ───── Supplier vs Supplier ───── */
  const head = useMemo(() => {
    if (mode !== "head") return null;
    let aWins = 0;
    let bWins = 0;
    let tie = 0;

    const rows = products
      .map((p) => {
        const a = p.supplier_rates.find(
          (r) => String(r.supplier_id) === String(supA),
        );
        const b = p.supplier_rates.find(
          (r) => String(r.supplier_id) === String(supB),
        );
        if (
          !a ||
          !b ||
          a.latest_effective_rate === null ||
          b.latest_effective_rate === null
        )
          return null;

        const diff = a.latest_effective_rate - b.latest_effective_rate;
        const base = Math.min(a.latest_effective_rate, b.latest_effective_rate);
        const pct = base > 0 ? (Math.abs(diff) / base) * 100 : 0;

        if (Math.abs(diff) < 0.005) tie++;
        else if (diff < 0) aWins++;
        else bWins++;

        return {
          key: p.product_key,
          name: p.product_name,
          sku: p.sku,
          aRate: a.latest_effective_rate,
          bRate: b.latest_effective_rate,
          aDate: a.last_purchase_date,
          bDate: b.last_purchase_date,
          diff,
          pct,
        };
      })
      .filter(Boolean);

    return { rows, aWins, bWins, tie };
  }, [mode, products, supA, supB]);

  const headColumns = [
    {
      name: "Product",
      selector: (r) => r.name,
      sortable: true,
      grow: 2,
      wrap: true,
      cell: (r) => (
        <div>
          <Txt strong>{r.name}</Txt>
          <div>
            <Txt muted>{r.sku}</Txt>
          </div>
        </div>
      ),
    },
    {
      name: supplierById(supA)?.name || "Supplier A",
      selector: (r) => r.aRate,
      sortable: true,
      right: true,
      cell: (r) => (
        <div style={{ textAlign: "right" }}>
          <span
            className="text-xl"
            style={{
              fontWeight: r.diff < 0 ? 800 : 500,
              color: r.diff < 0 ? "#059669" : "#374151",
            }}
          >
            {rupee(r.aRate)}
          </span>
          <div>
            <Txt muted>{fmtDate(r.aDate)}</Txt>
          </div>
        </div>
      ),
    },
    {
      name: supplierById(supB)?.name || "Supplier B",
      selector: (r) => r.bRate,
      sortable: true,
      right: true,
      cell: (r) => (
        <div style={{ textAlign: "right" }}>
          <span
            className="text-xl"
            style={{
              fontWeight: r.diff > 0 ? 800 : 500,
              color: r.diff > 0 ? "#059669" : "#374151",
            }}
          >
            {rupee(r.bRate)}
          </span>
          <div>
            <Txt muted>{fmtDate(r.bDate)}</Txt>
          </div>
        </div>
      ),
    },
    {
      name: "Cheaper",
      selector: (r) => r.diff,
      sortable: true,
      center: true,
      grow: 1.2,
      wrap: true,
      cell: (r) =>
        Math.abs(r.diff) < 0.005 ? (
          <Pill tone="neutral">Same rate</Pill>
        ) : (
          <Pill tone="good">
            {r.diff < 0 ? supplierById(supA)?.name : supplierById(supB)?.name}
          </Pill>
        ),
    },
    {
      name: "Difference",
      selector: (r) => r.pct,
      sortable: true,
      right: true,
      cell: (r) =>
        Math.abs(r.diff) < 0.005 ? (
          <Txt muted>-</Txt>
        ) : (
          <Txt strong>
            {rupee(Math.abs(r.diff))} ({r.pct.toFixed(1)}%)
          </Txt>
        ),
    },
  ];

  /* ───── UI ───── */
  const tab = (key, label, Icon) => (
    <button
      type="button"
      onClick={() => setMode(key)}
      className="flex items-center gap-2 px-4 py-2 rounded-lg text-xl font-semibold transition-colors"
      style={{
        background: mode === key ? "#2f63f6" : "transparent",
        color: mode === key ? "#fff" : "#4B5563",
        border: "none",
        cursor: "pointer",
      }}
    >
      <Icon size={16} />
      {label}
    </button>
  );

  const selectCls =
    "border border-gray-300 rounded-lg px-3 py-2 text-xl bg-white w-full";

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
                  Compare Suppliers
                </h3>
                <p
                  style={{
                    fontSize: "13px",
                    color: "#6b7280",
                    margin: "2px 0 0 0",
                  }}
                >
                  See which supplier gives the best rate, credit period and
                  payment position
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
                <div className="text-tiny">Compare</div>
              </li>
            </ul>
          </div>

          {/* Tabs */}
          <div className="inline-flex bg-white border border-gray-100 shadow-sm rounded-xl p-1 gap-1 mb-6 flex-wrap">
            {tab("overview", "All Suppliers", Users)}
            {tab("product", "Product Wise", Package)}
            {tab("head", "Supplier vs Supplier", ArrowLeftRight)}
          </div>

          {/* ───────── All suppliers ───────── */}
          {mode === "overview" && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 mb-6">
                <KpiCard
                  icon={Users}
                  tone="blue"
                  label="Total Suppliers"
                  value={suppliers.length}
                />
                <KpiCard
                  icon={Scale}
                  tone="amber"
                  label="Products Compared"
                  value={overview ? overview.shared_products : "-"}
                  sub={
                    overview
                      ? `of ${overview.total_products_purchased} purchased products`
                      : null
                  }
                />
                <KpiCard
                  icon={Trophy}
                  tone="green"
                  label="Best Priced Supplier"
                  value={bestSupplier ? bestSupplier.name : "-"}
                  sub={
                    bestSupplier
                      ? bestSupplier.avg_premium_pct === 0
                        ? "Cheapest on all shared products"
                        : `+${bestSupplier.avg_premium_pct}% above cheapest on average`
                      : "No shared products yet"
                  }
                />
                <KpiCard
                  icon={Wallet}
                  tone="rose"
                  label="Total Outstanding"
                  value={rupee(totalOutstanding)}
                  sub="Across all suppliers"
                />
              </div>

              <div className="wg-box mb-50">
                <div className="flex items-center justify-between gap10 flex-wrap mb-3">
                  <SearchBox
                    value={overviewSearch}
                    onChange={setOverviewSearch}
                    placeholder="Search suppliers..."
                  />
                </div>
                <DataTable
                  columns={overviewColumns}
                  data={filteredOverview}
                  progressPending={loading && !overview}
                  noDataComponent={
                    <p className="text-xl text-gray-400 py-8">
                      No suppliers found.
                    </p>
                  }
                  {...pageProps}
                />
                {overview && overview.shared_products === 0 && (
                  <p className="text-xl text-gray-500 mt-3">
                    None of the purchased products have been bought from more
                    than one supplier yet. Once the same product is purchased
                    from two suppliers, the comparison appears here
                    automatically.
                  </p>
                )}
                <BasisNote />
                <div className="divider"></div>
              </div>
            </>
          )}

          {/* ───────── Product wise ───────── */}
          {mode === "product" && (
            <div className="wg-box mb-50">
              <div className="flex items-center justify-between gap10 flex-wrap mb-3">
                <SearchBox
                  value={search}
                  onChange={setSearch}
                  placeholder="Search by product name, SKU or barcode..."
                />
                <label
                  className="flex items-center gap-2 text-xl text-gray-700"
                  style={{ cursor: "pointer" }}
                >
                  <input
                    type="checkbox"
                    checked={commonOnly}
                    onChange={(e) => setCommonOnly(e.target.checked)}
                    style={{ width: 16, height: 16 }}
                  />
                  Only products bought from 2+ suppliers
                </label>
              </div>

              <DataTable
                columns={productColumns}
                data={products}
                progressPending={loading}
                expandableRows
                expandOnRowClicked
                expandableRowsComponent={SupplierRates}
                pointerOnHover
                noDataComponent={
                  <p className="text-xl text-gray-400 py-8">
                    {commonOnly && totalPurchased > 0
                      ? "None of the matching products have been bought from 2 or more suppliers yet. Untick the checkbox to see all matching products."
                      : "No products found."}
                  </p>
                }
                {...pageProps}
              />
              {productTotal > products.length && (
                <p className="text-xl text-gray-400 mt-3">
                  Showing the first {products.length} of {productTotal} products.
                  Use the search box to narrow down.
                </p>
              )}
              <p className="text-xl text-gray-400 mt-3">
                Click a row to see every supplier's rate for that product.
              </p>
              <BasisNote />
              <div className="divider"></div>
            </div>
          )}

          {/* ───────── Supplier vs Supplier ───────── */}
          {mode === "head" && (
            <>
              <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 mb-6">
                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "1fr auto 1fr",
                    gap: 16,
                    alignItems: "end",
                  }}
                >
                  <div>
                    <div className="text-xl text-gray-500 mb-1">Supplier A</div>
                    <select
                      value={supA}
                      onChange={(e) => setSupA(e.target.value)}
                      className={selectCls}
                    >
                      <option value="">Select supplier</option>
                      {suppliers
                        .filter((s) => String(s.id) !== String(supB))
                        .map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.name}
                          </option>
                        ))}
                    </select>
                  </div>
                  <div
                    style={{
                      width: 40,
                      height: 40,
                      borderRadius: 999,
                      background: "#EFF6FF",
                      color: "#2563EB",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      fontWeight: 800,
                      fontSize: 13,
                    }}
                  >
                    VS
                  </div>
                  <div>
                    <div className="text-xl text-gray-500 mb-1">Supplier B</div>
                    <select
                      value={supB}
                      onChange={(e) => setSupB(e.target.value)}
                      className={selectCls}
                    >
                      <option value="">Select supplier</option>
                      {suppliers
                        .filter((s) => String(s.id) !== String(supA))
                        .map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.name}
                          </option>
                        ))}
                    </select>
                  </div>
                </div>
              </div>

              {!supA || !supB ? (
                <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-10 text-xl text-center text-gray-400 mb-50">
                  Select two suppliers to compare the products they both supply.
                </div>
              ) : (
                head && (
                  <>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
                      {[
                        [supA, head.aWins],
                        [supB, head.bWins],
                      ].map(([id, wins]) => (
                        <KpiCard
                          key={id}
                          icon={TrendingDown}
                          tone="green"
                          label={`${supplierById(id)?.name || "Supplier"} is cheaper on`}
                          value={`${wins} products`}
                          sub={`Credit: ${creditLabel(supplierById(id)?.credit_days)} · Outstanding: ${rupee(supplierById(id)?.outstanding_due)}`}
                        />
                      ))}
                      <KpiCard
                        icon={Scale}
                        tone="blue"
                        label="Same rate"
                        value={`${head.tie} products`}
                        sub={`${head.rows.length} common products`}
                      />
                    </div>

                    <div className="wg-box mb-50">
                      <DataTable
                        columns={headColumns}
                        data={head.rows}
                        progressPending={loading}
                        noDataComponent={
                          <p className="text-xl text-gray-400 py-8">
                            No product has been purchased from both of these
                            suppliers yet.
                          </p>
                        }
                        {...pageProps}
                      />
                      <BasisNote />
                      <div className="divider"></div>
                    </div>
                  </>
                )
              )}
            </>
          )}
        </div>
      </div>
    </Layout>
  );
}