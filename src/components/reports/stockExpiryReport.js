import React, { useCallback, useEffect, useMemo, useState } from "react";
import DataTable from "react-data-table-component";
import axios from "axios";
import * as XLSX from "xlsx";
import Layout from "../layout";
import {
  XCircle,
  AlertTriangle,
  Clock,
  CheckCircle,
} from "lucide-react";
import { hasFeature } from "../../utils/hasFeature";
import { useAppData } from "../../context/AppDataContext";
import {
  ReportShell,
  ReportHeader,
  FilterBar,
  Field,
  ReportActions,
  SearchInput,
  Kpis,
  Kpi,
  Panel,
  Pill,
  Loading,
  Empty,
  inr,
  dateText,
  rptTableStyles,
} from "./ReportUI";

const WINDOW_OPTIONS = [
  { value: "all", label: "All batches" },
  { value: "7", label: "Expired + next 7 days" },
  { value: "30", label: "Expired + next 30 days" },
  { value: "60", label: "Expired + next 60 days" },
  { value: "90", label: "Expired + next 90 days" },
];

const formatDate = (d) => (d ? d.split("-").reverse().join("-") : "-");

const StockExpiryReport = () => {
  const BASE_URL = process.env.REACT_APP_API_BASE_URL;
  const user_data = JSON.parse(localStorage.getItem("user_detail"));
  const appData = useAppData();
  const branches = appData?.branches || [];

  // Pharmacy: 30 / 90 days; other stores keep 7 / 30 days as before
  const isPharmacy = hasFeature("pharmacy");
  const CRITICAL_DAYS = isPharmacy ? 30 : 7;
  const NEAR_DAYS = isPharmacy ? 90 : 30;

  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [windowDays, setWindowDays] = useState(isPharmacy ? "90" : "all");
  const [branchId, setBranchId] = useState("");

  useEffect(() => {
    appData?.loadBranches();
    // eslint-disable-next-line
  }, []);

  const fetchData = useCallback(async () => {
    try {
      setLoading(true);

      const params = {};
      if (windowDays !== "all") params.days = windowDays;
      if (branchId) params.branch_id = branchId;

      const res = await axios.get(`${BASE_URL}/api/reports/expiry-details`, {
        headers: {
          Authorization: `Bearer ${user_data?.token}`,
        },
        params,
      });

      if (res.data.success) {
        setData(res.data.data);
      }
    } catch (err) {
      console.error(err);
      setData([]);
    } finally {
      setLoading(false);
    }
  }, [BASE_URL, user_data?.token, windowDays, branchId]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const filteredData = useMemo(() => {
    const text = search.trim().toLowerCase();
    if (!text) return data;

    return data.filter((item) =>
      `${item.product_name} ${item.batch_no} ${item.branch_name} ${item.expiry_date}`
        .toLowerCase()
        .includes(text),
    );
  }, [data, search]);

  // Status comes from the server's days_left (independent of the browser timezone)
  const getStatus = (daysLeft) => {
    if (daysLeft < 0) return { label: "Expired", tone: "red", icon: <XCircle size={14} /> };
    if (daysLeft <= CRITICAL_DAYS)
      return { label: "Critical", tone: "amber", icon: <AlertTriangle size={14} /> };
    if (daysLeft <= NEAR_DAYS) return { label: "Near Expiry", tone: "blue", icon: <Clock size={14} /> };
    return { label: "Safe", tone: "green", icon: <CheckCircle size={14} /> };
  };

  const daysText = (d) => {
    if (d < 0) return `${Math.abs(d)} day${Math.abs(d) === 1 ? "" : "s"} ago`;
    if (d === 0) return "Today";
    return `${d} day${d === 1 ? "" : "s"}`;
  };

  const summary = useMemo(() => {
    const s = {
      expired: { count: 0, value: 0 },
      critical: { count: 0, value: 0 },
      near: { count: 0, value: 0 },
    };

    filteredData.forEach((r) => {
      const bucket =
        r.days_left < 0
          ? s.expired
          : r.days_left <= CRITICAL_DAYS
            ? s.critical
            : r.days_left <= NEAR_DAYS
              ? s.near
              : null;

      if (bucket) {
        bucket.count += 1;
        bucket.value += Number(r.stock_value || 0);
      }
    });

    return s;
  }, [filteredData, CRITICAL_DAYS, NEAR_DAYS]);

  const exportToExcel = () => {
    if (!filteredData.length) return;

    const rows = filteredData.map((r) => ({
      Branch: r.branch_name,
      Product: r.product_name,
      "Batch No": r.batch_no || "",
      "Expiry Date": formatDate(r.expiry_date),
      "Days Left": r.days_left,
      Qty: r.remaining_label ?? Number(r.remaining_qty),
      "Stock Value (Cost)": Number(r.stock_value),
      Status: getStatus(r.days_left).label,
    }));

    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Expiry");
    XLSX.writeFile(wb, `Stock_Expiry_${Date.now()}.xlsx`);
  };

  const columns = [
    {
      name: "Product",
      selector: (row) => row.product_name,
      sortable: true,
      grow: 2,
      minWidth: "220px",
      cell: (row) => (
        <div style={{ padding: "4px 0" }}>
          <span className="rp-strong">{row.product_name}</span>
          <span className="rp-sub">
            Batch {row.batch_no || "—"}
            {branches.length > 1 && row.branch_name ? ` · ${row.branch_name}` : ""}
          </span>
        </div>
      ),
    },
    {
      name: "Expiry Date",
      sortable: true,
      selector: (row) => row.expiry_date,
      cell: (row) => <span>{dateText(row.expiry_date)}</span>,
      width: "140px",
    },
    {
      name: "Days Left",
      sortable: true,
      selector: (row) => row.days_left,
      cell: (row) => (
        <span className={row.days_left < 0 ? "rp-red rp-strong" : row.days_left <= CRITICAL_DAYS ? "rp-amber rp-strong" : ""}>
          {daysText(row.days_left)}
        </span>
      ),
      width: "130px",
    },
    {
      name: "Qty",
      selector: (row) => Number(row.remaining_qty) || 0,
      cell: (row) => <span className="rp-num">{row.remaining_label ?? row.remaining_qty}</span>,
      sortable: true,
      right: true,
      minWidth: "130px",
    },
    {
      name: "Stock Value",
      selector: (row) => Number(row.stock_value),
      cell: (row) => <span className="rp-num rp-strong">{inr(row.stock_value)}</span>,
      sortable: true,
      right: true,
      minWidth: "130px",
    },
    {
      name: "Status",
      sortable: true,
      selector: (row) => row.days_left,
      center: true,
      width: "150px",
      cell: (row) => {
        const status = getStatus(row.days_left);
        return (
          <Pill tone={status.tone}>
            <span style={{ display: "inline-flex", alignItems: "center", gap: 5 }}>
              {status.icon}
              {status.label}
            </span>
          </Pill>
        );
      },
    },
  ];

  const batches = (n) => `${n} batch${n === 1 ? "" : "es"}`;

  return (
    <Layout>
      <ReportShell>
        <ReportHeader
          title="Stock Expiry Report"
          subtitle="Batches that have expired or will expire soon, with the money stuck in them"
          crumb="Stock Expiry"
        />

        <FilterBar
          actions={<ReportActions onRefresh={fetchData} refreshing={loading} onExcel={exportToExcel} />}
        >
          <Field label="Show">
            <select value={windowDays} onChange={(e) => setWindowDays(e.target.value)}>
              {WINDOW_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>{o.label}</option>
              ))}
            </select>
          </Field>
          {branches.length > 1 && (
            <Field label="Branch">
              <select value={branchId} onChange={(e) => setBranchId(e.target.value)}>
                <option value="">All Branches</option>
                {branches.map((b) => (
                  <option key={b.id} value={b.id}>{b.name}</option>
                ))}
              </select>
            </Field>
          )}
        </FilterBar>

        <Kpis cols={3}>
          <Kpi
            title="Expired"
            value={inr(summary.expired.value)}
            extra={batches(summary.expired.count)}
            tone="red"
            icon={<XCircle size={14} />}
          />
          <Kpi
            title={`Critical (≤ ${CRITICAL_DAYS} days)`}
            value={inr(summary.critical.value)}
            extra={batches(summary.critical.count)}
            tone="amber"
            icon={<AlertTriangle size={14} />}
          />
          <Kpi
            title={`Near expiry (≤ ${NEAR_DAYS} days)`}
            value={inr(summary.near.value)}
            extra={batches(summary.near.count)}
            tone="blue"
            icon={<Clock size={14} />}
          />
        </Kpis>

        <Panel
          title="Batches"
          meta={batches(filteredData.length)}
          right={
            <SearchInput
              placeholder="Search product, batch, branch..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          }
        >
          <DataTable
            columns={columns}
            data={filteredData}
            progressPending={loading}
            progressComponent={<Loading text="Loading batches..." />}
            pagination
            paginationPerPage={10}
            paginationRowsPerPageOptions={[10, 25, 50, 100]}
            highlightOnHover
            customStyles={rptTableStyles}
            noDataComponent={<Empty title="No batches found for this selection" />}
          />
        </Panel>
      </ReportShell>
    </Layout>
  );
};

export default StockExpiryReport;
