import React, { useEffect, useState, useCallback } from "react";
import axios from "axios";
import DataTable from "react-data-table-component";
import Layout from "../layout";
import { CSVLink } from "react-csv";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { RefreshCw, RotateCcw, FileSpreadsheet, FileDown } from "lucide-react";
import {
  ReportShell,
  ReportHeader,
  FilterBar,
  Field,
  IconButton,
  SearchInput,
  Kpis,
  Kpi,
  Panel,
  Pill,
  Totals,
  Loading,
  Empty,
  inr,
  rptTableStyles,
} from "./ReportUI";


const BASE_URL = process.env.REACT_APP_API_BASE_URL;

const ShiftHistory = () => {
  const user_data = JSON.parse(localStorage.getItem("user_detail"));
  const today = new Date().toISOString().split("T")[0];

  const [records, setRecords] = useState([]);
  const [filteredRecords, setFilteredRecords] = useState([]);
  const [staffList, setStaffList] = useState([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const perPage = 10;

  const [summary, setSummary] = useState({
    totalShifts: 0,
    totalCashCollected: 0,
    totalDiscrepancy: 0,
    totalOpening: 0,
    totalExpenses: 0,
    totalExpected: 0,
    totalActual: 0,
  });

  // Total Sales (fetched from Sales Report for the selected date range)
  const [totalSales, setTotalSales] = useState(0);
  const [salesLoading, setSalesLoading] = useState(false);

  const [filters, setFilters] = useState({
    from_date: today,
    to_date: today,
    cashier_id: "",
  });

  const fmt = (d) =>
    d
      ? new Date(d).toLocaleString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      })
      : "—";

  const num = (v) => parseFloat(v || 0).toFixed(2);

  // Fetch shift report
  const fetchReport = useCallback(
    async (overrideFilters) => {
      setLoading(true);
      const f = overrideFilters || filters;
      try {
        const params = {};
        if (f.from_date) params.from_date = f.from_date;
        if (f.to_date) params.to_date = f.to_date;
        if (f.cashier_id) params.cashier_id = f.cashier_id;

        const response = await axios.get(
          `${BASE_URL}/api/staff/shift-history`,
          {
            headers: {
              Accept: "application/json",
              Authorization: `Bearer ${user_data?.token}`,
            },
            params,
          },
        );

        const data = response.data.data || [];
        setRecords(data);
        setFilteredRecords(data);
      } catch (error) {
        console.error("Error fetching shift history:", error);
      } finally {
        setLoading(false);
      }
    },
    [filters, user_data?.token],
  );

  // Fetch total sales for the same date range from Sales Report API
  const fetchTotalSales = useCallback(
    async (overrideFilters) => {
      const f = overrideFilters || filters;
      setSalesLoading(true);
      try {
        const params = {
          date_range: "custom",
          date_from: f.from_date,
          date_to: f.to_date,
          bill_status: "all",
          branch_id: null,
        };

        const res = await axios.get(`${BASE_URL}/api/reports/sales-report`, {
          headers: {
            Accept: "application/json",
            Authorization: `Bearer ${user_data?.token}`,
          },
          params,
        });

        const grossSales = res.data?.kpis?.gross_sales ?? 0;
        setTotalSales(parseFloat(grossSales) || 0);
      } catch (error) {
        console.error("Error fetching total sales:", error);
        setTotalSales(0);
      } finally {
        setSalesLoading(false);
      }
    },
    [user_data?.token],
  );

  useEffect(() => {
    fetchReport();
    fetchTotalSales();
  }, [filters]);

  // Client-side search
  useEffect(() => {
    const text = search.toLowerCase();
    setFilteredRecords(
      records.filter(
        (r) =>
          (r.user?.name?.toLowerCase() || "").includes(text) ||
          (r.user?.username?.toLowerCase() || "").includes(text) ||
          (r.opened_at || "").includes(text),
      ),
    );
  }, [search, records]);

  // Recompute summary totals whenever filtered records change
  useEffect(() => {
    const newSummary = {
      totalShifts: filteredRecords.length,
      totalCashCollected: filteredRecords.reduce(
        (s, r) => s + parseFloat(r.cash_collected || 0),
        0,
      ),
      totalDiscrepancy: filteredRecords.reduce(
        (s, r) => s + parseFloat(r.discrepancy || 0),
        0,
      ),
      totalOpening: filteredRecords.reduce(
        (s, r) => s + parseFloat(r.opening_balance || 0),
        0,
      ),
      totalExpenses: filteredRecords.reduce(
        (s, r) => s + parseFloat(r.other_expenses || 0),
        0,
      ),
      totalExpected: filteredRecords.reduce(
        (s, r) => s + parseFloat(r.expected_closing_balance || 0),
        0,
      ),
      totalActual: filteredRecords.reduce(
        (s, r) => s + parseFloat(r.closing_balance || 0),
        0,
      ),
    };
    setSummary(newSummary);
  }, [filteredRecords]);

  // Staff list (cashiers only — managers excluded from this filter)
  useEffect(() => {
    axios
      .get(`${BASE_URL}/api/staff`, {
        headers: {
          Accept: "application/json",
          Authorization: `Bearer ${user_data?.token}`,
        },
      })
      .then((res) => {
        const all = res.data.data || [];
        setStaffList(all.filter((s) => s.role === "cashier"));
      })
      .catch(console.error);
  }, []);

  const handleFilterChange = (e) =>
    setFilters((prev) => ({ ...prev, [e.target.name]: e.target.value }));

  const handleClearFilters = () => {
    const cleared = { from_date: today, to_date: today, cashier_id: "" };
    setFilters(cleared);
    fetchReport(cleared);
    fetchTotalSales(cleared);
  };

  // Discrepancy badge
  const discrepancyBadge = (val) => {
    const d = parseFloat(val || 0);
    if (Math.abs(d) <= 0.01) return <Pill tone="green">✓ Balanced</Pill>;
    if (d < 0) return <Pill tone="red">Short {inr(Math.abs(d))}</Pill>;
    return <Pill tone="amber">Excess {inr(d)}</Pill>;
  };

  const money = (key, cls = "") => ({
    selector: (row) => parseFloat(row[key]) || 0,
    sortable: true,
    right: true,
    width: "125px",
    cell: (row) => <span className={`rp-num ${cls}`}>{inr(row[key])}</span>,
  });

  // Columns
  const columns = [
    {
      name: "#",
      cell: (row, index) => <span className="rp-muted">{(currentPage - 1) * perPage + index + 1}</span>,
      width: "56px",
    },
    {
      name: "Cashier",
      selector: (row) => row.user?.name,
      sortable: true,
      minWidth: "160px",
      cell: (row) => (
        <div style={{ padding: "4px 0" }}>
          <span className="rp-strong">{row.user?.name || "—"}</span>
          {row.user?.username && <span className="rp-sub">@{row.user.username}</span>}
        </div>
      ),
    },
    {
      name: "Shift",
      selector: (row) => row.created_at,
      sortable: true,
      minWidth: "190px",
      cell: (row) => (
        <div style={{ padding: "4px 0" }}>
          <span>{fmt(row.created_at)}</span>
          <span className="rp-sub">to {fmt(row.updated_at)}</span>
        </div>
      ),
    },
    { name: "Opening", ...money("opening_balance") },
    {
      name: "Cash In",
      selector: (row) => parseFloat(row.cash_collected) || 0,
      sortable: true,
      right: true,
      width: "125px",
      cell: (row) => <span className="rp-num rp-green">+{inr(row.cash_collected)}</span>,
    },
    {
      name: "Expenses",
      selector: (row) => parseFloat(row.other_expenses) || 0,
      sortable: true,
      right: true,
      width: "125px",
      cell: (row) =>
        parseFloat(row.other_expenses || 0) > 0 ? (
          <span className="rp-num rp-red" title={row.expense_description || ""}>
            −{inr(row.other_expenses)}
          </span>
        ) : (
          <span className="rp-muted">—</span>
        ),
    },
    { name: "Expected", ...money("expected_closing_balance") },
    { name: "Counted", ...money("closing_balance", "rp-strong") },
    {
      name: "Status",
      selector: (row) => parseFloat(row.discrepancy) || 0,
      sortable: true,
      width: "160px",
      cell: (row) => discrepancyBadge(row.discrepancy),
    },
    {
      name: "Expense Note",
      selector: (row) => row.expense_description,
      minWidth: "160px",
      wrap: true,
      cell: (row) => <span className="rp-muted">{row.expense_description || "—"}</span>,
    },
  ];

  // Export
  const getExportData = () =>
    filteredRecords.map((r) => ({
      Cashier: r.user?.name || "—",
      Username: r.user?.username || "—",
      "Opened At": fmt(r.opened_at),
      "Closed At": fmt(r.closed_at),
      "Opening (₹)": num(r.opening_balance),
      "Cash In (₹)": num(r.cash_collected),
      "Expenses (₹)": num(r.other_expenses),
      "Expected (₹)": num(r.expected_closing_balance),
      "Actual (₹)": num(r.closing_balance),
      "Discrepancy (₹)": num(r.discrepancy),
      "Expense Note": r.expense_description || "—",
    }));

  const exportToPDF = () => {
    const doc = new jsPDF({ orientation: "landscape" });
    doc.setFontSize(14);
    doc.text("Shift History Report", 14, 15);
    doc.setFontSize(10);
    doc.text(`Date: ${filters.from_date} to ${filters.to_date}`, 14, 22);

    // Use "Rs." in the PDF only — UI/CSV keep the ₹ symbol.
    const rs = (v) => `Rs. ${num(v)}`;

    autoTable(doc, {
      startY: 28,
      head: [
        [
          "Cashier",
          "Opened At",
          "Closed At",
          "Opening",
          "Cash In",
          "Expenses",
          "Expected",
          "Actual",
          "Discrepancy",
        ],
      ],
      body: filteredRecords.map((r) => [
        r.user?.name || "—",
        fmt(r.opened_at),
        fmt(r.closed_at),
        rs(r.opening_balance),
        rs(r.cash_collected),
        rs(r.other_expenses),
        rs(r.expected_closing_balance),
        rs(r.closing_balance),
        rs(r.discrepancy),
      ]),
      foot: [
        [
          "TOTAL",
          "",
          "",
          `Rs. ${summary.totalOpening.toFixed(2)}`,
          `Rs. ${summary.totalCashCollected.toFixed(2)}`,
          `Rs. ${summary.totalExpenses.toFixed(2)}`,
          `Rs. ${summary.totalExpected.toFixed(2)}`,
          `Rs. ${summary.totalActual.toFixed(2)}`,
          `Rs. ${summary.totalDiscrepancy.toFixed(2)}`,
        ],
      ],
      styles: { fontSize: 9 },
      headStyles: { fillColor: [30, 58, 95] },
      footStyles: {
        fillColor: [241, 245, 249],
        textColor: [30, 41, 59],
        fontStyle: "bold",
      },
    });

    doc.save(`shift-history-${filters.from_date}.pdf`);
  };

  const exportData = getExportData();

  return (
    <Layout>
      <ReportShell>
        <ReportHeader
          title="Shift History Report"
          subtitle="Cash drawer opening, closing and shortages for every cashier shift"
          crumb="Shift History"
        />

        <FilterBar
          actions={
            <>
              <IconButton
                tone="blue"
                title="Refresh"
                onClick={() => {
                  fetchReport();
                  fetchTotalSales();
                }}
                disabled={loading}
              >
                <RefreshCw size={17} className={loading ? "animate-spin" : ""} />
              </IconButton>
              <IconButton tone="gray" title="Clear filters" onClick={handleClearFilters}>
                <RotateCcw size={17} />
              </IconButton>
              <CSVLink
                data={exportData}
                filename={`shift-history-${filters.from_date}.csv`}
                title="Export as CSV"
                className="rp-icon-btn is-green"
              >
                <FileSpreadsheet size={17} />
              </CSVLink>
              <IconButton tone="red" title="Export as PDF" onClick={exportToPDF}>
                <FileDown size={17} />
              </IconButton>
            </>
          }
        >
          <Field label="Start Date">
            <input type="date" name="from_date" value={filters.from_date} onChange={handleFilterChange} />
          </Field>
          <Field label="End Date">
            <input type="date" name="to_date" value={filters.to_date} onChange={handleFilterChange} />
          </Field>
          <Field label="Cashier">
            <select name="cashier_id" value={filters.cashier_id} onChange={handleFilterChange}>
              <option value="">All Cashiers</option>
              {staffList.map((s) => (
                <option key={s.id} value={s.id}>{s.name}</option>
              ))}
            </select>
          </Field>
        </FilterBar>

        <Kpis cols={5}>
          <Kpi title="Shifts" value={summary.totalShifts} tone="slate" />
          <Kpi title="Total sales" value={salesLoading ? "…" : inr(totalSales)} tone="blue" />
          <Kpi title="Cash collected" value={inr(summary.totalCashCollected)} tone="green" />
          <Kpi title="Expenses" value={inr(summary.totalExpenses)} tone="amber" />
          <Kpi
            title="Net difference"
            value={inr(summary.totalDiscrepancy)}
            extra={
              Math.abs(summary.totalDiscrepancy) <= 0.01
                ? "Drawer balanced"
                : summary.totalDiscrepancy < 0
                  ? "Cash short"
                  : "Cash excess"
            }
            tone={summary.totalDiscrepancy < -0.01 ? "red" : Math.abs(summary.totalDiscrepancy) <= 0.01 ? "green" : "amber"}
          />
        </Kpis>

        <Panel
          title="Shifts"
          meta={`${filteredRecords.length} shifts`}
          right={
            <SearchInput
              placeholder="Search cashier name or username..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          }
        >
          <DataTable
            columns={columns}
            data={filteredRecords}
            pagination
            paginationPerPage={perPage}
            onChangePage={(page) => setCurrentPage(page)}
            highlightOnHover
            progressPending={loading}
            progressComponent={<Loading text="Loading shifts..." />}
            noDataComponent={<Empty title="No shift records found" />}
            customStyles={rptTableStyles}
          />
          {filteredRecords.length > 0 && (
            <Totals
              items={[
                ["Opening", inr(summary.totalOpening)],
                ["Cash in", inr(summary.totalCashCollected), "rp-green"],
                ["Expenses", inr(summary.totalExpenses), "rp-red"],
                ["Expected", inr(summary.totalExpected)],
                ["Counted", inr(summary.totalActual)],
                ["Difference", inr(summary.totalDiscrepancy), summary.totalDiscrepancy < -0.01 ? "rp-red" : "rp-green"],
              ]}
            />
          )}
        </Panel>
      </ReportShell>
    </Layout>
  );
};

export default ShiftHistory;
