import React, { useEffect, useState } from "react";
import axios from "axios";
import DataTable from "react-data-table-component";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Cell,
} from "recharts";
import Layout from "../layout";
import { useAppData } from "../../context/AppDataContext";
import {
  ReportShell,
  ReportHeader,
  FilterBar,
  Field,
  Kpis,
  Kpi,
  Panel,
  Pill,
  Loading,
  Empty,
  inr,
  num,
  dateText,
  rptTableStyles,
} from "./ReportUI";

const BASE_URL = process.env.REACT_APP_API_BASE_URL;

const MONTH_LABELS = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
];

const rupee = (v) => inr(v, 0);

const CustomTooltip = ({ active, payload, label }) => {
  if (!active || !payload || !payload.length) return null;

  return (
    <div className="bg-white border border-gray-200 shadow-lg rounded-xl px-4 py-2.5 text-sm">
      <div className="font-semibold text-gray-800">{label}</div>
      <div className="text-blue-600 font-bold">
        {rupee(payload[0].value)}
      </div>
    </div>
  );
};

export default function SupplierTracking() {
  const user_data = JSON.parse(
    localStorage.getItem("user_detail")
  );

  const role = user_data?.user?.role;

  const adminStoreId =
    role === "admin"
      ? (user_data?.user?.store_id ?? null)
      : null;

  const managerBranchId =
    role === "manager"
      ? (
        user_data?.branch_id ??
        user_data?.user?.branch_id ??
        user_data?.user?.branch_ids?.[0] ??
        null
      )
      : null;

  const appData = useAppData();
  const branches = appData?.branches || [];

  const [selectedBranch, setSelectedBranch] = useState("");

  const [ranking, setRanking] = useState([]);
  const [rankingLoading, setRankingLoading] = useState(true);

  const [selectedSupplier, setSelectedSupplier] = useState(null);
  const [year, setYear] = useState(new Date().getFullYear());

  const [bills, setBills] = useState([]);
  const [detailLoading, setDetailLoading] = useState(false);

  const effectiveBranchId =
    role === "admin" && selectedBranch && selectedBranch !== "ALL"
      ? selectedBranch
      : role === "manager"
        ? managerBranchId
        : null;

  useEffect(() => {
    if (role === "admin") {
      appData?.loadBranches();
    }
  }, [role]);

  // Fetch all suppliers
  useEffect(() => {
    const fetchRanking = async () => {
      setRankingLoading(true);

      try {
        const res = await axios.get(
          `${BASE_URL}/api/supplier-tracking`,
          {
            headers: {
              Accept: "application/json",
              Authorization: `Bearer ${user_data?.token}`,
            },
            params: {
              branch_id: effectiveBranchId,
              store_id: adminStoreId,
            },
          }
        );

        setRanking(res.data?.suppliers || []);
      } catch (error) {
        console.error("SUPPLIER RANKING ERROR:", error);
        setRanking([]);
      } finally {
        setRankingLoading(false);
      }
    };

    fetchRanking();
  }, [effectiveBranchId, adminStoreId]);

  // Fetch selected supplier bills
  useEffect(() => {
    if (!selectedSupplier) return;

    const fetchSupplierYear = async () => {
      setDetailLoading(true);

      try {
        const res = await axios.get(
          `${BASE_URL}/api/supplier-tracking/${selectedSupplier.id}`,
          {
            headers: {
              Accept: "application/json",
              Authorization: `Bearer ${user_data?.token}`,
            },
            params: {
              year,
              branch_id: effectiveBranchId,
              store_id: adminStoreId,
            },
          }
        );

        console.log("SUPPLIER DETAIL RESPONSE:", res.data);

        const billRows =
          res.data?.purchase_history ??
          res.data?.bills ??
          [];

        setBills(
          Array.isArray(billRows) ? billRows : []
        );
      } catch (error) {
        console.error(
          "SUPPLIER DETAIL ERROR:",
          error.response?.data || error
        );

        setBills([]);
      } finally {
        setDetailLoading(false);
      }
    };

    fetchSupplierYear();
  }, [selectedSupplier, year, effectiveBranchId, adminStoreId]);

  // Bill payment calculations
  const getBillPaid = (bill) => {
    const total = Number(bill.total_amount || 0);

    if (
      bill.paid_amount !== undefined &&
      bill.paid_amount !== null
    ) {
      return Math.max(0, Number(bill.paid_amount) || 0);
    }

    if (
      bill.due_amount !== undefined &&
      bill.due_amount !== null
    ) {
      return Math.max(
        0,
        total - (Number(bill.due_amount) || 0)
      );
    }

    return 0;
  };

  const getBillDue = (bill) => {
    if (
      bill.due_amount !== undefined &&
      bill.due_amount !== null
    ) {
      return Math.max(0, Number(bill.due_amount) || 0);
    }

    const total = Number(bill.total_amount || 0);

    return Math.max(0, total - getBillPaid(bill));
  };

  const yearlyTotal = bills.reduce(
    (sum, bill) =>
      sum + (Number(bill.total_amount) || 0),
    0
  );

  // Sort suppliers by outstanding due when available,
  // otherwise by total purchase amount.
  const sortedSuppliers = [...ranking].sort(
    (a, b) =>
      Number(
        b.outstanding_due ??
        b.due_amount ??
        b.total_amount ??
        0
      ) -
      Number(
        a.outstanding_due ??
        a.due_amount ??
        a.total_amount ??
        0
      )
  );

  // Open the top supplier (highest due) once the list loads, so the
  // detail side is not empty.
  useEffect(() => {
    if (selectedSupplier || rankingLoading || ranking.length === 0) return;
    const top = sortedSuppliers[0];
    setSelectedSupplier({ id: top.supplier_id, name: top.supplier_name });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ranking, rankingLoading]);

  const totalBillAmount = bills.reduce(
    (sum, bill) =>
      sum + Number(bill.total_amount || 0),
    0
  );

  const totalPaidAmount = bills.reduce(
    (sum, bill) => sum + getBillPaid(bill),
    0
  );

  const totalDueAmount = bills.reduce(
    (sum, bill) => sum + getBillDue(bill),
    0
  );

  // Payment status for selected supplier
  const selectedSupplierPayment = bills.reduce(
    (totals, bill) => ({
      total:
        totals.total + Number(bill.total_amount || 0),
      paid:
        totals.paid + getBillPaid(bill),
      due:
        totals.due + getBillDue(bill),
    }),
    { total: 0, paid: 0, due: 0 }
  );

  const getSupplierPaymentStatus = (supplier) => {
    const paid = Number(supplier.total_paid || 0);
    const due = Number(supplier.outstanding_due || 0);

    if (due <= 0 && paid > 0) return "paid";
    if (paid > 0 && due > 0) return "partial";

    return "due";
  };




  const monthlyData = MONTH_LABELS.map((label, i) => {
    const total = bills
      .filter(
        (bill) =>
          new Date(bill.bill_date).getMonth() === i
      )
      .reduce(
        (sum, bill) =>
          sum + (Number(bill.total_amount) || 0),
        0
      );

    return { month: label, total };
  });

  const maxMonth = Math.max(
    ...monthlyData.map((item) => item.total),
    0
  );

  const PAY_STATUS = {
    paid: { label: "Paid", tone: "green" },
    partial: { label: "Partial", tone: "amber" },
    due: { label: "Pending", tone: "red" },
  };

  const SUPPLIER_STATUS_LABEL = {
    paid: "Fully paid",
    partial: "Part paid",
    due: "Unpaid",
  };

  const listTotals = ranking.reduce(
    (t, s) => ({
      purchased: t.purchased + (Number(s.total_amount) || 0),
      paid: t.paid + (Number(s.total_paid) || 0),
      due: t.due + (Number(s.outstanding_due) || 0),
    }),
    { purchased: 0, paid: 0, due: 0 },
  );

  const billColumns = [
    {
      name: "Bill",
      selector: (row) => row.bill_date,
      sortable: true,
      minWidth: "170px",
      cell: (row) => (
        <div style={{ padding: "4px 0" }}>
          <span className="rp-strong" style={{ whiteSpace: "nowrap" }}>{row.bill_no}</span>
          <span className="rp-sub">{dateText(row.bill_date)}</span>
        </div>
      ),
    },
    {
      name: "Taxable",
      selector: (row) => Number(row.taxable_value) || 0,
      sortable: true,
      right: true,
      cell: (row) => (
        <div style={{ padding: "4px 0", textAlign: "right" }}>
          <span className="rp-num">{inr(row.taxable_value)}</span>
          <span className="rp-sub" style={{ whiteSpace: "nowrap" }}>+ {inr(row.total_tax)} tax</span>
        </div>
      ),
    },
    {
      name: "Total",
      selector: (row) => Number(row.total_amount) || 0,
      sortable: true,
      right: true,
      cell: (row) => <span className="rp-num rp-strong">{inr(row.total_amount)}</span>,
    },
    {
      name: "Paid",
      selector: (row) => getBillPaid(row),
      sortable: true,
      right: true,
      minWidth: "140px",
      cell: (row) => {
        const total = Number(row.total_amount || 0);
        const paid = getBillPaid(row);
        const percentage = total > 0 ? Math.min(100, (paid / total) * 100) : 0;
        return (
          <div style={{ width: "100%", padding: "6px 0", textAlign: "right" }}>
            <span className="rp-num rp-green">{inr(paid)}</span>
            <div className="rp-bar" style={{ marginTop: 4, "--kc": "#16a34a" }}>
              <i style={{ width: `${percentage}%` }} />
            </div>
            <span className="rp-sub">{percentage.toFixed(0)}% paid</span>
          </div>
        );
      },
    },
    {
      name: "Due",
      selector: (row) => getBillDue(row),
      sortable: true,
      right: true,
      cell: (row) => {
        const due = getBillDue(row);
        return <span className={`rp-num ${due > 0 ? "rp-red" : "rp-muted"}`}>{inr(due)}</span>;
      },
    },
    {
      name: "Status",
      center: true,
      width: "120px",
      cell: (row) => {
        const due = getBillDue(row);
        const paid = getBillPaid(row);
        const status = due <= 0 ? PAY_STATUS.paid : paid > 0 ? PAY_STATUS.partial : PAY_STATUS.due;
        return <Pill tone={status.tone}>{status.label}</Pill>;
      },
    },
  ];

  return (
    <Layout>
      <ReportShell>
        <ReportHeader
          title="Supplier Tracking"
          subtitle="How much you buy from each supplier and what is still unpaid"
          crumb="Supplier Tracking"
        />

        {role === "admin" && (
          <FilterBar>
            <Field label="Branch">
              <select value={selectedBranch} onChange={(e) => setSelectedBranch(e.target.value)}>
                <option value="">All Branches</option>
                {branches.map((branch) => (
                  <option key={branch.id} value={branch.id}>{branch.name}</option>
                ))}
              </select>
            </Field>
          </FilterBar>
        )}

        <Kpis cols={4}>
          <Kpi title="Suppliers" value={num(ranking.length)} tone="slate" />
          <Kpi title="Total purchased" value={inr(listTotals.purchased)} tone="blue" />
          <Kpi title="Paid" value={inr(listTotals.paid)} tone="green" />
          <Kpi title="Outstanding" value={inr(listTotals.due)} tone="red" />
        </Kpis>

        <div className="rp-split">
          <Panel title="Suppliers" meta="Highest due first">
            {rankingLoading ? (
              <Loading text="Loading suppliers..." />
            ) : ranking.length === 0 ? (
              <Empty title="No purchase data yet" />
            ) : (
              <div className="rp-list">
                {sortedSuppliers.map((supplier) => {
                  const supplierId = supplier.supplier_id;
                  const supplierName = supplier.supplier_name;
                  const paymentStatus = getSupplierPaymentStatus(supplier);
                  const isSelected = selectedSupplier?.id === supplierId;
                  const due = Number(supplier.outstanding_due || 0);
                  return (
                    <button
                      type="button"
                      key={supplierId}
                      onClick={() => setSelectedSupplier({ id: supplierId, name: supplierName })}
                      className={`rp-list-item ${isSelected ? "is-active" : ""}`}
                    >
                      <div className="rp-list-top">
                        <span className="rp-list-name">{supplierName}</span>
                        <span className="rp-list-amt">{inr(supplier.total_amount, 0)}</span>
                      </div>
                      <div className="rp-list-meta">
                        <span>
                          {supplier.bill_count || 0} {Number(supplier.bill_count) === 1 ? "bill" : "bills"}
                          {due > 0 && <> · <span className="rp-red">Due {inr(due, 0)}</span></>}
                        </span>
                        <Pill tone={PAY_STATUS[paymentStatus].tone}>{SUPPLIER_STATUS_LABEL[paymentStatus]}</Pill>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </Panel>

          <div>
            {!selectedSupplier ? (
              <Empty
                card
                title="Pick a supplier"
                text="Select a supplier on the left to see their monthly purchases and bills."
              />
            ) : (
              <>
                <Panel
                  title={selectedSupplier.name}
                  meta={`${year} total ${inr(yearlyTotal)}`}
                  right={
                    <select
                      className="rp-input is-compact"
                      value={year}
                      onChange={(e) => setYear(Number(e.target.value))}
                    >
                      {Array.from({ length: 5 }).map((_, i) => {
                        const y = new Date().getFullYear() - i;
                        return (
                          <option key={y} value={y}>{y}</option>
                        );
                      })}
                    </select>
                  }
                  bodyPadding
                >
                  {detailLoading ? (
                    <Loading text="Loading purchases..." />
                  ) : (
                    <ResponsiveContainer width="100%" height={240}>
                      <BarChart data={monthlyData} margin={{ top: 4, right: 8, left: 0, bottom: 0 }}>
                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#eef2f6" />
                        <XAxis dataKey="month" tick={{ fontSize: 12, fill: "#64748b" }} axisLine={false} tickLine={false} />
                        <YAxis
                          tick={{ fontSize: 12, fill: "#64748b" }}
                          axisLine={false}
                          tickLine={false}
                          tickFormatter={(v) => (v >= 1000 ? `${Math.round(v / 1000)}k` : v)}
                        />
                        <Tooltip content={<CustomTooltip />} cursor={{ fill: "rgba(15,23,42,0.04)" }} />
                        <Bar dataKey="total" radius={[6, 6, 0, 0]}>
                          {monthlyData.map((entry, i) => (
                            <Cell key={i} fill={entry.total === maxMonth && maxMonth > 0 ? "#2563eb" : "#bfdbfe"} />
                          ))}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  )}
                </Panel>

                <Kpis cols={3}>
                  <Kpi title={`Billed in ${year}`} value={inr(totalBillAmount)} tone="blue" />
                  <Kpi title="Paid" value={inr(totalPaidAmount)} tone="green" />
                  <Kpi title="Still due" value={inr(totalDueAmount)} tone="red" />
                </Kpis>

                <Panel title={`Bills in ${year}`} meta={`${bills.length} bills`}>
                  <DataTable
                    columns={billColumns}
                    data={bills}
                    pagination
                    highlightOnHover
                    progressPending={detailLoading}
                    progressComponent={<Loading text="Loading bills..." />}
                    noDataComponent={<Empty title={`No bills from this supplier in ${year}`} />}
                    customStyles={rptTableStyles}
                  />
                </Panel>
              </>
            )}
          </div>
        </div>
      </ReportShell>
    </Layout>
  );
}
