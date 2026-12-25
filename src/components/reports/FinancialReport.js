import React, { useEffect, useState } from "react";
import axios from "axios";
import Layout from "../layout";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { useAppData } from "../../context/AppDataContext";
import { RotateCcw } from "lucide-react";
import {
  ReportShell,
  ReportHeader,
  FilterBar,
  Field,
  IconButton,
  ReportActions,
  Kpis,
  Kpi,
  Panel,
  Tabs,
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

export default function FinancialReport() {
  const BASE_URL = process.env.REACT_APP_API_BASE_URL;
  const user_data = JSON.parse(localStorage.getItem("user_detail"));

  const defaultFilters = {
    date_range: "this_month",
    date_from: "",
    date_to: "",
    branch_id: "",
  };

  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [fetching, setFetching] = useState(false);
  const [activeTab, setActiveTab] = useState("products");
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
      if (report) {
        setFetching(true);
      } else {
        setLoading(true);
      }
      const params = {
        branch_id: filters.branch_id || null,
      };

      if (filters.date_range === "custom") {
        params.from_date = filters.date_from;
        params.to_date = filters.date_to;
      }

      const res = await axios.get(`${BASE_URL}/api/reports/financial-report`, {
        headers: {
          Accept: "application/json",
          Authorization: `Bearer ${token}`,
        },
        params,
      });

      setReport(res.data.data || res.data);
      setLoading(false);
      setFetching(false);
    } catch (err) {
      console.error(err);
      setLoading(false);
      setFetching(false);
    }
  };

  useEffect(() => {
    fetchBranches();
  }, []);

  useEffect(() => {
    fetchReport();
  }, [filters]);
  const header = (
    <ReportHeader
      title="Financial Report"
      subtitle="Sales, purchases, profit and money still to collect"
      crumb="Financial Report"
    />
  );

  if (loading)
    return (
      <Layout>
        <ReportShell>
          {header}
          <Loading text="Loading financial report..." />
        </ReportShell>
      </Layout>
    );

  if (!report)
    return (
      <Layout>
        <ReportShell>
          {header}
          <Empty card title="No data available." text="Try again in a moment." />
        </ReportShell>
      </Layout>
    );

  const k = report.kpis;
  const gst = report.gst;
  const buildCsvData = () => {
    const rows = [];

    rows.push(["FINANCIAL REPORT"]);
    rows.push(["Total Sales", k.total_sales]);
    rows.push(["Total Purchase", k.total_purchase]);
    rows.push(["Net Profit", k.profit]);
    rows.push(["Amount Received", k.received_amount]);
    rows.push(["Pending Amount", k.pending_amount]);
    rows.push(["CGST", gst.cgst]);
    rows.push(["SGST", gst.sgst]);
    rows.push(["IGST", gst.igst]);
    rows.push([]);

    rows.push(["TOP PRODUCTS"]);
    rows.push(["Product Name", "Qty Sold", "Total Sales"]);
    (report.top_products || []).forEach((p) => {
      rows.push([p.name, p.total_qty, p.total_sales]);
    });
    rows.push([]);

    rows.push(["CUSTOMER DUES"]);
    rows.push(["Customer Name", "Total Due"]);
    (report.customer_dues || []).forEach((d) => {
      rows.push([d.name, d.total_due]);
    });
    rows.push([]);

    rows.push(["DAILY TREND"]);
    rows.push(["Date", "Sales", "Received", "Due"]);
    (report.charts?.daily_sales || []).forEach((row) => {
      rows.push([row.date, row.sales, row.received, row.due]);
    });

    return rows;
  };

  const csvData = buildCsvData();
  const csvFilename = `financial-report-${filters.date_range === "custom"
      ? `${filters.date_from}_to_${filters.date_to}`
      : filters.date_range
    }.csv`;

  const exportCSV = () => {
    const csvContent = csvData
      .map((row) =>
        row
          .map((cell) => {
            const value =
              cell === undefined || cell === null ? "" : String(cell);
            if (value.includes(",") || value.includes('"')) {
              return `"${value.replace(/"/g, '""')}"`;
            }
            return value;
          })
          .join(","),
      )
      .join("\n");

    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute("download", csvFilename);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  // PDF export
  const exportPDF = () => {
    const doc = new jsPDF();

    doc.setFontSize(18);
    doc.text("Financial Report", 14, 18);

    doc.setFontSize(11);
    doc.text(
      `Date Range: ${filters.date_range === "custom"
        ? `${filters.date_from} to ${filters.date_to}`
        : "This Month"
      }`,
      14,
      26,
    );

    autoTable(doc, {
      startY: 32,
      head: [["Metric", "Value (Rs.)"]],
      body: [
        ["Total Sales", Number(k.total_sales).toFixed(2)],
        ["Total Purchase", Number(k.total_purchase).toFixed(2)],
        ["Net Profit", Number(k.profit).toFixed(2)],
        ["Amount Received", Number(k.received_amount).toFixed(2)],
        ["Pending Amount", Number(k.pending_amount).toFixed(2)],
        ["CGST", Number(gst.cgst).toFixed(2)],
        ["SGST", Number(gst.sgst).toFixed(2)],
        ["IGST", Number(gst.igst).toFixed(2)],
      ],
      theme: "grid",
      headStyles: { fillColor: [37, 99, 235] },
    });

    autoTable(doc, {
      startY: doc.lastAutoTable.finalY + 10,
      head: [["Product Name", "Qty Sold", "Total Sales (Rs.)"]],
      body: (report.top_products || []).map((p) => [
        p.name,
        Number(p.total_qty).toFixed(0),
        Number(p.total_sales).toFixed(2),
      ]),
      theme: "grid",
      headStyles: { fillColor: [37, 99, 235] },
    });

    autoTable(doc, {
      startY: doc.lastAutoTable.finalY + 10,
      head: [["Customer Name", "Total Due (Rs.)"]],
      body: (report.customer_dues || []).map((d) => [
        d.name,
        Number(d.total_due).toFixed(2),
      ]),
      theme: "grid",
      headStyles: { fillColor: [37, 99, 235] },
    });

    autoTable(doc, {
      startY: doc.lastAutoTable.finalY + 10,
      head: [["Date", "Sales (Rs.)", "Received (Rs.)", "Due (Rs.)"]],
      body: (report.charts?.daily_sales || []).map((row) => [
        row.date,
        Number(row.sales).toFixed(2),
        Number(row.received).toFixed(2),
        Number(row.due).toFixed(2),
      ]),
      theme: "grid",
      headStyles: { fillColor: [37, 99, 235] },
    });

    doc.save(
      `financial-report-${filters.date_range === "custom"
        ? `${filters.date_from}_to_${filters.date_to}`
        : filters.date_range
      }.pdf`,
    );
  };

  const totalDue = (report.customer_dues || []).reduce((t, d) => t + (Number(d.total_due) || 0), 0);
  const totalGst = (Number(gst.cgst) || 0) + (Number(gst.sgst) || 0) + (Number(gst.igst) || 0);
  const margin = Number(k.total_sales) > 0 ? (Number(k.profit) / Number(k.total_sales)) * 100 : 0;
  const tabs = [
    { key: "products", label: `Top products (${(report.top_products || []).length})` },
    { key: "customer dues", label: `Customer dues (${(report.customer_dues || []).length})` },
    { key: "daily trend", label: "Daily trend" },
  ];

  return (
    <Layout>
      <ReportShell>
        {header}

        <FilterBar
          actions={
            <>
              <IconButton tone="gray" title="Reset filters" onClick={resetFilters} disabled={fetching}>
                <RotateCcw size={17} className={fetching ? "animate-spin" : ""} />
              </IconButton>
              <ReportActions onExcel={exportCSV} onPdf={exportPDF} />
            </>
          }
        >
          <Field label="Period">
            <select
              value={filters.date_range}
              onChange={(e) => setFilters({ ...filters, date_range: e.target.value })}
            >
              <option value="this_month">This Month</option>
              <option value="custom">Custom Date Range</option>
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
        </FilterBar>

        <Kpis cols={6}>
          <Kpi title="Total sales" value={inr(k.total_sales)} tone="blue" />
          <Kpi title="Total purchase" value={inr(k.total_purchase)} tone="amber" />
          <Kpi
            title="Net profit"
            value={inr(k.profit)}
            extra={`${pct(margin)} of sales`}
            tone={Number(k.profit) < 0 ? "red" : "green"}
          />
          <Kpi title="Received" value={inr(k.received_amount)} tone="teal" />
          <Kpi title="Pending" value={inr(k.pending_amount)} tone="red" />
          <Kpi
            title="GST collected"
            value={inr(totalGst)}
            extra={`CGST ${inr(gst.cgst)} · SGST ${inr(gst.sgst)} · IGST ${inr(gst.igst)}`}
            tone="purple"
          />
        </Kpis>

        <Tabs tabs={tabs} active={activeTab} onChange={setActiveTab} />

        {activeTab === "products" && <ProductTable data={report.top_products || []} />}
        {activeTab === "customer dues" && <DuesTable data={report.customer_dues || []} total={totalDue} />}
        {activeTab === "daily trend" && <DailyTrendTable data={report.charts?.daily_sales || []} />}
      </ReportShell>
    </Layout>
  );
}

const money = (key, cls = "") => ({
  selector: (row) => Number(row[key]) || 0,
  sortable: true,
  right: true,
  cell: (row) => <span className={`rp-num ${cls}`}>{inr(row[key])}</span>,
});

const ProductTable = ({ data }) => {
  const columns = [
    {
      name: "#",
      width: "60px",
      cell: (row, i) => <span className="rp-rank">{i + 1}</span>,
    },
    {
      name: "Product",
      selector: (row) => row.name,
      sortable: true,
      grow: 3,
      cell: (row) => <span className="rp-strong">{row.name}</span>,
    },
    {
      name: "Qty Sold",
      selector: (row) => Number(row.total_qty) || 0,
      sortable: true,
      right: true,
      cell: (row) => <span className="rp-num">{num(row.total_qty)}</span>,
    },
    { name: "Sales Value", ...money("total_sales", "rp-strong") },
  ];
  return (
    <Panel title="Top selling products">
      <DataTable
        columns={columns}
        data={data}
        pagination
        highlightOnHover
        customStyles={rptTableStyles}
        noDataComponent={<Empty title="No sales in this period" />}
      />
    </Panel>
  );
};

const DuesTable = ({ data, total }) => {
  const columns = [
    {
      name: "Customer",
      selector: (row) => row.name,
      sortable: true,
      grow: 3,
      cell: (row) => <span className="rp-strong">{row.name}</span>,
    },
    { name: "Outstanding", ...money("total_due", "rp-red rp-strong") },
  ];
  return (
    <Panel title="Customer dues" meta={`${data.length} customers`}>
      <DataTable
        columns={columns}
        data={data}
        pagination
        highlightOnHover
        customStyles={rptTableStyles}
        noDataComponent={<Empty title="No pending dues" text="Every customer has paid in full." />}
      />
      {data.length > 0 && <Totals items={[["Total outstanding", inr(total), "rp-red"]]} />}
    </Panel>
  );
};

const DailyTrendTable = ({ data }) => {
  const columns = [
    {
      name: "Date",
      selector: (row) => row.date,
      sortable: true,
      cell: (row) => <span className="rp-strong">{dateText(row.date)}</span>,
    },
    { name: "Sales", ...money("sales", "rp-strong") },
    { name: "Received", ...money("received", "rp-green") },
    { name: "Due", ...money("due", "rp-red") },
  ];
  return (
    <Panel title="Day by day" meta={`${data.length} days`}>
      <DataTable
        columns={columns}
        data={data}
        pagination
        highlightOnHover
        customStyles={rptTableStyles}
        noDataComponent={<Empty title="No sales in this period" />}
      />
    </Panel>
  );
};
