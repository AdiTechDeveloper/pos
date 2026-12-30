import React, { useState, useEffect, useCallback } from "react";
import axios from "axios";
import DataTable from "react-data-table-component";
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
  Tabs,
  Kpis,
  Kpi,
  Panel,
  Loading,
  Empty,
  inr,
  dateText,
  rptTableStyles,
} from "./ReportUI";

const BASE_URL = process.env.REACT_APP_API_BASE_URL;

const tabs = [
  { id: "b2b", label: "B2B Supplies" },
  { id: "b2c_large", label: "B2C Large" },
  { id: "b2c_small", label: "B2C Small" },
];

const GSTR1Reports = () => {
  const user_data = JSON.parse(localStorage.getItem("user_detail"));
  const token = user_data?.token;

  const [activeTab, setActiveTab] = useState("b2b");
  const appData = useAppData();
  const branchList = appData?.branches || [];
  const [loading, setLoading] = useState(false);

  const [allData, setAllData] = useState({
    b2b: [],
    b2c_large: [],
    b2c_small: [],
  });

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

  useEffect(() => {
    appData?.loadBranches();
  }, [appData]);

  const loadReport = useCallback(async () => {
    if (!filters.start_date || !filters.end_date) return;
    setLoading(true);

    try {
      const res = await axios.post(
        `${BASE_URL}/api/reports/gst/gstr1-Summary`,
        filters,
        {
          headers: { Authorization: `Bearer ${token}` },
        },
      );

      const data = res.data?.gstr1 || res.data;
      setAllData({
        b2b: data.b2b || [],
        b2c_large: data.b2c_large || [],
        b2c_small: data.b2c_small || [],
      });
    } catch (error) {
      console.error("GSTR1 Summary API Error:", error);
    } finally {
      setLoading(false);
    }
  }, [filters, token]);

  useEffect(() => {
    loadReport();
  }, [loadReport]);

  const money = (pick, cls = "") => ({
    selector: (row) => parseFloat(pick(row)) || 0,
    sortable: true,
    right: true,
    cell: (row) => <span className={`rp-num ${cls}`}>{inr(pick(row))}</span>,
  });

  const columns = [
    {
      name: "Invoice",
      selector: (row) => row.invoice_no || row.bill_no,
      sortable: true,
      grow: 1.6,
      minWidth: "200px",
      cell: (row) => (
        <div style={{ padding: "4px 0" }}>
          <span className="rp-strong">{row.invoice_no || row.bill_no}</span>
          <span className="rp-sub">{dateText(row.date || row.invoice_date)}</span>
        </div>
      ),
    },
    { name: "Taxable", ...money((r) => r.taxable_value) },
    { name: "CGST", ...money((r) => r.cgst) },
    { name: "SGST", ...money((r) => r.sgst) },
    { name: "IGST", ...money((r) => r.igst) },
    { name: "Total", ...money((r) => r.total || r.total_amount, "rp-strong") },
  ];

  const rowsNow = allData[activeTab] || [];
  const sumOf = (pick) => rowsNow.reduce((t, r) => t + (parseFloat(pick(r)) || 0), 0);

  const exportCSV = () => {
    const data = allData[activeTab];

    if (!data || !data.length) {
      alert("No data available to export");
      return;
    }

    const headers = [
      "Invoice No",
      "Taxable Value",
      "CGST",
      "SGST",
      "IGST",
      "Total Amount",
    ];

    const rows = data.map((row) => [
      `\t${row.invoice_no || row.bill_no || ""}`,
      row.taxable_value || 0,
      row.cgst || 0,
      row.sgst || 0,
      row.igst || 0,
      row.total || row.total_amount || 0,
    ]);

    const csvContent = [
      headers,
      ...rows,
    ]
      .map((e) => e.join(","))
      .join("\n");

    const blob = new Blob([csvContent], {
      type: "text/csv;charset=utf-8;",
    });

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `GSTR1-${activeTab}.csv`;

    document.body.appendChild(link);
    link.click();

    document.body.removeChild(link);

    URL.revokeObjectURL(url);
  };

  const exportPDF = () => {
    const data = allData[activeTab];

    if (!data || !data.length) {
      alert("No data available to export");
      return;
    }

    const doc = new jsPDF();
    doc.text(`GSTR-1 ${activeTab.toUpperCase()} Report`, 14, 15);

    const rows = data.map((row) => [
      row.invoice_no || row.bill_no || "",
      row.taxable_value || 0,
      row.cgst || 0,
      row.sgst || 0,
      row.igst || 0,
      row.total || row.total_amount || 0,
    ]);

    autoTable(doc, {
      head: [
        [
          "Invoice",
          "Taxable",
          "CGST",
          "SGST",
          "IGST",
          "Total",
        ],
      ],
      body: rows,
      startY: 25,
    });

    doc.save(`GSTR1-${activeTab}.pdf`);
  };

  return (
    <Layout>
      <ReportShell>
        <ReportHeader
          title="GSTR-1 Summary"
          subtitle="Outward supplies split into B2B, B2C large and B2C small"
          crumb="GSTR-1"
        />

        <FilterBar
          actions={
            <ReportActions
              onRefresh={loadReport}
              refreshing={loading}
              onExcel={exportCSV}
              onPdf={exportPDF}
            />
          }
        >
          <Field label="Branch">
            <select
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
              {branchList.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.branch_name || b.name}
                </option>
              ))}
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

        <Tabs
          tabs={tabs.map((t) => ({
            key: t.id,
            label: `${t.label} (${(allData[t.id] || []).length})`,
          }))}
          active={activeTab}
          onChange={setActiveTab}
        />

        <Kpis cols={4}>
          <Kpi title="Taxable value" value={inr(sumOf((r) => r.taxable_value))} tone="slate" />
          <Kpi
            title="Total GST"
            value={inr(sumOf((r) => (parseFloat(r.cgst) || 0) + (parseFloat(r.sgst) || 0) + (parseFloat(r.igst) || 0)))}
            tone="purple"
          />
          <Kpi title="Invoice value" value={inr(sumOf((r) => r.total || r.total_amount))} tone="green" />
          <Kpi title="Invoices" value={rowsNow.length} tone="blue" />
        </Kpis>

        <Panel title={tabs.find((t) => t.id === activeTab)?.label}>
          <DataTable
            columns={columns}
            data={rowsNow}
            pagination
            highlightOnHover
            progressPending={loading}
            progressComponent={<Loading text="Loading GSTR-1..." />}
            noDataComponent={<Empty title="No invoices in this section" />}
            customStyles={rptTableStyles}
          />
        </Panel>
      </ReportShell>
    </Layout>
  );
};

export default GSTR1Reports;
