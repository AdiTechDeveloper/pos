import React, { useEffect, useState } from "react";
import axios from "axios";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import * as XLSX from "xlsx";
import DataTable from "react-data-table-component";
import { RotateCcw } from "lucide-react";
import Layout from "../../layout";
import { useAppData } from "../../../context/AppDataContext";
import {
  ReportShell,
  ReportHeader,
  FilterBar,
  Field,
  IconButton,
  ReportActions,
  SearchInput,
  Kpis,
  Kpi,
  Panel,
  Pill,
  Loading,
  Empty,
  num,
  rptTableStyles,
} from "../ReportUI";

const defaultFilters = {
  date_range: "this_month",
  date_from: "",
  date_to: "",
  schedule: "all",
  branch_id: "",
  search: "",
};

const ScheduleBadge = ({ s }) => {
  const tone = s === "H1" || s === "X" ? "red" : s === "H" ? "amber" : "gray";
  return <Pill tone={tone}>{s === "none" ? "Rx" : s}</Pill>;
};

export default function PrescriptionRegister() {
  const BASE_URL = process.env.REACT_APP_API_BASE_URL;
  const user_data = JSON.parse(localStorage.getItem("user_detail"));
  const appData = useAppData();
  const branches = appData?.branches || [];

  const [filters, setFilters] = useState(defaultFilters);
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    appData?.loadBranches();
    // eslint-disable-next-line
  }, []);

  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(filters.search.trim()), 400);
    return () => clearTimeout(t);
  }, [filters.search]);

  const fetchReport = async () => {
    if (
      filters.date_range === "custom" &&
      (!filters.date_from || !filters.date_to)
    ) {
      return;
    }

    try {
      setLoading(true);
      const params = {
        date_range: filters.date_range,
        schedule: filters.schedule,
        branch_id: filters.branch_id || null,
        search: debouncedSearch || null,
      };
      if (filters.date_range === "custom") {
        params.date_from = filters.date_from;
        params.date_to = filters.date_to;
      }

      const res = await axios.get(
        `${BASE_URL}/api/reports/prescription-register`,
        {
          headers: {
            Accept: "application/json",
            Authorization: `Bearer ${user_data?.token}`,
          },
          params,
        },
      );
      setReport(res.data);
    } catch (err) {
      console.error(err);
      setReport(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReport();
    // eslint-disable-next-line
  }, [
    filters.date_range,
    filters.date_from,
    filters.date_to,
    filters.schedule,
    filters.branch_id,
    debouncedSearch,
  ]);

  const rows = report?.rows || [];
  const summary = report?.summary || {};
  const store = report?.store || {};

  const periodLabel =
    filters.date_range === "custom"
      ? `${filters.date_from} to ${filters.date_to}`
      : filters.date_range.replace(/_/g, " ");

  const exportToExcel = () => {
    if (!rows.length) return;

    const head = [
      "Sr No",
      "Date",
      "Bill No",
      "Medicine",
      "Schedule",
      "Batch",
      "Expiry",
      "Qty",
      "Returned Qty",
      "Patient Name",
      "Age",
      "Patient Address",
      "Doctor Name",
      "Doctor Reg. No",
      "Prescription No",
      "Prescription Date",
      "Dispensed By",
    ];

    const body = rows.map((r, i) => [
      i + 1,
      r.dispensed_at,
      String(r.bill_no),
      r.product_name,
      r.drug_schedule,
      r.batch_no || "",
      r.expiry_date || "",
      r.qty_label ?? r.qty,
      r.returned_label ?? r.returned_qty,
      r.patient_name,
      r.patient_age ?? "",
      r.patient_address || "",
      r.doctor_name,
      r.doctor_reg_no || "",
      r.prescription_no || "",
      r.prescription_date || "",
      r.dispensed_by_name || "",
    ]);

    const sheet = XLSX.utils.aoa_to_sheet([
      [`Prescription Register - ${store.name || ""}`],
      [`Drug Licence: ${store.drug_licence_no || "-"}`],
      [
        `Pharmacist: ${store.pharmacist_name || "-"} ${store.pharmacist_reg_no ? `(Reg: ${store.pharmacist_reg_no})` : ""}`,
      ],
      [`Period: ${periodLabel}`],
      [],
      head,
      ...body,
    ]);

    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, sheet, "Register");
    XLSX.writeFile(wb, `Prescription_Register_${Date.now()}.xlsx`);
  };

  const exportToPDF = () => {
    if (!rows.length) return;

    const doc = new jsPDF("landscape");
    doc.setFontSize(15);
    doc.text(`Prescription Register - ${store.name || ""}`, 14, 14);
    doc.setFontSize(9);
    doc.text(`Drug Licence No: ${store.drug_licence_no || "-"}`, 14, 20);
    doc.text(
      `Pharmacist: ${store.pharmacist_name || "-"}${store.pharmacist_reg_no ? ` (Reg: ${store.pharmacist_reg_no})` : ""}`,
      14,
      25,
    );
    doc.text(
      `Period: ${periodLabel}   |   Generated: ${new Date().toLocaleString()}`,
      14,
      30,
    );

    autoTable(doc, {
      startY: 34,
      theme: "grid",
      styles: { fontSize: 8 },
      headStyles: { fillColor: [37, 99, 235] },
      head: [
        [
          "Sr",
          "Date",
          "Bill No",
          "Patient (Name, Age, Address)",
          "Prescriber (Name, Reg. No)",
          "Medicine",
          "Sch",
          "Batch",
          "Qty",
        ],
      ],
      body: rows.map((r, i) => [
        i + 1,
        r.dispensed_at,
        String(r.bill_no),
        `${r.patient_name}${r.patient_age ? `, ${r.patient_age}y` : ""}${r.patient_address ? `\n${r.patient_address}` : ""}`,
        `${r.doctor_name}${r.doctor_reg_no ? `\nReg: ${r.doctor_reg_no}` : ""}`,
        r.product_name,
        r.drug_schedule === "none" ? "Rx" : r.drug_schedule,
        r.batch_no || "-",
        r.returned_qty > 0
          ? `${r.qty_label ?? r.qty} (ret. ${r.returned_label ?? r.returned_qty})`
          : (r.qty_label ?? r.qty),
      ]),
    });

    doc.save(`Prescription_Register_${Date.now()}.pdf`);
  };

  const columns = [
    {
      name: "Bill",
      selector: (r) => r.dispensed_at,
      sortable: true,
      minWidth: "170px",
      cell: (r) => (
        <div style={{ padding: "4px 0" }}>
          <span className="rp-strong" style={{ whiteSpace: "nowrap" }}>{r.bill_no}</span>
          <span className="rp-sub">{r.dispensed_at}</span>
        </div>
      ),
    },
    {
      name: "Medicine",
      selector: (r) => r.product_name,
      sortable: true,
      grow: 2,
      minWidth: "200px",
      cell: (r) => (
        <div style={{ padding: "4px 0" }}>
          <span className="rp-strong">{r.product_name}</span>
          {r.salt_composition && <span className="rp-sub">{r.salt_composition}</span>}
        </div>
      ),
    },
    {
      name: "Sch",
      selector: (r) => r.drug_schedule,
      sortable: true,
      center: true,
      width: "80px",
      cell: (r) => <ScheduleBadge s={r.drug_schedule} />,
    },
    {
      name: "Batch / Exp",
      minWidth: "130px",
      cell: (r) => (
        <div style={{ padding: "4px 0" }}>
          <span>{r.batch_no || "-"}</span>
          {r.expiry_date && <span className="rp-sub">Exp {r.expiry_date}</span>}
        </div>
      ),
    },
    {
      name: "Qty",
      selector: (r) => Number(r.qty) || 0,
      sortable: true,
      right: true,
      minWidth: "120px",
      cell: (r) => (
        <div style={{ padding: "4px 0", textAlign: "right" }}>
          <span className="rp-num rp-strong">{r.qty_label ?? r.qty}</span>
          {r.returned_qty > 0 && (
            <span className="rp-sub rp-red">↩ {r.returned_label ?? r.returned_qty} returned</span>
          )}
        </div>
      ),
    },
    {
      name: "Patient",
      selector: (r) => r.patient_name,
      sortable: true,
      grow: 2,
      minWidth: "190px",
      cell: (r) => (
        <div style={{ padding: "4px 0" }}>
          <span className="rp-strong">
            {r.patient_name}
            {r.patient_age ? `, ${r.patient_age}y` : ""}
          </span>
          {r.patient_address && <span className="rp-sub">{r.patient_address}</span>}
        </div>
      ),
    },
    {
      name: "Doctor",
      selector: (r) => r.doctor_name,
      sortable: true,
      minWidth: "180px",
      cell: (r) => (
        <div style={{ padding: "4px 0" }}>
          <span className="rp-strong">{r.doctor_name}</span>
          {(r.doctor_reg_no || r.prescription_no) && (
            <span className="rp-sub">
              {r.doctor_reg_no ? `Reg ${r.doctor_reg_no}` : ""}
              {r.doctor_reg_no && r.prescription_no ? " · " : ""}
              {r.prescription_no ? `Rx ${r.prescription_no}` : ""}
            </span>
          )}
        </div>
      ),
    },
    {
      name: "Dispensed By",
      selector: (r) => r.dispensed_by_name || "-",
      minWidth: "130px",
      cell: (r) => <span className="rp-muted">{r.dispensed_by_name || "-"}</span>,
    },
  ];

  const storeLine = [
    store.drug_licence_no ? `Drug licence ${store.drug_licence_no}` : null,
    store.pharmacist_name
      ? `Pharmacist ${store.pharmacist_name}${store.pharmacist_reg_no ? ` (Reg ${store.pharmacist_reg_no})` : ""}`
      : null,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <Layout>
      <ReportShell>
        <ReportHeader
          title="Prescription Register"
          subtitle="Schedule H / H1 / X sales with patient and prescriber details"
          crumb="Prescription Register"
        />

        <FilterBar
          actions={
            <>
              <IconButton tone="gray" title="Reset filters" onClick={() => setFilters(defaultFilters)} disabled={loading}>
                <RotateCcw size={17} className={loading ? "animate-spin" : ""} />
              </IconButton>
              <ReportActions onExcel={exportToExcel} onPdf={exportToPDF} />
            </>
          }
        >
          <Field label="Date Range">
            <select value={filters.date_range} onChange={(e) => setFilters({ ...filters, date_range: e.target.value })}>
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
          <Field label="Schedule">
            <select value={filters.schedule} onChange={(e) => setFilters({ ...filters, schedule: e.target.value })}>
              <option value="all">All</option>
              <option value="H">Schedule H</option>
              <option value="H1">Schedule H1</option>
              <option value="X">Schedule X</option>
              <option value="none">Other Rx</option>
            </select>
          </Field>
          <Field label="Branch">
            <select value={filters.branch_id} onChange={(e) => setFilters({ ...filters, branch_id: e.target.value })}>
              <option value="">All Branches</option>
              {branches.map((b) => (
                <option key={b.id} value={b.id}>{b.name}</option>
              ))}
            </select>
          </Field>
        </FilterBar>

        <Kpis cols={4}>
          <Kpi title="Entries" value={num(summary.total_entries ?? 0)} tone="blue" />
          <Kpi title="Units dispensed" value={num(summary.total_qty ?? 0, 2).replace(/\.00$/, "")} tone="green" />
          <Kpi title="Unique patients" value={num(summary.unique_patients ?? 0)} tone="purple" />
          <Kpi title="H1 / X entries" value={num(summary.h1_entries ?? 0)} tone="red" />
        </Kpis>

        <Panel
          title="Register"
          meta={storeLine || `${rows.length} entries`}
          right={
            <SearchInput
              placeholder="Patient, doctor, medicine, batch, bill no..."
              value={filters.search}
              onChange={(e) => setFilters({ ...filters, search: e.target.value })}
            />
          }
        >
          <DataTable
            columns={columns}
            data={rows}
            progressPending={loading}
            progressComponent={<Loading text="Loading register..." />}
            pagination
            paginationPerPage={25}
            paginationRowsPerPageOptions={[25, 50, 100]}
            highlightOnHover
            noDataComponent={<Empty title="No prescription entries for this period" />}
            customStyles={rptTableStyles}
          />
        </Panel>
      </ReportShell>
    </Layout>
  );
}
