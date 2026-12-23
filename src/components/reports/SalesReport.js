import React, { useEffect, useState } from "react";
import axios from "axios";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import * as XLSX from "xlsx";
import Layout from "../layout";
import { useAppData } from "../../context/AppDataContext";
import { RefreshCw, FileSpreadsheet, FileDown } from "lucide-react";
import DataTable from "react-data-table-component";

const getInvoiceCustomerName = (row) =>
  row.customer?.name ||
  row.customer_name ||
  row.customerName ||
  "Walk-in Customer";

const getInvoiceCustomerMobile = (row) =>
  row.customer?.mobile || row.customer_mobile || row.mobile || "-";

const formatPaymentMethod = (method) => {
  const value = String(method || "").trim();
  const normalized = value.toLowerCase().replace(/\s+/g, "");

  if (!value || normalized === "n/a" || normalized === "na") {
    return "Due";
  }

  if (normalized.includes("cash") && normalized.includes("online")) {
    return "Split Payment";
  }

  return value || "-";
};

// Keep payment methods in a predictable order, regardless of their amounts.
const getPaymentMethodOrder = (method) => {
  const value = String(method || "").trim().toLowerCase().replace(/[\s_-]+/g, "");
  if (value.includes("cash") && value.includes("online")) return 3;
  if (value === "cash" || value.includes("cash")) return 0;
  if (value === "online" || value.includes("online") || value === "upi") return 1;
  if (value.includes("wallet")) return 2;
  if (!value || value === "n/a" || value === "na" || value === "due") return 99;
  return 3;
};

const sortPaymentMethods = (rows = []) =>
  [...rows].sort((a, b) => {
    const orderDifference = getPaymentMethodOrder(a.method) - getPaymentMethodOrder(b.method);
    if (orderDifference !== 0) return orderDifference;
    return String(a.method || "").localeCompare(String(b.method || ""));
  });

const tableStyles = {
  headCells: {
    style: {
      fontWeight: 700,
      fontSize: "12px",
      letterSpacing: "0.04em",
      textTransform: "uppercase",
      color: "#64748b",
      backgroundColor: "#f8fafc",
      padding: "12px 14px",
    },
  },
  cells: {
    style: {
      fontSize: "15px",
      color: "#334155",
      padding: "13px 14px",
    },
  },
  rows: { style: { minHeight: "56px" } },
};

const TABS = [
  { key: "invoices", label: "Invoices" },
  { key: "products", label: "Products" },
  { key: "payments", label: "Payments" },
  { key: "summary", label: "Summary" },
  { key: "overrides", label: "Overrides" },
];

export default function SalesReport() {
  const BASE_URL = process.env.REACT_APP_API_BASE_URL;
  const user_data = JSON.parse(localStorage.getItem("user_detail"));

  const defaultFilters = {
    date_range: "this_month",
    date_from: "",
    date_to: "",
    bill_status: "all",
    branch_id: "",
  };

  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState("invoices");
  const [filters, setFilters] = useState(defaultFilters);
  const appData = useAppData();
  const branches = appData?.branches || [];

  const resetFilters = () => {
    setFilters(defaultFilters);
  };

  const fetchBranches = () => {
    appData?.loadBranches();
  };

  const fetchReport = async () => {
    const token = user_data?.token;

    try {
      const params = {
        date_range: filters.date_range,
        bill_status: filters.bill_status,
        branch_id: filters.branch_id || null,
      };

      if (filters.date_range === "custom") {
        params.date_from = filters.date_from;
        params.date_to = filters.date_to;
      }

      const res = await axios.get(`${BASE_URL}/api/reports/sales-report`, {
        headers: {
          Accept: "application/json",
          Authorization: `Bearer ${token}`,
        },
        params,
      });

      setReport(res.data);
      setLoading(false);
    } catch (err) {
      console.error(err);
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchBranches();
  }, []);

  useEffect(() => {
    fetchReport();
  }, [filters]);

  const getSummaryData = () => {
    if (!report) return {};

    if (
      report.payment_methods?.summary &&
      Object.keys(report.payment_methods.summary).length > 0
    ) {
      return report.payment_methods.summary;
    }

    const generatedSummary = {};

    (report.invoices?.rows || []).forEach((inv) => {
      const method = inv.payment_methods || "N/A";
      if (!generatedSummary[method]) {
        generatedSummary[method] = {
          amount: 0,
          count: 0,
          bills: [],
        };
      }

      const isDue = method === "N/A";
      const paidAmount = Number(inv.paid_amount) || 0;
      const totalAmount = Number(inv.total_amount) || 0;
      const dueAmount = Number(inv.due_amount) || 0;

      generatedSummary[method].amount += isDue
        ? dueAmount
        : paidAmount || totalAmount;
      generatedSummary[method].count += 1;
      if (inv.bill_no) {
        generatedSummary[method].bills.push(inv.bill_no);
      }
    });

    if (Object.keys(generatedSummary).length === 0) {
      (report.payment_methods?.rows || []).forEach((pm) => {
        generatedSummary[pm.method] = {
          amount: Number(pm.total_collected || 0),
          count: 0,
          bills: [],
        };
      });
    }

    return generatedSummary;
  };

  const exportToExcel = () => {
    if (!report) return;

    let csvData = [];

    csvData.push(["--- PAYMENT METHOD BREAKDOWN ---"]);
    csvData.push(["Payment Method", "Total Collected", "Share %"]);

    sortPaymentMethods(report.payment_methods?.rows || []).forEach((pm) => {
      csvData.push([pm.method, pm.total_collected, `${pm.share_pct}%`]);
    });

    csvData.push([
      "Grand Total Collected",
      report.payment_methods?.grand_total || 0,
      "100%",
    ]);
    csvData.push([]);
    csvData.push([`--- ${activeTab.toUpperCase()} DETAILED REPORT ---`]);

    let headers = [];
    let rows = [];

    if (activeTab === "invoices") {
      headers = [
        "Date",
        "Bill No",
        "Customer Name",
        "Mobile No",
        "Subtotal",
        "GST",
        "Total",
        "Paid",
        "Due",
        "Profit",
        "Status",
        "Payment Method",
      ];
      rows = (report.invoices?.rows || []).map((row) => [
        new Date(row.created_at).toLocaleDateString(),
        String(row.bill_no),
        getInvoiceCustomerName(row),
        getInvoiceCustomerMobile(row),
        row.subtotal,
        row.total_gst,
        row.total_amount,
        row.paid_amount,
        row.due_amount,
        row.total_profit,
        row.payment_status,
        formatPaymentMethod(row.payment_methods),
      ]);
    } else if (activeTab === "products") {
      headers = ["Product Name", "Qty Sold", "Net Revenue", "Profit"];
      rows = (report.products?.rows || []).map((p) => [
        p.product_name,
        p.qty_sold,
        p.net_revenue,
        p.total_profit,
      ]);
    } else if (activeTab === "payments") {
      headers = ["Method", "Total Collected", "Share %"];
      rows = sortPaymentMethods(report.payment_methods?.rows || []).map((p) => [
        formatPaymentMethod(p.method),
        p.total_collected,
        `${p.share_pct}%`,
      ]);
    } else if (activeTab === "summary") {
      const summaryObj = getSummaryData();
      headers = [
        "Payment Mode",
        "Total Amount",
        "Bill Count",
        "Associated Bills",
      ];
      rows = Object.entries(summaryObj).map(([method, item]) => [
        formatPaymentMethod(method).toUpperCase(),
        Number(item?.amount ?? 0),
        Number(item?.count ?? 0),
        Array.isArray(item?.bills)
          ? item.bills.join(", ")
          : typeof item?.bills === "string"
            ? item.bills
            : "N/A",
      ]);
    } else if (activeTab === "overrides") {
      headers = [
        "Bill No",
        "Product Name",
        "Original Price",
        "Override Price",
        "Value Leakage",
      ];
      rows = (report.price_overrides?.rows || []).map((o) => [
        String(o.bill_no),
        o.product_name,
        o.original_price,
        o.override_price,
        o.value_leakage,
      ]);
    }

    csvData.push(headers);
    csvData = csvData.concat(rows);

    const worksheet = XLSX.utils.aoa_to_sheet(csvData);
    const billNoColumn = headers.indexOf("Bill No");

    if (billNoColumn !== -1) {
      const firstDataRow = csvData.length - rows.length;
      rows.forEach((_, rowIndex) => {
        const cellAddress = XLSX.utils.encode_cell({
          r: firstDataRow + rowIndex,
          c: billNoColumn,
        });
        if (worksheet[cellAddress]) {
          worksheet[cellAddress].t = "s";
          worksheet[cellAddress].v = String(rows[rowIndex][billNoColumn]);
        }
      });
    }

    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Sales Report");
    XLSX.writeFile(workbook, `Sales_Report_${activeTab}_${Date.now()}.xlsx`);
  };

  const exportToPDF = () => {
    if (!report) return;

    const doc = new jsPDF("landscape");
    doc.setFontSize(16);
    doc.text(`Sales Report - ${activeTab.toUpperCase()}`, 14, 15);
    doc.setFontSize(10);
    doc.text(`Generated on: ${new Date().toLocaleString()}`, 14, 21);

    doc.setFontSize(12);
    doc.text("Payment Method Breakdown", 14, 28);

    const paymentHeaders = [["Method", "Total Collected (Rs.)", "Share (%)"]];
    const paymentRows = sortPaymentMethods(report.payment_methods?.rows || []).map((p) => [
      formatPaymentMethod(p.method),
      `Rs. ${p.total_collected}`,
      `${p.share_pct}%`,
    ]);

    paymentRows.push([
      "Grand Total",
      `Rs. ${report.payment_methods?.grand_total || 0}`,
      "100%",
    ]);

    autoTable(doc, {
      head: paymentHeaders,
      body: paymentRows,
      startY: 32,
      theme: "striped",
      styles: { fontSize: 8 },
      headStyles: { fillColor: [16, 185, 129] },
      margin: { bottom: 10 },
    });

    const nextStartY = doc.lastAutoTable.finalY + 10;
    doc.text(`${activeTab.toUpperCase()} Details`, 14, nextStartY);

    let headers = [];
    let rows = [];

    if (activeTab === "invoices") {
      headers = [
        [
          "Date",
          "Bill No",
          "Customer Name",
          "Mobile No",
          "Subtotal",
          "GST",
          "Total",
          "Paid",
          "Due",
          "Profit",
          "Status",
          "Payment Method",
        ],
      ];
      rows = (report.invoices?.rows || []).map((row) => [
        new Date(row.created_at).toLocaleDateString(),
        String(row.bill_no),
        getInvoiceCustomerName(row),
        getInvoiceCustomerMobile(row),
        `Rs. ${row.subtotal}`,
        `Rs. ${row.total_gst}`,
        `Rs. ${row.total_amount}`,
        `Rs. ${row.paid_amount}`,
        `Rs. ${row.due_amount}`,
        `Rs. ${row.total_profit}`,
        row.payment_status,
        formatPaymentMethod(row.payment_methods),
      ]);
    } else if (activeTab === "products") {
      headers = [["Product Name", "Qty Sold", "Net Revenue", "Profit"]];
      rows = (report.products?.rows || []).map((p) => [
        p.product_name,
        p.qty_sold,
        `Rs. ${p.net_revenue}`,
        `Rs. ${p.total_profit}`,
      ]);
    } else if (activeTab === "payments") {
      headers = [["Method", "Total Collected", "Share %"]];
      rows = (report.payment_methods?.rows || []).map((p) => [
        formatPaymentMethod(p.method),
        `Rs. ${p.total_collected}`,
        `${p.share_pct}%`,
      ]);
    } else if (activeTab === "summary") {
      const summaryObj = getSummaryData();
      headers = [
        ["Payment Mode", "Total Amount", "Bill Count", "Associated Bills"],
      ];
      rows = Object.entries(summaryObj).map(([method, item]) => [
        formatPaymentMethod(method).toUpperCase(),
        `Rs. ${item?.amount ?? 0}`,
        `${item?.count ?? 0} bills`,
        Array.isArray(item?.bills)
          ? item.bills.join(", ")
          : typeof item?.bills === "string"
            ? item.bills
            : "N/A",
      ]);
    } else if (activeTab === "overrides") {
      headers = [
        [
          "Bill No",
          "Product Name",
          "Original Price",
          "Override Price",
          "Value Leakage",
        ],
      ];
      rows = (report.price_overrides?.rows || []).map((o) => [
        o.bill_no,
        o.product_name,
        `Rs. ${o.original_price}`,
        `Rs. ${o.override_price}`,
        `Rs. ${o.value_leakage}`,
      ]);
    }

    autoTable(doc, {
      head: headers,
      body: rows,
      startY: nextStartY + 4,
      theme: "grid",
      styles: { fontSize: 8 },
      headStyles: { fillColor: [37, 99, 235] },
      didParseCell: function (data) {
        if (
          activeTab === "invoices" &&
          data.section === "body" &&
          data.column.index === 8
        ) {
          const rawVal = String(data.cell.raw).replace("Rs. ", "").trim();
          if (parseFloat(rawVal) > 0) {
            data.cell.styles.textColor = [220, 38, 38];
            data.cell.styles.fontStyle = "bold";
          }
        }
      },
    });

    doc.save(`Sales_Report_${activeTab}_${Date.now()}.pdf`);
  };

  if (loading)
    return (
      <Layout>
        <style>{reportStyles}</style>
        <div className="rp-shell">
          <div className="rp-empty">
            <span className="rp-spinner" />
            <h4>Loading sales report...</h4>
          </div>
        </div>
      </Layout>
    );

  if (!report)
    return (
      <Layout>
        <style>{reportStyles}</style>
        <div className="rp-shell">
          <div className="rp-empty">
            <h4>No data available.</h4>
          </div>
        </div>
      </Layout>
    );

  const k = report.kpis;
  const summaryData = getSummaryData();

  return (
    <Layout>
      <style>{reportStyles}</style>
      <div className="rp-shell">
        {/* Header */}
        <div className="rp-header">
          <div>
            <h3 className="rp-title">Sales Report</h3>
            <p className="rp-subtitle">
              Revenue, profit, collections and payment breakup
            </p>
          </div>
        </div>

        {/* Filters */}
        <div className="rp-card rp-filters">
          <div className="rp-filter-fields">
            <div className="rp-field">
              <label>Date Range</label>
              <select
                value={filters.date_range}
                onChange={(e) =>
                  setFilters({ ...filters, date_range: e.target.value })
                }
              >
                <option value="today">Today</option>
                <option value="yesterday">Yesterday</option>
                <option value="last_7_days">Last 7 Days</option>
                <option value="this_month">This Month</option>
                <option value="custom">Custom</option>
              </select>
            </div>

            {filters.date_range === "custom" && (
              <>
                <div className="rp-field">
                  <label>From</label>
                  <input
                    type="date"
                    value={filters.date_from}
                    onChange={(e) =>
                      setFilters({ ...filters, date_from: e.target.value })
                    }
                  />
                </div>
                <div className="rp-field">
                  <label>To</label>
                  <input
                    type="date"
                    value={filters.date_to}
                    onChange={(e) =>
                      setFilters({ ...filters, date_to: e.target.value })
                    }
                  />
                </div>
              </>
            )}

            <div className="rp-field">
              <label>Bill Status</label>
              <select
                value={filters.bill_status}
                onChange={(e) =>
                  setFilters({ ...filters, bill_status: e.target.value })
                }
              >
                <option value="all">All</option>
                <option value="completed">Completed</option>
                <option value="pending">Pending</option>
              </select>
            </div>

            <div className="rp-field">
              <label>Branch</label>
              <select
                value={filters.branch_id}
                onChange={(e) =>
                  setFilters({ ...filters, branch_id: e.target.value })
                }
              >
                <option value="">All Branches</option>
                {branches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="rp-actions">
            <button
              onClick={resetFilters}
              title="Reset filters"
              className="rp-icon-btn is-blue"
            >
              <RefreshCw size={18} />
            </button>
            <button
              onClick={exportToExcel}
              title="Export as Excel"
              className="rp-icon-btn is-green"
            >
              <FileSpreadsheet size={18} />
            </button>
            <button
              onClick={exportToPDF}
              title="Export as PDF"
              className="rp-icon-btn is-red"
            >
              <FileDown size={18} />
            </button>
          </div>
        </div>

        {/* KPIs */}
        <div className="rp-kpis">
          <Card title="Gross Sales" value={k.gross_sales} tone="blue" />
          <Card title="COGS" value={k.total_cogs} tone="amber" />
          <Card
            title="Profit"
            value={k.total_profit}
            extra={`Margin ${k.profit_margin_pct}%`}
            tone="green"
          />
          <Card title="Collected" value={k.total_collected} tone="teal" />
          <Card title="Outstanding" value={k.total_due} tone="red" />
          <Card title="CGST" value={k.tax_breakdown.cgst} tone="purple" />
          <Card title="SGST" value={k.tax_breakdown.sgst} tone="purple" />
          <Card title="IGST" value={k.tax_breakdown.igst} tone="purple" />
        </div>

        {/* Tabs */}
        <div className="rp-tabs">
          {TABS.map((tab) => (
            <button
              key={tab.key}
              onClick={() => setActiveTab(tab.key)}
              className={`rp-tab ${activeTab === tab.key ? "is-active" : ""}`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {activeTab === "invoices" && <InvoiceTable data={report.invoices} />}
        {activeTab === "products" && <ProductTable data={report.products} />}
        {activeTab === "payments" && (
          <PaymentTable data={report.payment_methods} />
        )}
        {activeTab === "summary" && (
          <PaymentSummaryTable summary={summaryData} />
        )}
        {activeTab === "overrides" && (
          <OverrideTable data={report.price_overrides} />
        )}
      </div>
    </Layout>
  );
}

const Card = ({ title, value, extra, tone = "blue" }) => (
  <div className={`rp-kpi tone-${tone}`}>
    <p className="rp-kpi-title">{title}</p>
    <h2 className="rp-kpi-value">₹{value}</h2>
    {extra && <p className="rp-kpi-extra">{extra}</p>}
  </div>
);

const InvoiceTable = ({ data }) => {
  const columns = [
    {
      name: "Date",
      width: "112px",
      selector: (row) => row.created_at,
      sortable: true,
      cell: (row) => new Date(row.created_at).toLocaleDateString(),
    },
    {
      name: "Bill No",
      width: "145px",
      selector: (row) => row.bill_no,
      sortable: true,
      wrap: true,
      cell: (row) => <strong className="rp-strong">{row.bill_no}</strong>,
    },
    {
      name: "Customer Name",
      minWidth: "155px",
      grow: 1.3,
      selector: (row) => getInvoiceCustomerName(row),
      sortable: true,
      wrap: true,
    },
    {
      name: "Mobile No",
      width: "135px",
      selector: (row) => getInvoiceCustomerMobile(row),
    },
    {
      name: "Subtotal",
      width: "112px",
      selector: (row) => row.subtotal,
      sortable: true,
      right: true,
      cell: (row) => <span>₹{row.subtotal}</span>,
    },
    {
      name: "GST",
      width: "112px",
      selector: (row) => row.total_gst,
      sortable: true,
      right: true,
      cell: (row) => <span>₹{row.total_gst}</span>,
    },
    {
      name: "Total",
      width: "112px",
      selector: (row) => row.total_amount,
      sortable: true,
      right: true,
      cell: (row) => <strong className="rp-strong">₹{row.total_amount}</strong>,
    },
    {
      name: "Paid",
      width: "112px",
      selector: (row) => row.paid_amount,
      sortable: true,
      right: true,
      cell: (row) => <span>₹{row.paid_amount}</span>,
    },
    {
      name: "Due",
      width: "112px",
      selector: (row) => row.due_amount,
      sortable: true,
      right: true,
      cell: (row) => (
        <strong className={row.due_amount > 0 ? "rp-red" : "rp-green"}>
          ₹{row.due_amount}
        </strong>
      ),
    },
    {
      name: "Profit",
      width: "112px",
      selector: (row) => row.total_profit,
      sortable: true,
      right: true,
      cell: (row) => <strong className="rp-green">₹{row.total_profit}</strong>,
    },
    {
      name: "Status",
      width: "112px",
      center: true,
      cell: (row) => <StatusBadge status={row.payment_status} />,
    },
    {
      name: "Payment Method",
      width: "150px",
      center: true,
      wrap: true,
      cell: (row) => formatPaymentMethod(row.payment_methods),
    },
  ];

  const t = data.totals || {};
  const totalItems = [
    ["Subtotal", t.subtotal, ""],
    ["GST", t.total_gst, ""],
    ["Total", t.total_amount, ""],
    ["Paid", t.paid_amount, ""],
    ["Due", t.due_amount, "rp-red"],
    ["Profit", t.total_profit, "rp-green"],
  ];

  return (
    <div className="rp-panel">
      <div className="rp-panel-head">
        <span className="rp-panel-title">Invoices</span>
        <span className="rp-panel-meta">{data.rows?.length || 0} bills</span>
      </div>
      <div className="rp-invoice-table-wrap">
        <DataTable
          columns={columns}
          data={data.rows}
          pagination
          highlightOnHover
          responsive={false}
          customStyles={{
            ...tableStyles,
            table: { style: { minWidth: "1450px", width: "100%" } },
          }}
        />
      </div>
      <div className="rp-totals rp-invoice-totals">
        {totalItems.map(([label, val, cls]) => (
          <div key={label} className="rp-total-item">
            <span>{label}</span>
            <strong className={cls}>
              ₹{(Number(val) || 0).toFixed(2)}
            </strong>
          </div>
        ))}
      </div>
    </div>
  );
};

const ProductTable = ({ data }) => {
  const columns = [
    {
      name: "Name",
      selector: (row) => row.product_name,
      sortable: true,
      grow: 2,
      wrap: true,
      cell: (row) => <strong className="rp-strong">{row.product_name}</strong>,
    },
    {
      name: "Qty",
      selector: (row) => row.qty_sold,
      sortable: true,
      right: true,
    },
    {
      name: "Revenue",
      selector: (row) => row.net_revenue,
      sortable: true,
      right: true,
      cell: (row) => <span>₹{row.net_revenue}</span>,
    },
    {
      name: "Profit",
      selector: (row) => row.total_profit,
      sortable: true,
      right: true,
      cell: (row) => <strong className="rp-green">₹{row.total_profit}</strong>,
    },
  ];

  return (
    <div className="rp-panel">
      <div className="rp-panel-head">
        <span className="rp-panel-title">Products</span>
        <span className="rp-panel-meta">{data.rows?.length || 0} items</span>
      </div>
      <DataTable
        columns={columns}
        data={data.rows}
        pagination
        highlightOnHover
        responsive
        customStyles={tableStyles}
      />
    </div>
  );
};

const PaymentTable = ({ data }) => (
  <div className="rp-panel">
    <div className="rp-panel-head">
      <span className="rp-panel-title">Payment Methods</span>
    </div>
    <div className="rp-pay-list">
      {sortPaymentMethods(data?.rows || []).map((p, i) => (
        <div key={p.method || i} className="rp-pay-row">
          <span className="rp-pay-name">{formatPaymentMethod(p.method)}</span>
          <span className="rp-pay-val">
            <strong>₹{p.total_collected}</strong>
            <em>({p.share_pct}%)</em>
          </span>
        </div>
      ))}
    </div>
    <div className="rp-totals">
      <div className="rp-total-item">
        <span>Total</span>
        <strong className="rp-green">₹{data.grand_total}</strong>
      </div>
    </div>
  </div>
);

const BillsModal = ({ method, bills, onClose }) => {
  const [search, setSearch] = useState("");
  const filtered = bills.filter((b) =>
    String(b).toLowerCase().includes(search.toLowerCase()),
  );

  return (
    <div className="rp-modal-overlay" onClick={onClose}>
      <div className="rp-modal" onClick={(e) => e.stopPropagation()}>
        <div className="rp-modal-head">
          <h3>
            {formatPaymentMethod(method)} — {bills.length} bills
          </h3>
          <button onClick={onClose} className="rp-modal-close">
            &times;
          </button>
        </div>

        <div className="rp-modal-search">
          <input
            type="text"
            placeholder="Search bill number..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        <div className="rp-modal-body">
          {filtered.length === 0 ? (
            <p className="rp-modal-empty">No matching bills.</p>
          ) : (
            <div className="rp-bill-grid">
              {filtered.map((billNo, idx) => (
                <span key={idx} className="rp-bill-chip">
                  {billNo}
                </span>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

// SAFE PAYMENT SUMMARY TABLE COMPONENT
const PaymentSummaryTable = ({ summary }) => {
  const [viewBills, setViewBills] = useState(null);

  const summaryEntries = Object.entries(summary || {});

  const rows = summaryEntries
    .map(([method, item]) => ({ method, ...item }))
    .sort((a, b) => {
      const orderDifference = getPaymentMethodOrder(a.method) - getPaymentMethodOrder(b.method);
      if (orderDifference !== 0) return orderDifference;
      return String(a.method || "").localeCompare(String(b.method || ""));
    });

  const totalAmount = Object.values(summary || {}).reduce(
    (sum, item) => sum + (Number(item?.amount) || 0),
    0,
  );
  const totalCount = Object.values(summary || {}).reduce(
    (sum, item) => sum + (Number(item?.count) || 0),
    0,
  );

  const columns = [
    {
      name: "Payment Method",
      selector: (row) => row.method,
      sortable: true,
      cell: (row) => {
        const label = formatPaymentMethod(row.method).toUpperCase();
        const isDue = label === "DUE";
        return (
          <span className={`rp-pill ${isDue ? "is-red" : "is-blue"}`}>
            {label}
          </span>
        );
      },
    },
    {
      name: "Total Amount",
      selector: (row) => row.amount,
      sortable: true,
      right: true,
      cell: (row) => {
        const isDue = row.method === "N/A";
        return (
          <strong className={isDue ? "rp-red" : "rp-green"}>
            ₹{Number(row.amount || 0).toFixed(2)}
          </strong>
        );
      },
    },
    {
      name: "Bill Count",
      selector: (row) => row.count,
      sortable: true,
      center: true,
      cell: (row) => <strong className="rp-strong">{row.count ?? 0}</strong>,
    },
    {
      name: "Associated Bills",
      center: true,
      cell: (row) => {
        const hasBills = Array.isArray(row.bills) && row.bills.length > 0;
        return hasBills ? (
          <button onClick={() => setViewBills(row)} className="rp-link-btn">
            View {row.bills.length} bills
          </button>
        ) : (
          <span className="rp-muted">-</span>
        );
      },
    },
  ];

  return (
    <div className="rp-panel">
      <div className="rp-panel-head">
        <span className="rp-panel-title">Payment Summary</span>
      </div>
      <DataTable
        columns={columns}
        data={rows}
        highlightOnHover
        responsive
        noDataComponent={
          <p className="rp-modal-empty">No payment summary available.</p>
        }
        customStyles={tableStyles}
      />

      {summaryEntries.length > 0 && (
        <div className="rp-totals">
          <div className="rp-total-item">
            <span>Total Amount</span>
            <strong className="rp-green">₹{totalAmount.toFixed(2)}</strong>
          </div>
          <div className="rp-total-item">
            <span>Total Bills</span>
            <strong>{totalCount}</strong>
          </div>
        </div>
      )}

      {viewBills && (
        <BillsModal
          method={viewBills.method}
          bills={viewBills.bills}
          onClose={() => setViewBills(null)}
        />
      )}
    </div>
  );
};

const OverrideTable = ({ data }) => {
  const columns = [
    {
      name: "Bill No",
      selector: (row) => row.bill_no,
      sortable: true,
      wrap: true,
      cell: (row) => <strong className="rp-strong">{row.bill_no}</strong>,
    },
    {
      name: "Product",
      selector: (row) => row.product_name,
      sortable: true,
      grow: 2,
      wrap: true,
    },
    {
      name: "Original",
      selector: (row) => row.original_price,
      sortable: true,
      right: true,
      cell: (row) => <span>₹{row.original_price}</span>,
    },
    {
      name: "Override",
      selector: (row) => row.override_price,
      sortable: true,
      right: true,
      cell: (row) => <span>₹{row.override_price}</span>,
    },
    {
      name: "Leakage",
      selector: (row) => row.value_leakage,
      sortable: true,
      right: true,
      cell: (row) => <strong className="rp-red">₹{row.value_leakage}</strong>,
    },
  ];

  return (
    <div className="rp-panel">
      <div className="rp-panel-head">
        <span className="rp-panel-title">Price Overrides</span>
        <span className="rp-panel-meta">{data.rows?.length || 0} entries</span>
      </div>
      <DataTable
        columns={columns}
        data={data.rows}
        pagination
        highlightOnHover
        responsive
        customStyles={tableStyles}
      />
    </div>
  );
};

const StatusBadge = ({ status }) => {
  const tone =
    { paid: "is-green", partial: "is-amber", unpaid: "is-red" }[status] ||
    "is-gray";
  return <span className={`rp-pill ${tone}`}>{status}</span>;
};

const reportStyles = `
  .rp-shell {
    min-height: calc(100vh - 150px);
    box-sizing: border-box;
    background: #e8edf3;
    padding: 18px 20px 82px;
    color: #0f172a;
    margin-bottom:50px
  }
  .rp-header { margin-bottom: 14px; }
  .rp-title { margin: 0 0 2px; font-size: 26px; font-weight: 700; color: #0f172a; }
  .rp-subtitle { margin: 0; font-size: 14px; color: #64748b; }

  .rp-card, .rp-panel {
    background: #fff;
    border-radius: 16px;
    box-shadow: 0 2px 12px rgba(15, 23, 42, 0.06);
  }

  /* Filters */
  .rp-filters {
    display: flex;
    align-items: flex-end;
    justify-content: space-between;
    gap: 16px;
    padding: 16px 18px;
    margin-bottom: 14px;
    flex-wrap: wrap;
  }
  .rp-filter-fields {
    display: flex;
    gap: 14px;
    flex-wrap: wrap;
    flex: 1;
  }
  .rp-field { display: flex; flex-direction: column; min-width: 170px; }
  .rp-field label {
    margin-bottom: 6px;
    font-size: 11px;
    font-weight: 700;
    letter-spacing: 0.05em;
    text-transform: uppercase;
    color: #64748b;
  }
  .rp-field select, .rp-field input {
    height: 42px;
    border: 2px solid #e2e8f0;
    border-radius: 10px;
    padding: 0 12px;
    font-size: 14px;
    font-weight: 500;
    background: #f8fafc;
    transition: border-color 0.2s, box-shadow 0.2s;
  }
  .rp-field select:focus, .rp-field input:focus {
    outline: none;
    border-color: var(--Main, #2275fc);
    background: #fff;
    box-shadow: 0 0 0 3px rgba(34, 117, 252, 0.12);
  }
  .rp-actions { display: flex; gap: 8px; }
  .rp-icon-btn {
    width: 42px; height: 42px;
    display: inline-flex; align-items: center; justify-content: center;
    border: none; border-radius: 10px; color: #fff; cursor: pointer;
    transition: filter 0.15s, transform 0.15s;
  }
  .rp-icon-btn:hover { filter: brightness(1.08); transform: translateY(-1px); }
  .rp-icon-btn.is-blue { background: var(--Main, #2275fc); }
  .rp-icon-btn.is-green { background: #16a34a; }
  .rp-icon-btn.is-red { background: #dc2626; }

  /* KPI cards */
  .rp-kpis {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(170px, 1fr));
    gap: 14px;
    margin-bottom: 14px;
  }
  .rp-kpi {
    background: #fff;
    border-radius: 14px;
    padding: 16px 18px;
    box-shadow: 0 2px 12px rgba(15, 23, 42, 0.06);
    border-left: 4px solid var(--kc, #2275fc);
    transition: transform 0.15s;
  }
  .rp-kpi:hover { transform: translateY(-2px); }
  .rp-kpi-title {
    margin: 0 0 6px;
    font-size: 11px; font-weight: 700;
    letter-spacing: 0.05em; text-transform: uppercase;
    color: #64748b;
  }
  .rp-kpi-value { margin: 0; font-size: 24px; font-weight: 800; color: var(--kc, #2275fc); }
  .rp-kpi-extra { margin: 4px 0 0; font-size: 12px; font-weight: 600; color: #64748b; }
  .tone-blue { --kc: #2275fc; }
  .tone-amber { --kc: #d97706; }
  .tone-green { --kc: #059669; }
  .tone-teal { --kc: #0d9488; }
  .tone-red { --kc: #dc2626; }
  .tone-purple { --kc: #7c3aed; }

  /* Tabs */
  .rp-tabs {
    display: inline-flex;
    gap: 4px;
    padding: 4px;
    background: #fff;
    border-radius: 12px;
    box-shadow: 0 2px 12px rgba(15, 23, 42, 0.06);
    margin-bottom: 14px;
    flex-wrap: wrap;
  }
  .rp-tab {
    border: none; background: transparent;
    padding: 9px 18px; border-radius: 9px;
    font-size: 13px; font-weight: 600; color: #64748b;
    cursor: pointer; transition: all 0.15s;
  }
  .rp-tab:hover { background: #f1f5f9; color: #0f172a; }
  .rp-tab.is-active { background: var(--Main, #2275fc); color: #fff; }

  /* Invoice table: keep all 12 columns readable without crushing them. */
  .rp-invoice-table-wrap {
    width: 100%;
    overflow-x: auto;
    overflow-y: hidden;
    -webkit-overflow-scrolling: touch;
  }
  .rp-invoice-table-wrap .rdt_Table {
    min-width: 1450px;
  }
  .rp-invoice-table-wrap .rdt_TableHeadRow {
    min-height: 48px;
  }
  .rp-invoice-table-wrap .rdt_TableCol {
    font-size: 12px;
  }
  .rp-invoice-table-wrap .rdt_TableCell {
    font-size: 15px;
  }

  /* All report tabs share the same readable table typography as Invoices. */
  .rp-panel .rdt_TableHeadRow { min-height: 48px; }
  .rp-panel .rdt_TableCol { font-size: 12px; }
  .rp-panel .rdt_TableCell { font-size: 15px; }
  .rp-panel .rdt_TableRow { min-height: 56px; }

  /* Panel */
  .rp-panel { overflow: hidden; }
  .rp-panel-head {
    display: flex; align-items: center; justify-content: space-between;
    padding: 16px 20px; border-bottom: 1px solid #eef2f6;
  }
  .rp-panel-title { font-size: 18px; font-weight: 700; color: #0f172a; }
  .rp-panel-meta { font-size: 13px; font-weight: 600; color: #64748b; }

  .rp-strong { color: #0f172a; font-weight: 700; }
  .rp-green { color: #059669; font-weight: 700; }
  .rp-red { color: #dc2626; font-weight: 700; }
  .rp-muted { color: #94a3b8; }

  .rp-pill {
    display: inline-block; padding: 4px 12px; border-radius: 999px;
    font-size: 12px; font-weight: 700; text-transform: capitalize;
  }
  .rp-pill.is-green { background: #dcfce7; color: #15803d; }
  .rp-pill.is-amber { background: #fef3c7; color: #b45309; }
  .rp-pill.is-red { background: #fee2e2; color: #b91c1c; }
  .rp-pill.is-blue { background: #dbeafe; color: #1d4ed8; }
  .rp-pill.is-gray { background: #e2e8f0; color: #475569; }

  .rp-link-btn {
    border: none; background: #eff6ff; color: #1d4ed8;
    padding: 6px 12px; border-radius: 8px;
    font-size: 13px; font-weight: 600; cursor: pointer;
  }
  .rp-link-btn:hover { background: #dbeafe; }

  /* Totals bar */
  .rp-totals {
    display: flex; flex-wrap: wrap; gap: 28px;
    padding: 14px 20px;
    background: #f8fafc;
    border-top: 1px solid #eef2f6;
  }
  .rp-total-item { display: flex; flex-direction: column; gap: 2px; }
  .rp-total-item span {
    font-size: 11px; font-weight: 700; letter-spacing: 0.05em;
    text-transform: uppercase; color: #64748b;
  }
  .rp-total-item strong { font-size: 18px; color: #0f172a; }
  .rp-total-item strong.rp-green { color: #059669; }
  .rp-total-item strong.rp-red { color: #dc2626; }

  /* Payments list */
  .rp-pay-list { padding: 8px 20px; }
  .rp-pay-row {
    display: flex; align-items: center; justify-content: space-between;
    padding: 14px 0; border-bottom: 1px solid #eef2f6;
  }
  .rp-pay-row:last-child { border-bottom: none; }
  .rp-pay-name { font-size: 16px; font-weight: 600; color: #0f172a; }
  .rp-pay-val strong { font-size: 18px; color: #d97706; }
  .rp-pay-val em { margin-left: 10px; font-style: normal; color: #64748b; font-size: 14px; }

  /* Modal */
  .rp-modal-overlay {
    position: fixed; inset: 0; background: rgba(15, 23, 42, 0.5);
    display: flex; align-items: center; justify-content: center;
    padding: 16px; z-index: 9999;
  }
  .rp-modal {
    background: #fff; border-radius: 16px; width: 100%; max-width: 640px;
    max-height: 80vh; display: flex; flex-direction: column;
    box-shadow: 0 25px 60px rgba(15, 23, 42, 0.3);
  }
  .rp-modal-head {
    display: flex; align-items: center; justify-content: space-between;
    padding: 16px 20px; border-bottom: 1px solid #eef2f6;
  }
  .rp-modal-head h3 { margin: 0; font-size: 18px; font-weight: 700; color: #0f172a; }
  .rp-modal-close {
    border: none; background: transparent; font-size: 28px;
    line-height: 1; color: #94a3b8; cursor: pointer;
  }
  .rp-modal-close:hover { color: #0f172a; }
  .rp-modal-search { padding: 12px 20px; border-bottom: 1px solid #f1f5f9; }
  .rp-modal-search input {
    width: 100%; height: 42px; border: 2px solid #e2e8f0; border-radius: 10px;
    padding: 0 14px; font-size: 14px; background: #f8fafc;
  }
  .rp-modal-search input:focus {
    outline: none; border-color: var(--Main, #2275fc); background: #fff;
  }
  .rp-modal-body { padding: 16px 20px; overflow-y: auto; flex: 1; }
  .rp-modal-empty { text-align: center; color: #94a3b8; padding: 20px; margin: 0; }
  .rp-bill-grid {
    display: grid; grid-template-columns: repeat(auto-fill, minmax(130px, 1fr)); gap: 10px;
  }
  .rp-bill-chip {
    text-align: center; padding: 8px 10px; border-radius: 8px;
    background: #f1f5f9; color: #334155;
    font-family: monospace; font-size: 13px; font-weight: 600;
  }

  /* Loading / empty */
  .rp-empty {
    display: flex; flex-direction: column; align-items: center; justify-content: center;
    background: #fff; border-radius: 16px; padding: 80px 24px;
    box-shadow: 0 2px 12px rgba(15, 23, 42, 0.06);
    color: #64748b;
  }
  .rp-empty h4 { margin: 14px 0 0; font-size: 20px; color: #0f172a; }
  .rp-spinner {
    width: 44px; height: 44px; border-radius: 50%;
    border: 4px solid #dbeafe; border-top-color: var(--Main, #2275fc);
    animation: rpSpin 0.8s linear infinite;
  }
  @keyframes rpSpin { to { transform: rotate(360deg); } }

  @media (max-width: 768px) {
    .rp-shell { margin: -15px; padding: 12px; }
    .rp-field { min-width: 100%; }
    .rp-filter-fields { width: 100%; }
    .rp-tabs { display: flex; overflow-x: auto; }
    .rp-totals { gap: 18px; }
  }

  /* Refined dashboard layer */
  .rp-shell {
    min-height: auto;
    padding: 16px 18px 28px;
    background: #f5f7fb;
  }

  /* Footer is owned by Layout. Keep it pinned exactly where the app places it. */
  .rp-header { margin-bottom: 12px; }
  .rp-title { font-size: 27px; line-height: 1.2; letter-spacing: -0.035em; }
  .rp-subtitle { font-size: 15px; color: #718096; }
  .rp-card, .rp-panel, .rp-kpi {
    border: 1px solid #e9eef5;
    border-radius: 12px;
    box-shadow: 0 2px 8px rgba(15, 23, 42, 0.035);
  }
  .rp-filters {
    gap: 12px;
    padding: 12px 14px;
    margin-bottom: 12px;
    align-items: flex-end;
  }
  .rp-filter-fields { gap: 10px; }
  .rp-field { min-width: 155px; }
  .rp-field label { margin-bottom: 6px; font-size: 12px; }
  .rp-field select, .rp-field input {
    height: 38px;
    border: 1px solid #dfe6ef;
    border-radius: 8px;
    background: #fbfcfe;
    font-size: 14px;
  }
  .rp-actions { gap: 7px; }
  .rp-icon-btn { width: 38px; height: 38px; border-radius: 9px; }
  .rp-kpis {
    grid-template-columns: repeat(auto-fit, minmax(145px, 1fr));
    gap: 10px;
    margin-bottom: 12px;
  }
  .rp-kpi {
    min-height: 100px;
    padding: 12px 14px;
    border-left-width: 3px;
    border-radius: 11px;
  }
  .rp-kpi:hover { transform: translateY(-1px); }
  .rp-kpi-title { margin-bottom: 8px; font-size: 12px; letter-spacing: .045em; }
  .rp-kpi-value { font-size: clamp(21px, 1.7vw, 25px); line-height: 1.2; letter-spacing: -.025em; }
  .rp-kpi-extra { font-size: 13px; }
  .rp-kpi-extra { margin-top: 5px; font-size: 11px; }
  .rp-tabs {
    gap: 3px;
    padding: 4px;
    margin-bottom: 12px;
    border: 1px solid #e9eef5;
    border-radius: 10px;
    box-shadow: 0 2px 8px rgba(15, 23, 42, .035);
  }
  .rp-tab { padding: 8px 15px; border-radius: 7px; font-size: 12px; }
  .rp-panel { border-radius: 12px; }
  .rp-panel-head { padding: 13px 16px; }
  .rp-panel-title { font-size: 15px; }
  .rp-panel-meta { font-size: 12px; }
  .rp-pay-list { padding: 4px 16px; }
  .rp-pay-row { min-height: 42px; padding: 9px 0; }
  .rp-pay-name { font-size: 15px; font-weight: 650; text-transform: capitalize; }
  .rp-pay-val strong { font-size: 15px; }
  .rp-pay-val em { margin-left: 8px; font-size: 13px; }
  .rp-totals { gap: 22px; padding: 12px 16px; }
  .rp-total-item span { font-size: 12px; }
  .rp-total-item strong { font-size: 19px; }
  .rp-pill { padding: 4px 9px; font-size: 12px; }

  @media (max-width: 1100px) {
    .rp-kpis { grid-template-columns: repeat(auto-fit, minmax(140px, 1fr)); }
    .rp-field { min-width: 140px; }
  }
  @media (max-width: 768px) {
    .rp-shell { margin: -15px; padding: 12px 12px 82px; min-height: calc(100vh - 130px); }
    .rp-invoice-table-wrap .rdt_Table { min-width: 1450px; }
    .rp-kpis { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; }
    .rp-kpi { min-height: 88px; padding: 10px 11px; }
    .rp-kpi-value { font-size: 18px; }
    .rp-filters { align-items: stretch; }
    .rp-filter-fields { display: grid; grid-template-columns: 1fr 1fr; }
    .rp-field { min-width: 0; }
    .rp-actions { justify-content: flex-end; }
    .rp-tab { flex: 0 0 auto; padding: 8px 12px; }
  }
  @media (max-width: 420px) {
    .rp-filter-fields { grid-template-columns: 1fr; }
    .rp-title { font-size: 21px; }
    .rp-pay-val em { margin-left: 4px; }
  }


  /* Readable tabs and a properly aligned invoice totals strip. */
  .rp-tab { font-size: 14px; padding: 10px 18px; }
  .rp-panel-head { padding: 17px 20px; }
  .rp-panel-title { font-size: 19px; }
  .rp-panel-meta { font-size: 14px; }
  .rp-invoice-table-wrap { display: block; width: 100%; max-width: 100%; overflow-x: auto; overflow-y: visible; }
  .rp-invoice-table-wrap .rdt_Table { min-width: 1450px; }
  .rp-invoice-table-wrap .rdt_Pagination { min-height: 54px; }
  .rp-invoice-totals {
    display: grid;
    grid-template-columns: repeat(6, minmax(105px, 1fr));
    align-items: center;
    gap: 14px;
    width: 100%;
    padding: 16px 20px;
    background: #f8fafc;
    border-top: 1px solid #e8edf4;
  }
  .rp-invoice-totals .rp-total-item { min-width: 0; gap: 4px; }
  .rp-invoice-totals .rp-total-item span { font-size: 12px; }
  .rp-invoice-totals .rp-total-item strong { font-size: 19px; white-space: nowrap; }
  .rp-kpi-extra { font-size: 13px; }
  @media (max-width: 900px) {
    .rp-invoice-totals { grid-template-columns: repeat(3, minmax(100px, 1fr)); }
  }
  @media (max-width: 520px) {
    .rp-invoice-totals { grid-template-columns: repeat(2, minmax(100px, 1fr)); gap: 14px; }
  }
`;