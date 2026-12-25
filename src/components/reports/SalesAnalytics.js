import React, { useEffect, useState, useCallback } from "react";
import DataTable from "react-data-table-component";
import axios from "axios";
import Layout from "../layout";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { useAppData } from "../../context/AppDataContext";
import {
  ReportShell,
  ReportHeader,
  FilterBar,
  Field,
  ReportActions,
  Kpis,
  Kpi,
  Panel,
  Loading,
  Empty,
  inr,
  num,
  pct,
  dateText,
  rptTableStyles,
} from "./ReportUI";

const SalesAnalytics = () => {
  const BASE_URL = process.env.REACT_APP_API_BASE_URL;
  const user_data = JSON.parse(localStorage.getItem("user_detail"));
  const appData = useAppData();

  const [filters, setFilters] = useState({
    start_date: (() => {
      const d = new Date();
      d.setDate(1);
      return d.toLocaleDateString("en-CA");
    })(),
    end_date: new Date().toLocaleDateString("en-CA"),
    branch_id: "",
  });

  const [summary, setSummary] = useState([]);
  const [hourly, setHourly] = useState({});
  const [topProducts, setTopProducts] = useState([]);
  const [slowProducts, setSlowProducts] = useState([]);
  const [paymentMethods, setPaymentMethods] = useState({});
  const [highestSale, setHighestSale] = useState(null);
  const [lowestSale, setLowestSale] = useState(null);
  const [branchPerformance, setBranchPerformance] = useState([]);
  const [brandSales, setBrandSales] = useState([]);
  const [branch, setbranch] = useState([]);
  const [loading, setLoading] = useState(false);

  const exportPDF = () => {
    if (!summary.length) {
      alert("No data available to export");
      return;
    }

    const doc = new jsPDF();
    doc.text("Sales Analytics Report", 14, 15);
    const tableRows = summary.map((row) => [
      row.date,
      row.bills,
      row.total_taxable,
      row.total_gst,
      row.total_amount,
      row.total_profit,
    ]);

    autoTable(doc, {
      head: [["Date", "Bills", "Taxable", "GST", "Net Sales", "Profit"]],
      body: tableRows,
      startY: 25,
    });

    doc.save("sales-analytics.pdf");
  };

  const exportCSV = () => {
    if (!summary.length) {
      alert("No data available to export");
      return;
    }

    const headers = ["Date", "Bills", "Taxable", "GST", "Net Sales", "Profit"];
    const rows = summary.map((row) => [
      row.date,
      row.bills,
      row.total_taxable,
      row.total_gst,
      row.total_amount,
      row.total_profit,
    ]);

    const csvContent = [headers, ...rows]
      .map((row) => row.join(","))
      .join("\n");

    const blob = new Blob([csvContent], {
      type: "text/csv;charset=utf-8;",
    });

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "sales-analytics.csv";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const fetchBrach = () => {
    appData?.loadBranches();
  };

  useEffect(() => {
    setbranch(appData?.branches || []);
  }, [appData?.branches]);

  const fetchReport = useCallback(async () => {
    setLoading(true);

    try {
      const response = await axios.post(
        `${BASE_URL}/api/reports/sales-analytics`,
        filters,
        {
          headers: {
            Accept: "application/json",
            Authorization: `Bearer ${user_data.token}`,
          },
        },
      );

      const data = response.data;

      setSummary(data.summary || []);
      setHourly(data.hourly_heatmap || {});
      setTopProducts(data.top_products || []);
      setSlowProducts(data.slow_products || []);
      setPaymentMethods(data.payment_methods || {});
      setHighestSale(data.sales_extremes?.highest_day || null);
      setLowestSale(data.sales_extremes?.lowest_day || null);
      setBranchPerformance(data.branch_performance || []);
      setBrandSales(data.brand_sales || []);
    } catch (error) {
      console.log("Sales Analytics Error:", error);
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    fetchReport();
    fetchBrach();
  }, [fetchReport]);

  const handleFilterChange = (e) => {
    const { name, value } = e.target;
    setFilters((prev) => ({ ...prev, [name]: value }));
  };

  const totals = summary.reduce(
    (t, row) => ({
      bills: t.bills + (Number(row.bills) || 0),
      taxable: t.taxable + parseFloat(row.total_taxable || 0),
      gst: t.gst + parseFloat(row.total_gst || 0),
      net: t.net + parseFloat(row.total_amount || 0),
      profit: t.profit + parseFloat(row.total_profit || 0),
    }),
    { bills: 0, taxable: 0, gst: 0, net: 0, profit: 0 },
  );
  const margin = totals.net > 0 ? (totals.profit / totals.net) * 100 : 0;

  const money = (key, cls = "") => ({
    selector: (row) => parseFloat(row[key]) || 0,
    sortable: true,
    right: true,
    cell: (row) => <span className={`rp-num ${cls}`}>{inr(row[key])}</span>,
  });

  const summaryColumns = [
    {
      name: "Date",
      selector: (row) => row.date,
      sortable: true,
      grow: 1.4,
      cell: (row) => <span className="rp-strong">{dateText(row.date)}</span>,
    },
    {
      name: "Bills",
      selector: (row) => Number(row.bills) || 0,
      sortable: true,
      right: true,
      width: "100px",
      cell: (row) => <span className="rp-num">{num(row.bills)}</span>,
    },
    { name: "Taxable", ...money("total_taxable") },
    { name: "GST", ...money("total_gst") },
    { name: "Net Sales", ...money("total_amount", "rp-strong") },
    { name: "Profit", ...money("total_profit", "rp-green") },
  ];

  return (
    <Layout>
      <ReportShell>
        <ReportHeader
          title="Sales Analytics"
          subtitle="Daily sales, busy hours, best sellers and branch performance"
          crumb="Sales Analytics"
        />

        <FilterBar
          actions={
            <ReportActions
              onRefresh={fetchReport}
              refreshing={loading}
              onExcel={exportCSV}
              onPdf={exportPDF}
            />
          }
        >
          <Field label="Start Date">
            <input type="date" name="start_date" value={filters.start_date} onChange={handleFilterChange} />
          </Field>
          <Field label="End Date">
            <input type="date" name="end_date" value={filters.end_date} onChange={handleFilterChange} />
          </Field>
          <Field label="Branch">
            <select
              value={filters.branch_id}
              onChange={(e) => setFilters({ ...filters, branch_id: e.target.value })}
            >
              <option value="">All Branches</option>
              {branch.map((s) => (
                <option key={s.id} value={s.id}>{s.name}</option>
              ))}
            </select>
          </Field>
        </FilterBar>

        <Kpis cols={5}>
          <Kpi title="Bills" value={num(totals.bills)} tone="slate" />
          <Kpi title="Net sales" value={inr(totals.net)} tone="blue" />
          <Kpi title="Taxable" value={inr(totals.taxable)} tone="amber" />
          <Kpi title="GST" value={inr(totals.gst)} tone="purple" />
          <Kpi title="Profit" value={inr(totals.profit)} extra={`${pct(margin)} margin`} tone="green" />
        </Kpis>

        <Panel title="Daily sales" meta={`${summary.length} days`}>
          <DataTable
            columns={summaryColumns}
            data={summary}
            pagination
            highlightOnHover
            progressPending={loading}
            progressComponent={<Loading text="Loading sales..." />}
            noDataComponent={<Empty title="No sales in this period" />}
            customStyles={rptTableStyles}
          />
        </Panel>

        {(highestSale || lowestSale) && (
          <Kpis cols={2}>
            <Kpi
              title="Best day"
              value={inr(highestSale?.sales)}
              extra={highestSale?.date ? dateText(highestSale.date) : "-"}
              tone="green"
            />
            <Kpi
              title="Slowest day"
              value={inr(lowestSale?.sales)}
              extra={lowestSale?.date ? dateText(lowestSale.date) : "-"}
              tone="red"
            />
          </Kpis>
        )}

        {Object.keys(hourly).length > 0 && <HourlyPanel hourly={hourly} />}

        {Object.keys(paymentMethods).length > 0 && <PaymentPanel payment={paymentMethods} />}

        <div className="rp-grid-2" style={{ marginBottom: 14 }}>
          <RankPanel title="Top products" items={topProducts} qtyKey="total_qty" empty="No sales yet" />
          <RankPanel title="Slow moving products" items={slowProducts} qtyKey="sold_qty" empty="Nothing slow moving" />
        </div>

        <BranchPerformanceCard branches={branchPerformance} />

        <BrandSalesCard brandSales={brandSales} />
      </ReportShell>
    </Layout>
  );
};

const HourlyPanel = ({ hourly }) => {
  const entries = Object.entries(hourly).sort((a, b) => Number(a[0]) - Number(b[0]));
  const max = Math.max(...entries.map(([, v]) => parseFloat(v) || 0), 1);
  const hourLabel = (h) => {
    const n = Number(h);
    const suffix = n < 12 ? "AM" : "PM";
    const base = n % 12 === 0 ? 12 : n % 12;
    return `${base} ${suffix}`;
  };
  return (
    <Panel title="Sales by hour" bodyPadding>
      <div className="rp-tiles">
        {entries.map(([hour, sale]) => (
          <div key={hour} className="rp-tile">
            <div className="rp-tile-label">{hourLabel(hour)}</div>
            <div className="rp-tile-value">{inr(sale, 0)}</div>
            <div className="rp-bar">
              <i style={{ width: `${((parseFloat(sale) || 0) / max) * 100}%` }} />
            </div>
          </div>
        ))}
      </div>
    </Panel>
  );
};

const PaymentPanel = ({ payment }) => {
  const entries = Object.entries(payment);
  const total = entries.reduce((t, [, v]) => t + (parseFloat(v) || 0), 0) || 1;
  return (
    <Panel title="Payment methods" bodyPadding>
      <div className="rp-tiles">
        {entries.map(([method, amount]) => (
          <div key={method} className="rp-tile">
            <div className="rp-tile-label">{method}</div>
            <div className="rp-tile-value">{inr(amount)}</div>
            <div className="rp-bar" style={{ "--kc": "#16a34a" }}>
              <i style={{ width: `${((parseFloat(amount) || 0) / total) * 100}%` }} />
            </div>
            <span className="rp-sub">{pct(((parseFloat(amount) || 0) / total) * 100)} of total</span>
          </div>
        ))}
      </div>
    </Panel>
  );
};

const RankPanel = ({ title, items, qtyKey, empty }) => (
  <Panel title={title} meta={items.length ? `${items.length} items` : null}>
    {items.length === 0 ? (
      <Empty title={empty} />
    ) : (
      <div className="rp-rows">
        {items.map((p, i) => (
          <div key={p.id ?? i} className="rp-row">
            <span className="rp-row-left">
              <span className="rp-rank">{i + 1}</span>
              <span className="rp-row-label">{p.name}</span>
            </span>
            <span className="rp-row-value">{num(p[qtyKey], 2).replace(/\.00$/, "")} pcs</span>
          </div>
        ))}
      </div>
    )}
  </Panel>
);

const BranchPerformanceCard = ({ branches }) => {
  const columns = [
    {
      name: "Branch",
      selector: (row) => row.branch,
      sortable: true,
      grow: 2,
      cell: (row) => <span className="rp-strong">{row.branch}</span>,
    },
    {
      name: "Bills",
      selector: (row) => Number(row.bills) || 0,
      sortable: true,
      right: true,
      cell: (row) => <span className="rp-num">{num(row.bills)}</span>,
    },
    {
      name: "Sales",
      selector: (row) => parseFloat(row.sales || 0),
      sortable: true,
      right: true,
      cell: (row) => <span className="rp-num rp-strong">{inr(row.sales)}</span>,
    },
    {
      name: "Profit",
      selector: (row) => parseFloat(row.profit || 0),
      sortable: true,
      right: true,
      cell: (row) => <span className="rp-num rp-green">{inr(row.profit)}</span>,
    },
  ];

  return (
    <Panel title="Branch performance">
      <DataTable
        columns={columns}
        data={branches || []}
        customStyles={rptTableStyles}
        pagination
        paginationPerPage={10}
        paginationRowsPerPageOptions={[5, 10, 20, 50]}
        highlightOnHover
        persistTableHead
        noDataComponent={<Empty title="No branch data available" />}
      />
    </Panel>
  );
};

const BrandSalesCard = ({ brandSales }) => {
  const columns = [
    {
      name: "Brand",
      selector: (row) => row.name,
      sortable: true,
      grow: 2,
      cell: (row) => <span className="rp-strong">{row.name}</span>,
    },
    {
      name: "Qty",
      selector: (row) => Number(row.qty || 0),
      sortable: true,
      right: true,
      cell: (row) => <span className="rp-num">{num(row.qty, 2).replace(/\.00$/, "")}</span>,
    },
    {
      name: "Amount",
      selector: (row) => parseFloat(row.amount || 0),
      sortable: true,
      right: true,
      cell: (row) => <span className="rp-num rp-strong">{inr(row.amount)}</span>,
    },
  ];

  return (
    <Panel title="Brand wise sales">
      <DataTable
        columns={columns}
        data={brandSales || []}
        customStyles={rptTableStyles}
        pagination
        paginationPerPage={10}
        paginationRowsPerPageOptions={[5, 10, 20, 50]}
        highlightOnHover
        persistTableHead
        noDataComponent={<Empty title="No brand sales data available" />}
      />
    </Panel>
  );
};

export default SalesAnalytics;
