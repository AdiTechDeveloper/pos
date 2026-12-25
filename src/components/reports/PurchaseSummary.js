import React, { useEffect, useState, useCallback } from "react";
import DataTable from "react-data-table-component";
import axios from "axios";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import Layout from "../layout";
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
  AmountRow,
  Loading,
  Empty,
  inr,
  num,
  dateText,
  rptTableStyles,
} from "./ReportUI";

const PurchaseSummary = () => {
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
    group_by: "product",
    supplier_id: "",
    brand_id: "",
    product_id: "",
    branch_id: "",
    include_bills: false,
  });

  const [reportData, setReportData] = useState([]);
  const [taxSlabs, setTaxSlabs] = useState([]);
  const [bills, setBills] = useState([]);
  const [loading, setLoading] = useState(false);
  const [totals, setTotals] = useState({ taxable: 0, gst: 0, net: 0, qty: 0 });
  const [suppliers, setSuppliers] = useState([]);
  const [brands, setBrands] = useState([]);
  const [branch, setbranch] = useState([]);
  const [products, setProducts] = useState([]);

  const exportPDF = () => {
    if (!reportData.length) {
      alert("No data available to export");
      return;
    }
    const doc = new jsPDF();
    doc.text("Purchase Summary Report", 14, 15);
    const tableRows = reportData.map((row) => [
      row.label,
      row.total_qty,
      row.total_taxable,
      row.total_gst,
      row.total_amount,
    ]);

    autoTable(doc, {
      head: [["Analysis", "Qty", "Taxable", "GST", "Net Amount"]],
      body: tableRows,
      startY: 25,
    });

    doc.save("purchase-summary.pdf");
  };

  const exportCSV = () => {
    if (!reportData.length) {
      alert("No data available to export");
      return;
    }
    const headers = ["Analysis", "Quantity", "Taxable", "GST", "Net Amount"];
    const rows = reportData.map((row) => [
      row.label,
      row.total_qty,
      row.total_taxable,
      row.total_gst,
      row.total_amount,
    ]);

    const csvContent = [headers, ...rows].map((e) => e.join(",")).join("\n");
    const blob = new Blob([csvContent], {
      type: "text/csv;charset=utf-8;",
    });

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "purchase-summary.csv";
    link.click();

    URL.revokeObjectURL(url);
  };

  useEffect(() => {
    appData?.loadSuppliers();
    appData?.loadBrands();
  }, []);

  useEffect(() => {
    setSuppliers(appData?.suppliers || []);
  }, [appData?.suppliers]);

  useEffect(() => {
    setBrands(appData?.brands || []);
  }, [appData?.brands]);

  useEffect(() => {
    const loadDropdowns = async () => {
      try {
        const prod = await axios.get(`${BASE_URL}/api/products`, {
          headers: {
            Accept: "application/json",
            Authorization: `Bearer ${user_data.token}`,
          },
        });

        setProducts(
          Array.isArray(prod.data.products) ? prod.data.products : [],
        );
      } catch (err) {
        console.error("Dropdown Load Error:", err);
      }
    };

    loadDropdowns();
  }, []);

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
        `${BASE_URL}/api/reports/purchase`,
        filters,
        {
          headers: {
            Accept: "application/json",
            Authorization: `Bearer ${user_data.token}`,
          },
        },
      );

      const report = response.data.report || [];
      setReportData(report);
      setTaxSlabs(response.data.tax_slabs || []);
      setBills(response.data.bills || []);

      const t = report.reduce(
        (acc, curr) => ({
          taxable: acc.taxable + parseFloat(curr.total_taxable || 0),
          gst: acc.gst + parseFloat(curr.total_gst || 0),
          net: acc.net + parseFloat(curr.total_amount || 0),
          qty: acc.qty + parseFloat(curr.total_qty || 0),
        }),
        { taxable: 0, gst: 0, net: 0, qty: 0 },
      );

      setTotals(t);
    } catch (error) {
      console.error("Purchase Report Error:", error);
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    fetchReport();
    fetchBrach();
  }, [fetchReport]);

  const handleFilterChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFilters((prev) => ({
      ...prev,
      [name]: type === "checkbox" ? checked : value,
    }));
  };

  const GROUP_LABEL = {
    date: "Date",
    supplier: "Supplier",
    brand: "Brand",
    product: "Product",
    gst: "GST rate",
  };

  const money = (key, cls = "") => ({
    selector: (row) => parseFloat(row[key]) || 0,
    sortable: true,
    right: true,
    cell: (row) => <span className={`rp-num ${cls}`}>{inr(row[key])}</span>,
  });

  const columns = [
    {
      name: GROUP_LABEL[filters.group_by] || "Group",
      selector: (row) => row.label,
      sortable: true,
      grow: 2.5,
      minWidth: "220px",
      cell: (row) => (
        <div style={{ padding: "4px 0" }}>
          <span className="rp-strong">{row.label}</span>
          {row.label_id && <span className="rp-sub">Ref #{row.label_id}</span>}
        </div>
      ),
    },
    {
      name: "Qty",
      selector: (row) => parseFloat(row.total_qty) || 0,
      sortable: true,
      right: true,
      width: "110px",
      cell: (row) => <span className="rp-num">{num(row.total_qty, 2).replace(/\.00$/, "")}</span>,
    },
    { name: "Taxable", ...money("total_taxable") },
    { name: "GST", ...money("total_gst") },
    { name: "Net Amount", ...money("total_amount", "rp-strong") },
  ];

  return (
    <Layout>
      <ReportShell>
        <ReportHeader
          title="Purchase Summary"
          subtitle="What you bought, grouped by date, supplier, brand, product or GST rate"
          crumb="Purchase Summary"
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
          <Field label="Group By">
            <select name="group_by" value={filters.group_by} onChange={handleFilterChange}>
              <option value="date">By Date</option>
              <option value="supplier">By Supplier</option>
              <option value="brand">By Brand</option>
              <option value="product">By Product</option>
              <option value="gst">By GST Rate</option>
            </select>
          </Field>
          <Field label="Start Date">
            <input type="date" name="start_date" value={filters.start_date} onChange={handleFilterChange} />
          </Field>
          <Field label="End Date">
            <input type="date" name="end_date" value={filters.end_date} onChange={handleFilterChange} />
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
          <Field label="Brand">
            <select
              value={filters.brand_id}
              onChange={(e) => setFilters({ ...filters, brand_id: e.target.value })}
            >
              <option value="">All Brands</option>
              {brands.map((b) => (
                <option key={b.id} value={b.id}>{b.name}</option>
              ))}
            </select>
          </Field>
          <Field label="Product">
            <select
              value={filters.product_id}
              onChange={(e) => setFilters({ ...filters, product_id: e.target.value })}
            >
              <option value="">All Products</option>
              {products.map((p) => (
                <option key={p.id} value={p.id}>{p.name}</option>
              ))}
            </select>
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

        <Kpis cols={4}>
          <Kpi title="Total units" value={num(totals.qty, 2).replace(/\.00$/, "")} tone="slate" />
          <Kpi title="Taxable value" value={inr(totals.taxable)} tone="blue" />
          <Kpi title="GST amount" value={inr(totals.gst)} tone="purple" />
          <Kpi title="Net purchase" value={inr(totals.net)} tone="amber" />
        </Kpis>

        <Panel title={`By ${(GROUP_LABEL[filters.group_by] || "group").toLowerCase()}`} meta={`${reportData.length} rows`}>
          <DataTable
            columns={columns}
            data={reportData}
            pagination
            highlightOnHover
            progressPending={loading}
            progressComponent={<Loading text="Loading purchases..." />}
            noDataComponent={<Empty title="No purchases in this period" />}
            customStyles={rptTableStyles}
          />
        </Panel>

        {taxSlabs.length > 0 && (
          <Panel title="GST by rate">
            <div className="rp-rows">
              {taxSlabs.map((slab, i) => (
                <AmountRow
                  key={i}
                  label={`GST ${slab.slab_name}%`}
                  hint={`On taxable ${inr(slab.taxable)}`}
                  value={inr(slab.gst)}
                />
              ))}
            </div>
          </Panel>
        )}

        {filters.include_bills && bills.length > 0 && (
          <Panel title="Bills" meta={`${bills.length} bills`}>
            <DataTable
              columns={[
                { name: "Date", selector: (b) => b.bill_date, sortable: true, cell: (b) => dateText(b.bill_date) },
                { name: "Bill No", selector: (b) => b.bill_no, sortable: true, cell: (b) => <span className="rp-strong">{b.bill_no}</span> },
                { name: "Supplier", selector: (b) => b.supplier_name, sortable: true, grow: 2 },
                { name: "Amount", right: true, selector: (b) => parseFloat(b.total_amount) || 0, sortable: true, cell: (b) => <span className="rp-num rp-strong">{inr(b.total_amount)}</span> },
              ]}
              data={bills}
              pagination
              highlightOnHover
              customStyles={rptTableStyles}
            />
          </Panel>
        )}
      </ReportShell>
    </Layout>
  );
};

export default PurchaseSummary;
