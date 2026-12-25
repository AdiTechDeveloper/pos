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
  Loading,
  Empty,
  inr,
  dateText,
  rptTableStyles,
} from "./ReportUI";

const GstReports = () => {
  const BASE_URL = process.env.REACT_APP_API_BASE_URL;
  const user_data = JSON.parse(localStorage.getItem("user_detail"));

  const [salesData, setSalesData] = useState([]);
  const appData = useAppData();
  const branchList = appData?.branches || [];
  const [loading, setLoading] = useState(false);

  const exportPDF = () => {
    if (!salesData.length) {
      alert("No data available to export");
      return;
    }

    const doc = new jsPDF();
    doc.text("GST Sales Report", 14, 15);

    const tableRows = salesData.map((row) => [
      row.bill_no,
      row.invoice_date,
      row.taxable_value,
      row.total_cgst,
      row.total_sgst,
      row.total_igst,
      row.total_amount,
    ]);

    autoTable(doc, {
      head: [
        ["Invoice", "Date", "Taxable", "CGST", "SGST", "IGST", "Net Amount"],
      ],
      body: tableRows,
      startY: 25,
    });

    doc.save("GST-Sales-Report.pdf");
  };

  const exportCSV = () => {
    if (!salesData.length) {
      alert("No data available to export");
      return;
    }

    const headers = [
      "Invoice",
      "Date",
      "Taxable",
      "CGST",
      "SGST",
      "IGST",
      "Net Amount",
    ];

    const rows = salesData.map((row) => [
      `\t${row.bill_no}`,
      row.invoice_date,
      row.taxable_value,
      row.total_cgst,
      row.total_sgst,
      row.total_igst,
      row.total_amount,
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
    link.download = "GST-Sales-Report.csv";

    document.body.appendChild(link);
    link.click();

    document.body.removeChild(link);

    URL.revokeObjectURL(url);
  };

  const [filters, setFilters] = useState({
    branch_id:
      user_data?.role?.toLowerCase() === "manager" ? user_data.branch_id : "",
    start_date: (() => {
      const d = new Date();
      d.setDate(1);
      return d.toLocaleDateString("en-CA");
    })(),
    end_date: new Date().toLocaleDateString("en-CA"),
  });

  const fetchBranches = () => {
    appData?.loadBranches();
  };

  const fetchGstReport = useCallback(async () => {
    setLoading(true);
    try {
      const response = await axios.post(
        `${BASE_URL}/api/reports/gst/sales-GST`,
        filters,
        {
          headers: {
            Accept: "application/json",
            Authorization: `Bearer ${user_data.token}`,
          },
        },
      );
      setSalesData(response.data.data || []);
    } catch (error) {
      console.error("Error fetching GST report:", error);
    } finally {
      setLoading(false);
    }
  }, [filters, BASE_URL, user_data.token]);

  useEffect(() => {
    fetchGstReport();
    fetchBranches();
  }, [fetchGstReport]);

  const sum = (key) => salesData.reduce((t, r) => t + (parseFloat(r[key]) || 0), 0);
  const totals = {
    taxable: sum("taxable_value"),
    cgst: sum("total_cgst"),
    sgst: sum("total_sgst"),
    igst: sum("total_igst"),
    net: sum("total_amount"),
  };

  const money = (key, cls = "") => ({
    selector: (row) => parseFloat(row[key]) || 0,
    sortable: true,
    right: true,
    cell: (row) => <span className={`rp-num ${cls}`}>{inr(row[key])}</span>,
  });

  const columns = [
    {
      name: "Invoice",
      selector: (row) => row.bill_no,
      sortable: true,
      grow: 1.6,
      minWidth: "200px",
      cell: (row) => (
        <div style={{ padding: "4px 0" }}>
          <span className="rp-strong">{row.bill_no}</span>
          <span className="rp-sub">{dateText(row.invoice_date)}</span>
        </div>
      ),
    },
    { name: "Taxable", ...money("taxable_value") },
    { name: "CGST", ...money("total_cgst") },
    { name: "SGST", ...money("total_sgst") },
    { name: "IGST", ...money("total_igst") },
    { name: "Net Amount", ...money("total_amount", "rp-strong") },
  ];

  return (
    <Layout>
      <ReportShell>
        <ReportHeader
          title="GST Output"
          subtitle="GST charged on every sales invoice"
          crumb="GST Output"
        />

        <FilterBar
          actions={
            <ReportActions
              onRefresh={fetchGstReport}
              refreshing={loading}
              onExcel={exportCSV}
              onPdf={exportPDF}
            />
          }
        >
          <Field label="Branch">
            <select
              name="branch_id"
              value={filters.branch_id}
              onChange={(e) =>
                setFilters({ ...filters, branch_id: e.target.value })
              }
            >
              <option value="">
                {user_data?.user?.role?.toLowerCase() === "admin"
                  ? "All Branches"
                  : "Select Branch"}
              </option>
              {branchList && branchList.length > 0 ? (
                branchList.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.branch_name || b.name}
                  </option>
                ))
              ) : (
                <option disabled value="">
                  No branch available
                </option>
              )}
            </select>
          </Field>
          <Field label="Start Date">
            <input
              type="date"
              value={filters.start_date}
              onChange={(e) =>
                setFilters({ ...filters, start_date: e.target.value })
              }
            />
          </Field>
          <Field label="End Date">
            <input
              type="date"
              value={filters.end_date}
              onChange={(e) =>
                setFilters({ ...filters, end_date: e.target.value })
              }
            />
          </Field>
        </FilterBar>

        <Kpis cols={5}>
          <Kpi title="Taxable value" value={inr(totals.taxable)} tone="slate" />
          <Kpi title="CGST" value={inr(totals.cgst)} tone="blue" />
          <Kpi title="SGST" value={inr(totals.sgst)} tone="amber" />
          <Kpi title="IGST" value={inr(totals.igst)} tone="purple" />
          <Kpi title="Net amount" value={inr(totals.net)} tone="green" />
        </Kpis>

        <Panel title="Invoices" meta={`${salesData.length} invoices`}>
          <DataTable
            columns={columns}
            data={salesData}
            pagination
            highlightOnHover
            progressPending={loading}
            progressComponent={<Loading text="Loading GST invoices..." />}
            noDataComponent={<Empty title="No invoices in this period" />}
            customStyles={rptTableStyles}
          />
        </Panel>
      </ReportShell>
    </Layout>
  );
};

export default GstReports;
