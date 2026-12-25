import React, { useEffect, useState } from "react";
import axios from "axios";
import { CSVLink } from "react-csv";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import Layout from "../layout";
import { useAppData } from "../../context/AppDataContext";
import { RefreshCw, RotateCcw, FileSpreadsheet, FileDown } from "lucide-react";
import {
  ReportShell,
  ReportHeader,
  FilterBar,
  Field,
  IconButton,
  Kpis,
  Kpi,
  Panel,
  Tabs,
  Pill,
  Totals,
  Loading,
  Empty,
  inr,
  num,
  pct,
  dateText,
  rptTableStyles,
} from "./ReportUI";
import DataTable from "react-data-table-component";


export default function PurchaseReport() {
  const appData = useAppData();
  const BASE_URL = process.env.REACT_APP_API_BASE_URL;
  const user_data = JSON.parse(localStorage.getItem("user_detail"));

  const defaultFilters = {
    date_range: "this_month",
    date_from: "",
    date_to: "",
    branch_id: "",
    supplier_id: "",
    isLost: 0,
  };

  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [activeTab, setActiveTab] = useState("bills");
  const [filters, setFilters] = useState(defaultFilters);
  const branches = appData?.branches || [];
  const [suppliers, setSuppliers] = useState([]);

  const getCsvData = () => {
    if (!report) return [];
    const data =
      activeTab === "bills"
        ? report.bills.rows
        : activeTab === "products"
          ? report.products.rows
          : report.supplier_breakdown.rows;
    return data;
  };

  const exportPDF = () => {
    const doc = new jsPDF();
    doc.text(`Purchase Report - ${activeTab.toUpperCase()}`, 14, 15);

    const tableData =
      activeTab === "bills"
        ? report.bills.rows.map((b) => [
          b.bill_date,
          b.bill_no,
          b.supplier_name,
          b.taxable_value,
          b.total_amount,
        ])
        : activeTab === "products"
          ? report.products.rows.map((p) => [
            p.product_name,
            p.total_qty,
            p.taxable_value,
            p.avg_purchase_rate,
          ])
          : report.supplier_breakdown.rows.map((s) => [
            s.supplier_name,
            s.bill_count,
            s.total_amount,
            s.share_pct,
          ]);

    const headers =
      activeTab === "bills"
        ? [["Date", "Bill No", "Supplier", "Taxable", "Total"]]
        : activeTab === "products"
          ? [["Name", "Qty", "Taxable", "Avg Rate"]]
          : [["Supplier", "Bills", "Amount", "Share %"]];

    autoTable(doc, {
      head: headers,
      body: tableData,
      startY: 25,
    });
    doc.save(`purchase_report_${activeTab}.pdf`);
  };

  const fetchBranches = () => {
    appData?.loadBranches();
  };

  const fetchSuppliers = async () => {
    const token = user_data?.token;
    try {
      const response = await axios.get(`${BASE_URL}/api/suppliers`, {
        headers: {
          Accept: "application/json",
          Authorization: `Bearer ${token}`,
        },
      });
      setSuppliers(response.data.suppliers || response.data.data || []);
    } catch (err) {
      console.error("Supplier fetch error:", err);
    }
  };

  const resetFilters = () => {
    setFilters(defaultFilters);
  };

  const fetchReport = async (overrideFilters = null) => {
    const currentFilters = overrideFilters || filters;

    if (
      currentFilters.date_range === "custom" &&
      (!currentFilters.date_from || !currentFilters.date_to)
    ) {
      return;
    }

    try {
      setError(null);
      if (!report) {
        setLoading(true);
      }
      const token = user_data?.token;
      const params = {
        date_range: currentFilters.date_range,
        branch_id: currentFilters.branch_id || null,
        supplier_id: currentFilters.supplier_id || null,
        isLost: currentFilters.isLost ? 1 : 0,
      };

      if (currentFilters.date_range === "custom") {
        params.date_from = currentFilters.date_from;
        params.date_to = currentFilters.date_to;
      }

      if (user_data?.user?.store_id) {
        params.store_id = user_data.user.store_id;
      }

      const res = await axios.get(`${BASE_URL}/api/reports/purchase-report`, {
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
      setError(
        err.response?.data?.message || "Unable to load purchase report.",
      );
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchBranches();
    fetchSuppliers();
  }, []);

  useEffect(() => {
    fetchReport();
  }, [filters]);

  const filterBar = (
    <FilterBar
      actions={
        <>
          <IconButton tone="blue" title="Refresh" onClick={() => fetchReport()}>
            <RefreshCw size={17} />
          </IconButton>
          <IconButton tone="gray" title="Reset filters" onClick={resetFilters}>
            <RotateCcw size={17} />
          </IconButton>
          {report && (
            <CSVLink
              data={getCsvData()}
              filename={`purchase_report_${activeTab}.csv`}
              title="Export as CSV"
              className="rp-icon-btn is-green"
            >
              <FileSpreadsheet size={17} />
            </CSVLink>
          )}
          {report && (
            <IconButton tone="red" title="Export as PDF" onClick={exportPDF}>
              <FileDown size={17} />
            </IconButton>
          )}
        </>
      }
    >
      <Field label="Date Range">
        <select
          value={filters.date_range}
          onChange={(e) => setFilters({ ...filters, date_range: e.target.value })}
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
              onChange={(e) => setFilters({ ...filters, date_from: e.target.value })}
            />
          </Field>
          <Field label="To">
            <input
              type="date"
              value={filters.date_to}
              onChange={(e) => setFilters({ ...filters, date_to: e.target.value })}
            />
          </Field>
        </>
      )}
      <Field label="Branch">
        <select
          value={filters.branch_id}
          onChange={(e) => setFilters({ ...filters, branch_id: e.target.value })}
        >
          <option value="">All Branches</option>
          {branches.map((b) => (
            <option key={b.id} value={b.id}>{b.name}</option>
          ))}
        </select>
      </Field>
      <Field label="Supplier">
        <select
          value={filters.supplier_id}
          onChange={(e) => setFilters({ ...filters, supplier_id: e.target.value })}
        >
          <option value="">All Suppliers</option>
          {suppliers.map((s) => (
            <option key={s.id} value={s.id}>{s.name}</option>
          ))}
        </select>
      </Field>
    </FilterBar>
  );

  const header = (
    <ReportHeader
      title="Purchase Report"
      subtitle="Purchase bills, products bought and supplier share"
      crumb="Purchase Report"
    />
  );

  if (loading)
    return (
      <Layout>
        <ReportShell>
          {header}
          <Loading text="Loading purchase report..." />
        </ReportShell>
      </Layout>
    );

  if (error || !report)
    return (
      <Layout>
        <ReportShell>
          {header}
          {filterBar}
          <Empty card title={error || "No data available."} text="Change the filters or try again." />
        </ReportShell>
      </Layout>
    );

  const k = report.kpis;
  const tabs = [
    { key: "bills", label: `Bills (${report.bills?.rows?.length || 0})` },
    { key: "products", label: `Products (${report.products?.rows?.length || 0})` },
    { key: "suppliers", label: `Suppliers (${report.supplier_breakdown?.rows?.length || 0})` },
  ];

  return (
    <Layout>
      <ReportShell>
        {header}
        {filterBar}

        <Kpis cols={5}>
          <Kpi title="Total purchase" value={inr(k.total_purchase_value)} tone="blue" />
          <Kpi title="Taxable value" value={inr(k.total_taxable_value)} tone="amber" />
          <Kpi
            title="Total tax"
            value={inr(k.total_tax)}
            extra={`CGST ${inr(k.tax_breakdown?.cgst)} · SGST ${inr(k.tax_breakdown?.sgst)} · IGST ${inr(k.tax_breakdown?.igst)}`}
            tone="purple"
          />
          <Kpi title="Total qty" value={num(k.total_qty, 2).replace(/\.00$/, "")} tone="teal" />
          <Kpi title="Free qty" value={num(k.total_free_qty, 2).replace(/\.00$/, "")} tone="green" />
        </Kpis>

        <Tabs tabs={tabs} active={activeTab} onChange={setActiveTab} />

        {activeTab === "bills" && <BillsTable data={report.bills} />}
        {activeTab === "products" && <ProductsTable data={report.products} />}
        {activeTab === "suppliers" && <SupplierTable data={report.supplier_breakdown} />}
      </ReportShell>
    </Layout>
  );
}

const money = (key, cls = "") => ({
  selector: (row) => parseFloat(row[key]) || 0,
  sortable: true,
  right: true,
  cell: (row) => <span className={`rp-num ${cls}`}>{inr(row[key])}</span>,
});

const qty = (key) => ({
  selector: (row) => parseFloat(row[key]) || 0,
  sortable: true,
  right: true,
  cell: (row) => <span className="rp-num">{num(row[key], 2).replace(/\.00$/, "")}</span>,
});

const BillsTable = ({ data }) => {
  const columns = [
    {
      name: "Bill",
      selector: (row) => row.bill_no,
      sortable: true,
      minWidth: "190px",
      cell: (row) => (
        <div style={{ padding: "4px 0" }}>
          <span className="rp-strong" style={{ whiteSpace: "nowrap" }}>{row.bill_no}</span>
          <span className="rp-sub">{dateText(row.bill_date)}</span>
        </div>
      ),
    },
    {
      name: "Supplier",
      selector: (row) => row.supplier_name,
      sortable: true,
      grow: 2,
      cell: (row) => <span>{row.supplier_name || "—"}</span>,
    },
    { name: "Taxable", ...money("taxable_value") },
    { name: "Tax", ...money("total_tax") },
    { name: "Total", ...money("total_amount", "rp-strong") },
    {
      name: "Status",
      center: true,
      width: "130px",
      cell: (row) => <Pill tone={row.received ? "green" : "amber"}>{row.received ? "Received" : "Pending"}</Pill>,
    },
  ];

  return (
    <Panel title="Purchase bills" meta={`${data.rows?.length || 0} bills`}>
      <DataTable
        columns={columns}
        data={data.rows || []}
        pagination
        highlightOnHover
        customStyles={rptTableStyles}
        noDataComponent={<Empty title="No purchase bills in this period" />}
      />
      <Totals
        items={[
          ["Taxable", inr(data.totals?.taxable_value)],
          ["Tax", inr(data.totals?.total_tax)],
          ["Total", inr(data.totals?.total_amount), "rp-strong"],
        ]}
      />
    </Panel>
  );
};

const ProductsTable = ({ data }) => {
  const columns = [
    {
      name: "Product",
      selector: (row) => row.product_name,
      sortable: true,
      grow: 2.5,
      cell: (row) => <span className="rp-strong">{row.product_name}</span>,
    },
    { name: "Qty", ...qty("total_qty") },
    { name: "Free", ...qty("total_free_qty") },
    { name: "Taxable", ...money("taxable_value") },
    { name: "Avg Rate", ...money("avg_purchase_rate") },
  ];

  return (
    <Panel title="Products bought" meta={`${data.rows?.length || 0} products`}>
      <DataTable
        columns={columns}
        data={data.rows || []}
        pagination
        highlightOnHover
        customStyles={rptTableStyles}
        noDataComponent={<Empty title="No products bought in this period" />}
      />
    </Panel>
  );
};

const SupplierTable = ({ data }) => {
  const columns = [
    {
      name: "Supplier",
      selector: (row) => row.supplier_name,
      sortable: true,
      grow: 2,
      cell: (row) => <span className="rp-strong">{row.supplier_name}</span>,
    },
    {
      name: "Bills",
      selector: (row) => Number(row.bill_count) || 0,
      sortable: true,
      right: true,
      cell: (row) => <span className="rp-num">{num(row.bill_count)}</span>,
    },
    { name: "Amount", ...money("total_amount", "rp-strong") },
    { name: "Tax", ...money("total_tax") },
    {
      name: "Share",
      selector: (row) => parseFloat(row.share_pct) || 0,
      sortable: true,
      width: "180px",
      cell: (row) => (
        <div style={{ width: "100%" }}>
          <span className="rp-num">{pct(row.share_pct)}</span>
          <div className="rp-bar" style={{ marginTop: 4 }}>
            <i style={{ width: `${Math.min(100, parseFloat(row.share_pct) || 0)}%` }} />
          </div>
        </div>
      ),
    },
  ];

  return (
    <Panel title="Supplier breakdown" meta={`${data.rows?.length || 0} suppliers`}>
      <DataTable
        columns={columns}
        data={data.rows || []}
        pagination
        highlightOnHover
        customStyles={rptTableStyles}
        noDataComponent={<Empty title="No suppliers in this period" />}
      />
      <Totals items={[["Grand total", inr(data.grand_total), "rp-strong"]]} />
    </Panel>
  );
};
