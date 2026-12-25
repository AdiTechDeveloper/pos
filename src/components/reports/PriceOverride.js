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
  Loading,
  Empty,
  inr,
  num,
  dateTimeText,
  rptTableStyles,
} from "./ReportUI";

const BASE_URL = process.env.REACT_APP_API_BASE_URL;

const PriceOverride = () => {
  const user_data = JSON.parse(localStorage.getItem("user_detail"));
  const today = new Date().toISOString().split("T")[0];
  const [products, setProducts] = useState([]);
  const [staffList, setStaffList] = useState([]);

  const [records, setRecords] = useState([]);
  const [filteredRecords, setFilteredRecords] = useState([]);
  const [totalLoss, setTotalLoss] = useState(0);
  const [loading, setLoading] = useState(false);

  const [filters, setFilters] = useState({
    from_date: today,
    to_date: today,
    product_id: "",
    overridden_by: "",
  });

  const [search, setSearch] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const perPage = 10;

  const exportToPDF = () => {
    const doc = new jsPDF();
    const data = getExportData();
    const tableColumn = ["Date", "Bill No", "Product", "Original", "Override", "Total Loss", "Done By", "Branch"];
    const tableRows = data.map(item => [
      item.Date,
      item["Bill No"],
      item.Product,
      item["Original Price"],
      item["Override Price"],
      item["Total Loss"],
      item["Done By"],
      item.Branch
    ]);

    autoTable(doc, {
      head: [tableColumn],
      body: tableRows
    });

    doc.save("price-override-report.pdf");
  };

  const fetchReport = useCallback(async () => {
    setLoading(true);
    try {
      const params = {};
      if (filters.from_date) params.from_date = filters.from_date;
      if (filters.to_date) params.to_date = filters.to_date;
      if (filters.product_id) params.product_id = filters.product_id;
      if (filters.overridden_by) params.overridden_by = filters.overridden_by;

      const response = await axios.get(`${BASE_URL}/api/price-override-report`, {
        headers: {
          Accept: "application/json",
          Authorization: `Bearer ${user_data?.token}`,
        },
        params,
      });

      if (response.data && response.data.status) {
        const data = response.data.data || [];
        setRecords(data);
        setFilteredRecords(data);
        setTotalLoss(response.data.total_loss || 0);
      }
    } catch (error) {
      console.error("Error fetching price override report:", error);
    } finally {
      setLoading(false);
    }
  }, [filters, user_data?.token]);

  useEffect(() => {
    fetchReport();
  }, [filters]);

  useEffect(() => {
    const text = search.toLowerCase();
    const result = records.filter((r) => {
      return (
        (r.product?.name?.toLowerCase() || "").includes(text) ||
        (r.bill?.bill_no?.toString() || "").includes(text) ||
        (r.overridden_by?.name?.toLowerCase() || "").includes(text)
      );
    });
    setFilteredRecords(result);
  }, [search, records]);

  const handleFilterChange = (e) => {
    setFilters((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const handleClearFilters = () => {
    const cleared = {
      from_date: today,
      to_date: today,
      product_id: "",
      overridden_by: "",
    };
    setFilters(cleared);
    setLoading(true);
    axios.get(`${BASE_URL}/api/price-override-report`, {
      headers: {
        Accept: "application/json",
        Authorization: `Bearer ${user_data?.token}`,
      },
      params: cleared,
    }).then((res) => {
      if (res.data && res.data.status) {
        const data = res.data.data || [];
        setRecords(data);
        setFilteredRecords(data);
        setTotalLoss(res.data.total_loss || 0);
      }
    }).catch(err => console.error(err)).finally(() => setLoading(false));
  };

  const fetchProducts = async () => {
    try {
      const response = await axios.get(`${BASE_URL}/api/products`, {
        headers: {
          Accept: "application/json",
          Authorization: `Bearer ${user_data?.token}`,
        },
      });

      setProducts(response.data.products || []);

    } catch (error) {
      console.error("Products Error:", error);
    }
  };

  useEffect(() => {
    fetchProducts();
  }, []);

  const fetchStaff = async () => {
    try {
      const response = await axios.get(`${BASE_URL}/api/staff`, {
        headers: {
          Accept: "application/json",
          Authorization: `Bearer ${user_data?.token}`,
        },
      });

      setStaffList(response.data.data || []);

    } catch (error) {
      console.error(
        "Staff Error:",
        error.response?.data || error.message
      );
    }
  };

  useEffect(() => {
    fetchStaff();
  }, []);

  const totalUnits = filteredRecords.reduce((t, r) => t + (Number(r.qty) || 0), 0);
  const staffCount = new Set(filteredRecords.map((r) => r.overridden_by?.id ?? r.overridden_by?.name).filter(Boolean)).size;

  const columns = [
    {
      name: "#",
      cell: (row, index) => <span className="rp-muted">{(currentPage - 1) * perPage + index + 1}</span>,
      width: "56px",
    },
    {
      name: "Date & Time",
      selector: (row) => row.created_at,
      sortable: true,
      width: "170px",
      cell: (row) => <span>{dateTimeText(row.created_at)}</span>,
    },
    {
      name: "Bill No",
      selector: (row) => row.bill?.bill_no,
      sortable: true,
      width: "170px",
      cell: (row) => <span className="rp-strong" style={{ whiteSpace: "nowrap" }}>{row.bill?.bill_no || "—"}</span>,
    },
    {
      name: "Product",
      selector: (row) => row.product?.name,
      sortable: true,
      grow: 2,
      minWidth: "200px",
      cell: (row) => (
        <div style={{ padding: "4px 0" }}>
          <span className="rp-strong">{row.product?.name || "—"}</span>
          {row.branch?.name && <span className="rp-sub">{row.branch.name}</span>}
        </div>
      ),
    },
    {
      name: "Original",
      selector: (row) => Number(row.original_price) || 0,
      sortable: true,
      right: true,
      width: "120px",
      cell: (row) => <span className="rp-num">{inr(row.original_price)}</span>,
    },
    {
      name: "Sold At",
      selector: (row) => Number(row.override_price) || 0,
      sortable: true,
      right: true,
      width: "120px",
      cell: (row) => <span className="rp-num rp-amber rp-strong">{inr(row.override_price)}</span>,
    },
    {
      name: "Less / Unit",
      selector: (row) => Number(row.difference) || 0,
      sortable: true,
      right: true,
      width: "120px",
      cell: (row) => <span className="rp-num rp-red">−{inr(row.difference)}</span>,
    },
    {
      name: "Qty",
      selector: (row) => Number(row.qty) || 0,
      sortable: true,
      right: true,
      width: "80px",
      cell: (row) => <span className="rp-num">{num(row.qty, 2).replace(/\.00$/, "")}</span>,
    },
    {
      name: "Total Loss",
      selector: (row) => Number(row.total_loss) || 0,
      sortable: true,
      right: true,
      width: "130px",
      cell: (row) => <Pill tone="red">−{inr(row.total_loss)}</Pill>,
    },
    {
      name: "Done By",
      selector: (row) => row.overridden_by?.name,
      sortable: true,
      width: "140px",
      cell: (row) => <Pill tone="gray">{row.overridden_by?.name || "—"}</Pill>,
    },
  ];

  const getExportData = () => {
    return filteredRecords.map((r) => ({
      Date: new Date(r.created_at).toLocaleDateString(),
      "Bill No": `\t${r.bill?.bill_no || "—"}`,
      Product: r.product?.name || "—",
      "Original Price": r.original_price,
      "Override Price": r.override_price,
      "Total Loss": r.total_loss,
      "Done By": r.overridden_by?.name || "—",
      Branch: r.branch?.name || "—"
    }));
  };
  const exportData = getExportData();

  return (
    <Layout>
      <ReportShell>
        <ReportHeader
          title="Price Override Report"
          subtitle="Every bill line sold below its set price, and who changed it"
          crumb="Price Override"
        />

        <FilterBar
          actions={
            <>
              <IconButton tone="blue" title="Refresh" onClick={fetchReport} disabled={loading}>
                <RefreshCw size={17} className={loading ? "animate-spin" : ""} />
              </IconButton>
              <IconButton tone="gray" title="Clear filters" onClick={handleClearFilters}>
                <RotateCcw size={17} />
              </IconButton>
              <CSVLink
                data={exportData}
                filename="price-override-report.csv"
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
          <Field label="Product">
            <select name="product_id" value={filters.product_id} onChange={handleFilterChange}>
              <option value="">All Products</option>
              {products.map((product) => (
                <option key={product.id} value={product.id}>{product.name}</option>
              ))}
            </select>
          </Field>
          <Field label="Staff">
            <select name="overridden_by" value={filters.overridden_by} onChange={handleFilterChange}>
              <option value="">All Staff</option>
              {staffList.map((staff) => (
                <option key={staff.id} value={staff.id}>{staff.name}</option>
              ))}
            </select>
          </Field>
        </FilterBar>

        <Kpis cols={4}>
          <Kpi title="Total loss" value={`−${inr(totalLoss)}`} tone="red" />
          <Kpi title="Overrides" value={num(filteredRecords.length)} tone="amber" />
          <Kpi title="Units affected" value={num(totalUnits, 2).replace(/\.00$/, "")} tone="slate" />
          <Kpi title="Staff involved" value={num(staffCount)} tone="purple" />
        </Kpis>

        <Panel
          title="Overrides"
          meta={`${filteredRecords.length} records`}
          right={
            <SearchInput
              placeholder="Search product, bill no, staff..."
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
            progressComponent={<Loading text="Loading overrides..." />}
            noDataComponent={<Empty title="No price overrides found" text="Nobody sold below the set price in this period." />}
            customStyles={rptTableStyles}
          />
        </Panel>
      </ReportShell>
    </Layout>
  );
};

export default PriceOverride;
