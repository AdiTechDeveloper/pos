import React, { useEffect, useState } from "react";
import axios from "axios";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import * as XLSX from "xlsx";
import Layout from "../layout";
import {
  ReportShell,
  ReportHeader,
  FilterBar,
  Field,
  ReportActions,
  Kpis,
  Kpi,
  Tabs,
  Loading,
  Empty,
  inr,
  dateText,
  rptTableStyles,
} from "./ReportUI";
import { useAppData } from "../../context/AppDataContext";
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

const tableStyles = rptTableStyles;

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
        <ReportShell>
          <Loading text="Loading sales report..." />
        </ReportShell>
      </Layout>
    );

  if (!report)
    return (
      <Layout>
        <style>{reportStyles}</style>
        <ReportShell>
          <Empty card title="No data available." />
        </ReportShell>
      </Layout>
    );

  const k = report.kpis;
  const summaryData = getSummaryData();

  return (
    <Layout>
      <style>{reportStyles}</style>
      <ReportShell>
        <ReportHeader
          title="Sales Report"
          subtitle="Revenue, profit, collections and payment breakup"
          crumb="Sales Report"
        />

        <FilterBar
          actions={
            <ReportActions
              onRefresh={resetFilters}
              refreshTitle="Reset filters"
              onExcel={exportToExcel}
              onPdf={exportToPDF}
            />
          }
        >
            <Field label="Date Range">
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
            </Field>

            {filters.date_range === "custom" && (
              <>
                <Field label="From">
                  <input
                    type="date"
                    value={filters.date_from}
                    onChange={(e) =>
                      setFilters({ ...filters, date_from: e.target.value })
                    }
                  />
                </Field>
                <Field label="To">
                  <input
                    type="date"
                    value={filters.date_to}
                    onChange={(e) =>
                      setFilters({ ...filters, date_to: e.target.value })
                    }
                  />
                </Field>
              </>
            )}

            <Field label="Bill Status">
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
            </Field>

            <Field label="Branch">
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
            </Field>
        </FilterBar>

        {/* KPIs */}
        <Kpis cols={6}>
          <Kpi title="Gross Sales" value={inr(k.gross_sales)} tone="blue" />
          <Kpi title="COGS" value={inr(k.total_cogs)} tone="amber" />
          <Kpi
            title="Profit"
            value={inr(k.total_profit)}
            extra={`Margin ${k.profit_margin_pct}%`}
            tone="green"
          />
          <Kpi title="Collected" value={inr(k.total_collected)} tone="teal" />
          <Kpi title="Outstanding" value={inr(k.total_due)} tone="red" />
          <Kpi
            title="GST"
            value={inr(
              (Number(k.tax_breakdown.cgst) || 0) +
                (Number(k.tax_breakdown.sgst) || 0) +
                (Number(k.tax_breakdown.igst) || 0),
            )}
            extra={`CGST ${inr(k.tax_breakdown.cgst)} · SGST ${inr(k.tax_breakdown.sgst)} · IGST ${inr(k.tax_breakdown.igst)}`}
            tone="purple"
          />
        </Kpis>

        <Tabs tabs={TABS} active={activeTab} onChange={setActiveTab} />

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
      </ReportShell>
    </Layout>
  );
}

const InvoiceTable = ({ data }) => {
  const columns = [
    {
      name: "Date",
      width: "120px",
      selector: (row) => row.created_at,
      sortable: true,
      cell: (row) => <span className="rp-num">{dateText(row.created_at)}</span>,
    },
    {
      name: "Bill No",
      width: "180px",
      selector: (row) => row.bill_no,
      sortable: true,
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
      width: "124px",
      selector: (row) => row.subtotal,
      sortable: true,
      right: true,
      cell: (row) => <span>{inr(row.subtotal)}</span>,
    },
    {
      name: "GST",
      width: "124px",
      selector: (row) => row.total_gst,
      sortable: true,
      right: true,
      cell: (row) => <span>{inr(row.total_gst)}</span>,
    },
    {
      name: "Total",
      width: "124px",
      selector: (row) => row.total_amount,
      sortable: true,
      right: true,
      cell: (row) => <strong className="rp-strong">{inr(row.total_amount)}</strong>,
    },
    {
      name: "Paid",
      width: "124px",
      selector: (row) => row.paid_amount,
      sortable: true,
      right: true,
      cell: (row) => <span>{inr(row.paid_amount)}</span>,
    },
    {
      name: "Due",
      width: "124px",
      selector: (row) => row.due_amount,
      sortable: true,
      right: true,
      cell: (row) => (
        <strong className={row.due_amount > 0 ? "rp-red" : "rp-green"}>
          {inr(row.due_amount)}
        </strong>
      ),
    },
    {
      name: "Profit",
      width: "124px",
      selector: (row) => row.total_profit,
      sortable: true,
      right: true,
      cell: (row) => <strong className="rp-green">{inr(row.total_profit)}</strong>,
    },
    {
      name: "Status",
      width: "124px",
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
              {inr(val)}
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
      cell: (row) => <span>{inr(row.net_revenue)}</span>,
    },
    {
      name: "Profit",
      selector: (row) => row.total_profit,
      sortable: true,
      right: true,
      cell: (row) => <strong className="rp-green">{inr(row.total_profit)}</strong>,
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
            <strong>{inr(p.total_collected)}</strong>
            <em>({p.share_pct}%)</em>
          </span>
        </div>
      ))}
    </div>
    <div className="rp-totals">
      <div className="rp-total-item">
        <span>Total</span>
        <strong className="rp-green">{inr(data.grand_total)}</strong>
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
            {inr(row.amount)}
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
            <strong className="rp-green">{inr(totalAmount)}</strong>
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
      cell: (row) => <span>{inr(row.original_price)}</span>,
    },
    {
      name: "Override",
      selector: (row) => row.override_price,
      sortable: true,
      right: true,
      cell: (row) => <span>{inr(row.override_price)}</span>,
    },
    {
      name: "Leakage",
      selector: (row) => row.value_leakage,
      sortable: true,
      right: true,
      cell: (row) => <strong className="rp-red">{inr(row.value_leakage)}</strong>,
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

// Page-specific bits; the shared look comes from ./reports.css
const reportStyles = `
  .rp-invoice-table-wrap { width: 100%; overflow-x: auto; -webkit-overflow-scrolling: touch; }
  .rp-invoice-table-wrap .rdt_Table { min-width: 1450px; }

  .rp-pay-list { padding: 4px 18px; }
  .rp-pay-row {
    display: flex; align-items: center; justify-content: space-between;
    min-height: 46px; padding: 10px 0; border-bottom: 1px solid #eef2f6;
  }
  .rp-pay-row:last-child { border-bottom: none; }
  .rp-pay-name { font-size: 15px; font-weight: 650; color: #0f172a; text-transform: capitalize; }
  .rp-pay-val strong { font-size: 16px; color: #0f172a; font-variant-numeric: tabular-nums; }
  .rp-pay-val em { margin-left: 8px; font-style: normal; color: #64748b; font-size: 13px; }

  .rp-modal-search { padding: 12px 18px; border-bottom: 1px solid #f1f5f9; }
  .rp-modal-search input {
    width: 100%; height: 40px; border: 1px solid #dbe3ed; border-radius: 8px;
    padding: 0 12px; font-size: 14px; background: #fbfcfe;
  }
  .rp-modal-search input:focus { outline: none; border-color: var(--Main, #2275fc); background: #fff; }
  .rp-modal-empty { text-align: center; color: #94a3b8; padding: 20px; margin: 0; }
  .rp-bill-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(140px, 1fr)); gap: 8px; }
  .rp-bill-chip {
    text-align: center; padding: 8px 10px; border-radius: 8px;
    background: #f1f5f9; color: #334155;
    font-family: monospace; font-size: 13px; font-weight: 600;
  }
`;
