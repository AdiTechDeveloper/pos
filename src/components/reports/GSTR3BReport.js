import React, { useState, useEffect, useCallback } from "react";
import axios from "axios";
import Layout from "../layout";
import { useAppData } from "../../context/AppDataContext";
import {
  ReportShell,
  ReportHeader,
  FilterBar,
  Field,
  ReportActions,
  Panel,
  AmountRow,
  Loading,
  Empty,
  inr,
} from "./ReportUI";

const BASE_URL = process.env.REACT_APP_API_BASE_URL;

export default function GSTR3BReport() {
  const appData = useAppData();
  const user_detail_raw = JSON.parse(localStorage.getItem("user_detail"));
  const user_data = user_detail_raw;
  const token = user_detail_raw?.token;

  const [filters, setFilters] = useState({
    branch_id: "",
    start_date: (() => {
      const d = new Date();
      d.setDate(1);
      return d.toLocaleDateString("en-CA");
    })(),
    end_date: new Date().toLocaleDateString("en-CA"),
  });

  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(false);
  const [branchList, setBranchList] = useState([]);

  useEffect(() => {
    appData?.loadBranches();
  }, []);

  useEffect(() => {
    setBranchList(appData?.branches || []);
  }, [appData?.branches]);

  const handleFetch = useCallback(async () => {
    if (!filters.start_date || !filters.end_date) return;

    setLoading(true);
    try {
      const res = await axios.post(
        `${BASE_URL}/api/reports/gst/gstr3b-Summary`,
        filters,
        { headers: { Authorization: `Bearer ${token}` } },
      );
      setSummary(res.data.gstr3b);
    } catch (err) {
      console.error("GSTR3B API Error:", err);
    } finally {
      setLoading(false);
    }
  }, [filters, token]);

  useEffect(() => {
    handleFetch();
  }, [handleFetch]);

  // "total_gst" -> "Total GST"
  const labelOf = (key) =>
    key
      .replace(/_/g, " ")
      .replace(/\b(gst|cgst|sgst|igst|itc)\b/gi, (m) => m.toUpperCase())
      .replace(/\b\w/g, (c) => c.toUpperCase());

  const SummaryPanel = ({ title, hint, data, tone }) => {
    const entries = Object.entries(data || {});
    // Total rows go last and are shown bold
    const rows = [
      ...entries.filter(([k]) => !/total/i.test(k)),
      ...entries.filter(([k]) => /total/i.test(k)),
    ];

    return (
      <Panel
        title={<span className={`rp-${tone}`}>{title}</span>}
        meta={hint}
      >
        {rows.length === 0 ? (
          <Empty title="Nothing to show" />
        ) : (
          <div className="rp-rows">
            {rows.map(([key, value]) => {
              const n = parseFloat(value || 0);
              return (
                <AmountRow
                  key={key}
                  label={labelOf(key)}
                  value={inr(n)}
                  total={/total/i.test(key)}
                  valueClass={n < 0 ? "rp-red" : ""}
                />
              );
            })}
          </div>
        )}
      </Panel>
    );
  };

  return (
    <Layout>
      <ReportShell>
        <ReportHeader
          title="GSTR-3B Summary"
          subtitle="Tax on sales, input tax credit and the GST payable for the period"
          crumb="GSTR-3B"
        />

        <FilterBar
          actions={
            <ReportActions onRefresh={handleFetch} refreshing={loading} />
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

        {loading && !summary ? (
          <Loading text="Fetching GSTR-3B..." />
        ) : summary ? (
          <div className="rp-grid-2" style={{ opacity: loading ? 0.5 : 1 }}>
            <SummaryPanel
              title="Outward supplies (sales)"
              hint="Tax collected on sales"
              data={summary.outward_supplies}
              tone="strong"
            />
            <SummaryPanel
              title="Inward supplies (ITC)"
              hint="Tax paid on purchases"
              data={summary.inward_supplies}
              tone="strong"
            />
            <SummaryPanel
              title="Net tax payable"
              hint="Sales tax minus ITC"
              data={summary.net_tax_payable}
              tone="red"
            />
            <SummaryPanel
              title="ITC status"
              data={summary.itc_summary}
              tone="amber"
            />
          </div>
        ) : (
          <Empty card title="No data found for the selected period" />
        )}
      </ReportShell>
    </Layout>
  );
}
