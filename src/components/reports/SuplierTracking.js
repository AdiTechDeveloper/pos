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
import { Link } from "react-router-dom";
import { Building2, TrendingUp } from "lucide-react";
import Layout from "../layout";
import { useAppData } from "../../context/AppDataContext";

const BASE_URL = process.env.REACT_APP_API_BASE_URL;

const MONTH_LABELS = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
];

const rupee = (v) =>
  `₹${Number(v || 0).toLocaleString("en-IN")}`;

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

  const SUPPLIER_STATUS_COLORS = {
    paid: "#16a34a",
    partial: "#eab308",
    due: "#ef4444",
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
    paid: {
      label: "Paid",
      cls: "bg-emerald-50 text-emerald-700 border-emerald-200",
    },
    partial: {
      label: "Partial",
      cls: "bg-amber-50 text-amber-700 border-amber-200",
    },
    due: {
      label: "Pending",
      cls: "bg-rose-50 text-rose-700 border-rose-200",
    },
  };
  const billColumns = [
    {
      name: "Date",
      selector: (row) => row.bill_date,
      sortable: true,
      cell: (row) => (
        <span className="text-xl text-gray-700">
          {row.bill_date}
        </span>
      ),
    },
    {
      name: "Bill No",
      selector: (row) => row.bill_no,
      sortable: true,
      cell: (row) => (
        <span className="text-xl font-semibold text-gray-800">
          {row.bill_no}
        </span>
      ),
    },
    {
      name: "Taxable",
      selector: (row) => row.taxable_value,
      sortable: true,
      right: true,
      cell: (row) => (
        <span className="text-xl text-gray-700">
          {rupee(row.taxable_value)}
        </span>
      ),
    },
    {
      name: "Tax",
      selector: (row) => row.total_tax,
      sortable: true,
      right: true,
      cell: (row) => (
        <span className="text-xl text-gray-700">
          {rupee(row.total_tax)}
        </span>
      ),
    },
    {
      name: "Total",
      selector: (row) => row.total_amount,
      sortable: true,
      right: true,
      cell: (row) => (
        <span className="text-xl font-semibold text-gray-900">
          {rupee(row.total_amount)}
        </span>
      ),
    },
    {
      name: "Paid",
      selector: (row) => getBillPaid(row),
      sortable: true,
      right: true,
      cell: (row) => {
        const total = Number(row.total_amount || 0);
        const paid = getBillPaid(row);

        const percentage =
          total > 0
            ? Math.min(100, (paid / total) * 100)
            : 0;

        return (
          <div className="py-2 min-w-[110px]">
            <div className="text-xl font-semibold text-emerald-700">
              {rupee(paid)}
            </div>

            <div className="w-full bg-gray-100 rounded-full h-1.5 mt-1">
              <div
                className="bg-emerald-500 h-1.5 rounded-full"
                style={{ width: `${percentage}%` }}
              />
            </div>

            <div className="text-xs text-gray-400 mt-1">
              {percentage.toFixed(0)}% paid
            </div>
          </div>
        );
      },
    },
    {
      name: "Due",
      selector: (row) => getBillDue(row),
      sortable: true,
      right: true,
      cell: (row) => (
        <span className="text-xl text-gray-700">
          {rupee(getBillDue(row))}
        </span>
      ),
    },
    {
      name: "Status",
      center: true,
      cell: (row) => {
        const due = getBillDue(row);
        const paid = getBillPaid(row);

        const status =
          due <= 0
            ? PAY_STATUS.paid
            : paid > 0
              ? PAY_STATUS.partial
              : PAY_STATUS.due;

        return (
          <span
            className={`px-3 py-1 rounded-full text-xl font-medium border ${status.cls}`}
          >
            {status.label}
          </span>
        );
      },
    },
  ];

  return (
    <Layout>
      <div className="main-content-inner mb-8">
        <div className="main-content-wrap">

          {/* PAGE HEADER */}
          <div className="flex items-center justify-between mb-6 flex-wrap gap-3">
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: "12px",
              }}
            >
              <span
                style={{
                  width: "5px",
                  height: "34px",
                  borderRadius: "999px",
                  background:
                    "linear-gradient(180deg, #2f63f6, #1f49dd)",
                }}
              />

              <h3
                style={{
                  fontSize: "24px",
                  fontWeight: 800,
                  color: "#111827",
                  margin: 0,
                }}
              >
                Supplier Tracking
              </h3>
            </div>

            {role === "admin" && (
              <select
                value={selectedBranch}
                onChange={(e) =>
                  setSelectedBranch(e.target.value)
                }
                className="border border-black-800 rounded-lg px-3 py-2 text-xl"
                style={{ width: 200 }}
              >
                <option value="">All Branches</option>

                {branches.map((branch) => (
                  <option
                    key={branch.id}
                    value={branch.id}
                  >
                    {branch.name}
                  </option>
                ))}
              </select>
            )}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-[380px_1fr] gap-6">

            {/* LEFT: SUPPLIER LIST */}
            <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6">

              <h3 className="text-2xl font-bold text-gray-800 flex items-center gap-2 mb-1">
                <Building2
                  size={20}
                  className="text-blue-600"
                />
                All Suppliers
              </h3>

              <p className="text-2xl text-gray-400 mb-3">
                Supplier payment status
              </p>

              {/* PAYMENT STATUS LEGEND */}
              <div className="flex flex-wrap gap-3 text-xl text-gray-500 mb-3">
                <span className="flex items-center gap-1">
                  <span className="w-2.5 h-2.5 rounded-full bg-green-600" />
                  Paid
                </span>

                <span className="flex items-center gap-1">
                  <span className="w-2.5 h-2.5 rounded-full bg-yellow-500" />
                  Partial
                </span>

                <span className="flex items-center gap-1">
                  <span className="w-2.5 h-2.5 rounded-full bg-red-500" />
                  Unpaid
                </span>

                <span className="flex items-center gap-1">
                  <span className="w-2.5 h-2.5 rounded-full bg-gray-300" />
                  Payment data unavailable
                </span>
              </div>

              {rankingLoading ? (
                <div className="space-y-3">
                  {Array.from({ length: 5 }).map((_, i) => (
                    <div
                      key={i}
                      className="h-10 bg-gray-50 rounded animate-pulse"
                    />
                  ))}
                </div>
              ) : ranking.length === 0 ? (
                <p className="text-xl text-gray-400 py-6 text-center">
                  No purchase data yet.
                </p>
              ) : (
                <div className="divide-y divide-gray-50">
                  {sortedSuppliers.map((supplier) => {
                    const supplierId = supplier.supplier_id;
                    const supplierName = supplier.supplier_name;

                    const paymentStatus = getSupplierPaymentStatus(supplier);

                    const paymentColor = SUPPLIER_STATUS_COLORS[paymentStatus];

                    const isSelected = selectedSupplier?.id === supplierId;

                    return (
                      <button
                        key={supplierId}
                        onClick={() =>
                          setSelectedSupplier({
                            id: supplierId,
                            name: supplierName,
                          })
                        }
                        className={`w-full text-left py-3 px-2 rounded-lg transition-colors ${isSelected ? "bg-blue-50" : "hover:bg-gray-50"
                          }`}
                      >
                        <div className="flex items-center justify-between mb-1 gap-2">
                          <span className="text-2xl font-medium text-gray-800 truncate">
                            {supplierName}
                          </span>

                          <span className="text-xl font-bold text-gray-800">
                            {rupee(supplier.total_amount)}
                          </span>
                        </div>

                        {/* Always visible - NOT dependent on isSelected */}
                        <div className="w-full bg-gray-100 rounded-full h-1.5 mt-2">
                          <div
                            className="h-1.5 rounded-full"
                            style={{
                              width: "100%",
                              backgroundColor: paymentColor,
                            }}
                          />
                        </div>

                        <div className="text-xl text-gray-400 mt-1">
                          {supplier.bill_count || 0} bills · {
                            paymentStatus === "paid"
                              ? "Fully Paid"
                              : paymentStatus === "partial"
                                ? "Partial Payment"
                                : "Outstanding Due"
                          }
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* RIGHT: SELECTED SUPPLIER DETAIL */}
            <div className="flex flex-col gap-6">

              {!selectedSupplier ? (
                <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-10 text-xl text-center text-gray-400">
                  Select a supplier on the left to see their monthly totals and bills.
                </div>
              ) : (
                <>
                  {/* MONTHLY PURCHASE CHART */}
                  <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6">

                    <div className="flex items-center justify-between mb-4 flex-wrap gap-3">
                      <div>
                        <h3 className="text-xl font-bold text-gray-800">
                          {selectedSupplier.name}
                        </h3>

                        <p className="text-xl text-gray-400">
                          Monthly purchase total
                        </p>
                      </div>

                      <div className="flex items-center gap-3">
                        <select
                          value={year}
                          onChange={(e) =>
                            setYear(Number(e.target.value))
                          }
                          className="border border-gray-300 rounded-lg px-3 py-1.5 text-xl"
                        >
                          {Array.from({ length: 5 }).map((_, i) => {
                            const y =
                              new Date().getFullYear() - i;

                            return (
                              <option key={y} value={y}>
                                {y}
                              </option>
                            );
                          })}
                        </select>

                        <span className="flex items-center gap-1.5 text-xl font-semibold px-3 py-1.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                          <TrendingUp size={14} />
                          {year} Total: {rupee(yearlyTotal)}
                        </span>
                      </div>
                    </div>

                    {detailLoading ? (
                      <div className="h-64 bg-gray-50 rounded-xl animate-pulse" />
                    ) : (
                      <ResponsiveContainer
                        width="100%"
                        height={260}
                      >
                        <BarChart
                          data={monthlyData}
                          margin={{
                            top: 4,
                            right: 8,
                            left: 0,
                            bottom: 0,
                          }}
                        >
                          <CartesianGrid
                            strokeDasharray="3 3"
                            vertical={false}
                            stroke="#F1F3F6"
                          />

                          <XAxis
                            dataKey="month"
                            tick={{
                              fontSize: 12,
                              fill: "#6B7280",
                            }}
                            axisLine={false}
                            tickLine={false}
                          />

                          <YAxis
                            tick={{
                              fontSize: 12,
                              fill: "#6B7280",
                            }}
                            axisLine={false}
                            tickLine={false}
                          />

                          <Tooltip
                            content={<CustomTooltip />}
                            cursor={{
                              fill: "rgba(0,0,0,0.03)",
                            }}
                          />

                          <Bar
                            dataKey="total"
                            radius={[6, 6, 0, 0]}
                          >
                            {monthlyData.map((entry, i) => (
                              <Cell
                                key={i}
                                fill={
                                  entry.total === maxMonth &&
                                    maxMonth > 0
                                    ? "#2377FC"
                                    : "#BFDBFE"
                                }
                              />
                            ))}
                          </Bar>
                        </BarChart>
                      </ResponsiveContainer>
                    )}
                  </div>

                  {/* PURCHASE BILL TABLE */}
                  <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 mb-10">

                    <h3 className="text-xl font-bold text-gray-800 mb-4">
                      All Bills — {year}
                    </h3>

                    <DataTable
                      columns={billColumns}
                      data={bills}
                      pagination
                      highlightOnHover
                      responsive
                      progressPending={detailLoading}
                      noDataComponent={
                        <p className="text-xl text-gray-400 py-8">
                          No bills from this supplier in {year}.
                        </p>
                      }
                      customStyles={{
                        headCells: {
                          style: {
                            fontWeight: 600,
                            fontSize: "12px",
                            textTransform: "uppercase",
                            color: "#6B7280",
                            backgroundColor: "#F9FAFB",
                          },
                        },
                      }}
                    />

                    {/* PAYMENT SUMMARY */}
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4  border-t border-gray-100">

                      <div className="bg-blue-50 rounded-xl p-4">
                        <p className="text-2xl text-gray-500">
                          Total Bill Amount
                        </p>

                        <h3 className="text-2xl font-bold text-blue-700 mt-1">
                          {rupee(totalBillAmount)}
                        </h3>
                      </div>

                      <div className="bg-emerald-50 rounded-xl p-4">
                        <p className="text-2xl text-gray-500">
                          Total Paid
                        </p>

                        <h3 className="text-2xl font-bold text-emerald-700 mt-1">
                          {rupee(totalPaidAmount)}
                        </h3>
                      </div>

                      <div className="bg-rose-50 rounded-xl p-4">
                        <p className="text-2xl text-gray-500">
                          Total Outstanding Due
                        </p>

                        <h3 className="text-2xl font-bold text-rose-700 mt-1">
                          {rupee(totalDueAmount)}
                        </h3>
                      </div>

                    </div>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    </Layout>
  );
}