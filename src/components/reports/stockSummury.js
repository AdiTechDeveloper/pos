import React, { useEffect, useState, useRef, useCallback } from "react";
import DataTable from "react-data-table-component";
import axios from "axios";
import { CSVLink } from "react-csv";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import Layout from "../layout";
import { useAppData } from "../../context/AppDataContext";
import {
  TrendingUp,
  TrendingDown,
  Minus,
  FileSpreadsheet,
  FileDown,
  TriangleAlert,
  Zap,
  Hourglass,
  ShieldCheck,
  LayersPlus,
} from "lucide-react";
import {
  ReportShell,
  ReportHeader,
  FilterBar,
  Field,
  ReportActions,
  IconButton,
  SearchInput,
  Panel,
  Pill,
  Loading,
  Empty,
  num,
  rptTableStyles,
} from "./ReportUI";

const StockSummury = () => {
  const BASE_URL = process.env.REACT_APP_API_BASE_URL;
  const [search, setSearch] = useState("");
  const [stockSummury, setStockSummury] = useState([]);
  const [filteredData, setFilteredData] = useState(stockSummury);
  const scanTimer = useRef(null);
  const user_data = JSON.parse(localStorage.getItem("user_detail"));
  const appData = useAppData();
  const branch = appData?.branches || [];
  const [loading, setLoading] = useState(false);
  const [paginationInfo, setPaginationInfo] = useState({
    currentPage: 1,
    lastPage: 1,
    totalRecords: 0,
    perPage: 20,
  });

  const formatStockData = (data) => {
    return data.map((row) => ({
      ...row,
      barcode: row.barcode ? `'${row.barcode}` : "",
      opening_stock: row.opening_stock || 0,
      closing_stock: row.closing_stock || 0,
    }));
  };

  const exportPDF = () => {
    const doc = new jsPDF();
    doc.text("Stock Summary Report", 14, 15);

    const tableBody = filteredData.map((row) => [
      row.id || "N/A",
      row.product_name || "N/A",
      row.purchased || 0,
      row.sold || 0,
      row.closing_stock || 0,
      row.health_status || "N/A",
    ]);

    autoTable(doc, {
      startY: 20,
      head: [
        ["ID", "Product Name", "Purchased", "Sold", "Closing Stock", "Status"],
      ],
      body: tableBody,
      theme: "grid",
      styles: { fontSize: 10 },
    });
    doc.save("stock_summary.pdf");
  };

  const [filters, setFilters] = useState({
    start_date: (() => {
      const d = new Date();
      d.setDate(1);
      return d.toLocaleDateString("en-CA");
    })(),
    end_date: new Date().toLocaleDateString("en-CA"),
    branch_id: "",
  });

  const fetchBrach = () => {
    appData?.loadBranches();
  };

  const TREND = {
    up: { label: "Rising", tone: "green", icon: <TrendingUp size={14} /> },
    down: { label: "Dropping", tone: "red", icon: <TrendingDown size={14} /> },
    new: { label: "New", tone: "blue", icon: <LayersPlus size={14} /> },
  };
  const HEALTH = {
    fast_moving: { label: "Fast moving", tone: "green", icon: <Zap size={14} /> },
    slow_moving: { label: "Slow moving", tone: "amber", icon: <Hourglass size={14} /> },
    normal: { label: "Healthy", tone: "blue", icon: <ShieldCheck size={14} /> },
  };
  const tag = ({ label, tone, icon }) => (
    <Pill tone={tone}>
      <span style={{ display: "inline-flex", alignItems: "center", gap: 5 }}>
        {icon}
        {label}
      </span>
    </Pill>
  );

  const columns = [
    {
      name: "Product",
      selector: (row) => row.product_name,
      sortable: true,
      grow: 2.5,
      minWidth: "240px",
      cell: (row) => (
        <div style={{ padding: "4px 0" }}>
          <span className="rp-strong">{row.product_name}</span>
          <span className="rp-sub">
            #{row.product_id}
            {row.barcode ? ` · ${row.barcode}` : ""}
          </span>
        </div>
      ),
    },
    {
      name: "Opening",
      selector: (row) => row.opening_stock,
      sortable: true,
      right: true,
      width: "110px",
      cell: (row) => <span className="rp-num">{num(row.opening_stock, 2).replace(/\.00$/, "")}</span>,
    },
    {
      name: "Purchased",
      selector: (row) => row.purchased,
      sortable: true,
      right: true,
      width: "135px",
      cell: (row) => <span className="rp-num" style={{ color: "#1d4ed8", fontWeight: 700 }}>+{row.purchased || 0}</span>,
    },
    {
      name: "Sold",
      selector: (row) => row.sold,
      sortable: true,
      right: true,
      width: "100px",
      cell: (row) => <span className="rp-num rp-amber">−{row.sold || 0}</span>,
    },
    {
      name: "Closing",
      selector: (row) => row.closing_stock,
      sortable: true,
      right: true,
      width: "115px",
      cell: (row) =>
        Number(row.closing_stock) < 10 ? (
          <Pill tone="red">{row.closing_stock}</Pill>
        ) : (
          <span className="rp-num rp-strong">{row.closing_stock}</span>
        ),
    },
    {
      name: "Sold %",
      selector: (row) => row.sales_percentage,
      sortable: true,
      width: "150px",
      cell: (row) => {
        const v = Math.max(0, Math.min(100, Number(row.sales_percentage) || 0));
        return (
          <div style={{ width: "100%" }}>
            <span className="rp-num rp-strong" style={{ fontSize: 13 }}>{v}%</span>
            <div className={`rp-bar ${v > 70 ? "tone-green" : "tone-blue"}`} style={{ marginTop: 5 }}>
              <i style={{ width: `${v}%` }} />
            </div>
          </div>
        );
      },
    },
    {
      name: "Trend",
      width: "130px",
      cell: (row) => tag(TREND[row.trend] || { label: "Stable", tone: "gray", icon: <Minus size={14} /> }),
    },
    {
      name: "Stock health",
      width: "150px",
      cell: (row) =>
        row.dead_stock
          ? tag({ label: "Dead stock", tone: "red", icon: <TriangleAlert size={14} /> })
          : tag(HEALTH[row.stock_health] || HEALTH.normal),
    },
  ];

  const fetchStockSummury = useCallback(
    async (currentPage = 1, requestedPerPage = paginationInfo.perPage) => {
      setLoading(true);
      try {
        const response = await axios.get(
          `${BASE_URL}/api/reports/stock-summary`,
          {
            params: {
              page: currentPage,
              per_page: requestedPerPage,
              start_date: filters.start_date,
              end_date: filters.end_date,
              branch_id: filters.branch_id,
              search: search.trim(),
            },
            headers: {
              Accept: "application/json",
              Authorization: `Bearer ${user_data.token}`,
            },
          },
        );

        const data = response.data.data || [];
        const pagination = response.data.pagination || {};

        setStockSummury(data);
        setFilteredData(data);

        setPaginationInfo({
          currentPage: pagination.current_page,
          lastPage: pagination.last_page,
          totalRecords: pagination.total,
          perPage: pagination.per_page || requestedPerPage,
        });
      } catch (error) {
        console.error("Error fetching stock summary:", error);
      } finally {
        setLoading(false);
      }
    },
    [filters, BASE_URL, user_data.token, search, paginationInfo.perPage],
  );

  const handleBarcodeSearch = (value) => {
    if (!value) {
      setFilteredData(filteredData);
      return;
    }

    const result = filteredData.filter((item) => {
      return (
        item.product_name?.toLowerCase().includes(value.toLowerCase()) ||
        item.product_id?.toString() === value ||
        item.barcode?.toString() === value
      );
    });

    setFilteredData(result);
  };

  const handleChange = (e) => {
    setSearch(e.target.value);
  };

  const handleKeyDown = (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
    }
  };

  useEffect(() => {
    fetchStockSummury();
    fetchBrach();
  }, [fetchStockSummury]);

  useEffect(() => {
    if (user_data.role === "admin") fetchBrach();
  }, []);

  const handleFilterChange = (e) => {
    const { name, value } = e.target;
    setFilters((prev) => ({ ...prev, [name]: value }));
  };

  return (
    <Layout>
      <ReportShell>
        <ReportHeader
          title="Stock Summary"
          subtitle="Opening, purchased, sold and closing stock for each product"
          crumb="Stock Summary"
        />

        <FilterBar
          actions={
            <ReportActions
              onRefresh={() => fetchStockSummury()}
              refreshing={loading}
            />
          }
        >
          <Field label="Start Date">
            <input
              type="date"
              name="start_date"
              value={filters.start_date}
              onChange={handleFilterChange}
            />
          </Field>
          <Field label="End Date">
            <input
              type="date"
              name="end_date"
              value={filters.end_date}
              onChange={handleFilterChange}
            />
          </Field>
          <Field label="Branch">
            <select
              value={filters.branch_id}
              onChange={(e) =>
                setFilters({ ...filters, branch_id: e.target.value })
              }
            >
              <option value="">All Branches</option>
              {branch.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </Field>
        </FilterBar>

        <Panel
          title="Products"
          right={
            <>
              <SearchInput
                placeholder="Scan or search product..."
                value={search}
                onChange={handleChange}
                onKeyDown={handleKeyDown}
                autoFocus
              />
              <CSVLink
                data={formatStockData(filteredData)}
                filename={"stock_summary.csv"}
                title="Export as CSV"
                className="rp-icon-btn is-green"
              >
                <FileSpreadsheet size={17} />
              </CSVLink>
              <IconButton tone="red" title="Export as PDF" onClick={exportPDF}>
                <FileDown size={17} />
              </IconButton>
            </>
          }
          meta={`${num(paginationInfo.totalRecords || 0)} products`}
        >
          <DataTable
            columns={columns}
            data={filteredData}
            progressPending={loading}
            progressComponent={<Loading text="Loading stock..." />}
            noDataComponent={<Empty title="No products found" />}
            pagination
            paginationServer
            paginationTotalRows={paginationInfo.totalRecords}
            paginationPerPage={paginationInfo.perPage}
            paginationDefaultPage={paginationInfo.currentPage}
            paginationRowsPerPageOptions={[10, 20, 50, 100]}
            onChangePage={(page) => fetchStockSummury(page)}
            onChangeRowsPerPage={(newPerPage) => {
              setPaginationInfo((prev) => ({
                ...prev,
                perPage: newPerPage,
                currentPage: 1,
              }));
              fetchStockSummury(1, newPerPage);
            }}
            highlightOnHover
            responsive
            customStyles={rptTableStyles}
          />
        </Panel>
      </ReportShell>
    </Layout>
  );
};

export default StockSummury;
