import React, { useCallback, useEffect, useMemo, useState } from "react";
import axios from "axios";
import DataTable from "react-data-table-component";
import { Link } from "react-router-dom";
import { toast } from "react-toastify";
import {
  MessageCircle,
  Clock,
  Send,
  Pencil,
  Trash2,
  Plus,
  RefreshCw,
  Users,
} from "lucide-react";
import Layout from "./layout";

const BASE_URL = process.env.REACT_APP_API_BASE_URL;

/* ───────────────────────── helpers ───────────────────────── */

const authHeaders = () => {
  const u = JSON.parse(localStorage.getItem("user_detail"));
  return { Accept: "application/json", Authorization: `Bearer ${u?.token}` };
};

const firstError = (e, fallback) => {
  const errs = e.response?.data?.errors;
  if (errs) {
    const first = Object.values(errs)[0];
    if (first && first[0]) return first[0];
  }
  return e.response?.data?.message || fallback;
};

const todayISO = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
    d.getDate(),
  ).padStart(2, "0")}`;
};

const fmtDate = (d) =>
  d
    ? new Date(d).toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      })
    : "-";

const fmtDateTime = (d) =>
  d
    ? new Date(d.replace(" ", "T")).toLocaleString("en-IN", {
        day: "2-digit",
        month: "short",
        hour: "2-digit",
        minute: "2-digit",
      })
    : "-";

const fmtNumber = (n) => {
  const s = String(n || "");
  return s.length === 12 && s.startsWith("91")
    ? `+91 ${s.slice(2, 7)} ${s.slice(7)}`
    : `+${s}`;
};

const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

const PILL = {
  good: "bg-emerald-50 text-emerald-700 border-emerald-200",
  warn: "bg-amber-50 text-amber-700 border-amber-200",
  bad: "bg-rose-50 text-rose-700 border-rose-200",
  info: "bg-blue-50 text-blue-700 border-blue-200",
  neutral: "bg-gray-50 text-gray-600 border-gray-200",
};

const Pill = ({ tone = "neutral", children }) => (
  <span
    className={`px-3 py-1 rounded-full text-xl font-medium border whitespace-nowrap ${PILL[tone]}`}
  >
    {children}
  </span>
);

const Txt = ({ children, strong, muted }) => (
  <span
    className={`text-xl ${
      strong ? "font-semibold text-gray-900" : muted ? "text-gray-400" : "text-gray-700"
    }`}
  >
    {children}
  </span>
);

const tableStyles = {
  headCells: {
    style: {
      fontWeight: 600,
      fontSize: "12px",
      textTransform: "uppercase",
      color: "#6B7280",
      backgroundColor: "#F9FAFB",
    },
  },
};

const Card = ({ title, subtitle, icon: Icon, right, children }) => (
  <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 mb-6">
    <div className="flex items-start justify-between flex-wrap gap-3 mb-4">
      <div className="flex items-center gap-3">
        {Icon && (
          <div
            style={{
              width: 38,
              height: 38,
              borderRadius: 12,
              background: "#EFF6FF",
              color: "#2563EB",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Icon size={18} />
          </div>
        )}
        <div>
          <h3 className="text-xl font-bold text-gray-800">{title}</h3>
          {subtitle && <p className="text-xl text-gray-400">{subtitle}</p>}
        </div>
      </div>
      {right}
    </div>
    {children}
  </div>
);

const Switch = ({ checked, onChange, disabled }) => (
  <button
    type="button"
    role="switch"
    aria-checked={checked}
    disabled={disabled}
    onClick={() => onChange(!checked)}
    style={{
      width: 44,
      height: 24,
      borderRadius: 999,
      border: "none",
      background: checked ? "#2f63f6" : "#D1D5DB",
      position: "relative",
      cursor: disabled ? "not-allowed" : "pointer",
      flexShrink: 0,
      transition: "background .15s",
    }}
  >
    <span
      style={{
        position: "absolute",
        top: 2,
        left: checked ? 22 : 2,
        width: 20,
        height: 20,
        borderRadius: 999,
        background: "#fff",
        transition: "left .15s",
        boxShadow: "0 1px 3px rgba(0,0,0,.25)",
      }}
    />
  </button>
);

const Check = ({ checked, onChange, label, hint }) => (
  <label
    className="flex items-start gap-2 cursor-pointer"
    style={{ userSelect: "none" }}
  >
    <input
      type="checkbox"
      checked={checked}
      onChange={(e) => onChange(e.target.checked)}
      style={{ width: 16, height: 16, marginTop: 3 }}
    />
    <span>
      <span className="text-xl text-gray-700">{label}</span>
      {hint && <span className="block text-xl text-gray-400">{hint}</span>}
    </span>
  </label>
);

const inputCls =
  "border border-gray-300 rounded-lg px-3 py-2 text-xl bg-white w-full";

/* *bold* and _italic_ like WhatsApp shows them */
const renderWhatsApp = (text) =>
  String(text || "")
    .split("\n")
    .map((line, i) => (
      <div key={i} style={{ minHeight: line ? undefined : 8 }}>
        {line.split(/(\*[^*]+\*|_[^_]+_)/g).map((part, j) => {
          if (/^\*[^*]+\*$/.test(part)) return <b key={j}>{part.slice(1, -1)}</b>;
          if (/^_[^_]+_$/.test(part)) return <i key={j}>{part.slice(1, -1)}</i>;
          return <span key={j}>{part}</span>;
        })}
      </div>
    ));

const Bubble = ({ text }) => (
  <div
    style={{
      background: "#E5DDD5",
      borderRadius: 14,
      padding: 14,
    }}
  >
    <div
      style={{
        background: "#DCF8C6",
        borderRadius: "10px 10px 2px 10px",
        padding: "10px 12px",
        fontSize: 14,
        lineHeight: 1.5,
        color: "#111827",
        maxWidth: 420,
        marginLeft: "auto",
        boxShadow: "0 1px 1px rgba(0,0,0,.12)",
        wordBreak: "break-word",
      }}
    >
      {renderWhatsApp(text)}
    </div>
  </div>
);

const LogDetails = ({ data: l }) => (
  <div style={{ padding: 16, background: "#F9FAFB" }}>
    {l.message ? (
      <Bubble text={l.message} />
    ) : (
      <Txt muted>No message was prepared for this entry.</Txt>
    )}
  </div>
);

const EMPTY_RECIPIENT = {
  name: "",
  whatsapp_number: "",
  branch_id: "",
  can_see_profit: true,
};

/* ───────────────────────── page ───────────────────────── */

export default function DailyReportSettings() {
  const user_data = JSON.parse(localStorage.getItem("user_detail"));
  const role = user_data?.user?.role;

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [data, setData] = useState(null);
  const [form, setForm] = useState(null);

  const [recForm, setRecForm] = useState(EMPTY_RECIPIENT);
  const [editingId, setEditingId] = useState(null);
  const [recBusy, setRecBusy] = useState(false);
  const [sendingId, setSendingId] = useState(null);

  const [previewDate, setPreviewDate] = useState(todayISO());
  const [previewBranch, setPreviewBranch] = useState("");
  const [previewProfit, setPreviewProfit] = useState(true);
  const [preview, setPreview] = useState(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);

  const [logs, setLogs] = useState([]);
  const [logTotal, setLogTotal] = useState(0);
  const [logPage, setLogPage] = useState(1);
  const [logStatus, setLogStatus] = useState("");
  const [logLoading, setLogLoading] = useState(false);

  const live = !!data?.provider?.live;

  /* ───── load ───── */
  const loadAll = useCallback(async () => {
    try {
      const res = await axios.get(`${BASE_URL}/api/daily-report`, {
        headers: authHeaders(),
      });
      setData(res.data);
      setForm(res.data.settings);
    } catch (e) {
      toast.error(firstError(e, "Failed to load daily report settings"));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const loadLogs = useCallback(async () => {
    setLogLoading(true);
    try {
      const res = await axios.get(`${BASE_URL}/api/daily-report/logs`, {
        headers: authHeaders(),
        params: { page: logPage, ...(logStatus ? { status: logStatus } : {}) },
      });
      setLogs(res.data.logs.data || []);
      setLogTotal(res.data.logs.total || 0);
    } catch (e) {
      toast.error(firstError(e, "Failed to load delivery log"));
    } finally {
      setLogLoading(false);
    }
  }, [logPage, logStatus]);

  useEffect(() => {
    loadLogs();
  }, [loadLogs]);

  useEffect(() => {
    if (!data) return;
    const run = async () => {
      setPreviewLoading(true);
      try {
        const res = await axios.get(`${BASE_URL}/api/daily-report/preview`, {
          headers: authHeaders(),
          params: {
            date: previewDate,
            can_see_profit: previewProfit ? 1 : 0,
            ...(previewBranch ? { branch_id: previewBranch } : {}),
          },
        });
        setPreview(res.data);
      } catch (e) {
        setPreview(null);
        toast.error(firstError(e, "Failed to build the preview"));
      } finally {
        setPreviewLoading(false);
      }
    };
    run();
    // eslint-disable-next-line
  }, [data?.settings, previewDate, previewBranch, previewProfit, refreshKey]);

  const dirty = useMemo(
    () => !!data && !!form && JSON.stringify(data.settings) !== JSON.stringify(form),
    [data, form],
  );

  const set = (key, value) => setForm((f) => ({ ...f, [key]: value }));

  const toggleDay = (d) =>
    setForm((f) => {
      const has = f.send_days.includes(d);
      if (has && f.send_days.length === 1) return f; // keep at least one day
      return {
        ...f,
        send_days: has
          ? f.send_days.filter((x) => x !== d)
          : [...f.send_days, d].sort(),
      };
    });

  /* ───── save settings ───── */
  const save = async () => {
    setSaving(true);
    try {
      const res = await axios.put(
        `${BASE_URL}/api/daily-report/settings`,
        form,
        { headers: authHeaders() },
      );
      toast.success(res.data.message || "Saved");
      setData((d) => ({ ...d, settings: res.data.settings }));
      setForm(res.data.settings);
    } catch (e) {
      toast.error(firstError(e, "Could not save settings"));
    } finally {
      setSaving(false);
    }
  };

  /* ───── recipients ───── */
  const resetRecipient = () => {
    setRecForm(EMPTY_RECIPIENT);
    setEditingId(null);
  };

  const submitRecipient = async () => {
    if (!recForm.name.trim()) return toast.error("Enter the person's name.");
    if (!recForm.whatsapp_number.trim())
      return toast.error("Enter the WhatsApp number.");

    setRecBusy(true);
    const body = {
      name: recForm.name.trim(),
      whatsapp_number: recForm.whatsapp_number.trim(),
      branch_id: recForm.branch_id || null,
      can_see_profit: recForm.can_see_profit,
    };

    try {
      const res = editingId
        ? await axios.put(
            `${BASE_URL}/api/daily-report/recipients/${editingId}`,
            body,
            { headers: authHeaders() },
          )
        : await axios.post(`${BASE_URL}/api/daily-report/recipients`, body, {
            headers: authHeaders(),
          });
      toast.success(res.data.message);
      resetRecipient();
      await loadAll();
    } catch (e) {
      toast.error(firstError(e, "Could not save the number"));
    } finally {
      setRecBusy(false);
    }
  };

  const editRecipient = (r) => {
    setEditingId(r.id);
    setRecForm({
      name: r.name,
      whatsapp_number: r.whatsapp_number,
      branch_id: r.branch_id || "",
      can_see_profit: r.can_see_profit,
    });
    window.scrollTo({ top: document.body.scrollHeight / 3, behavior: "smooth" });
  };

  const toggleRecipient = async (r) => {
    try {
      await axios.put(
        `${BASE_URL}/api/daily-report/recipients/${r.id}`,
        {
          name: r.name,
          whatsapp_number: r.whatsapp_number,
          branch_id: r.branch_id || null,
          can_see_profit: r.can_see_profit,
          is_active: !r.is_active,
        },
        { headers: authHeaders() },
      );
      await loadAll();
    } catch (e) {
      toast.error(firstError(e, "Could not update"));
    }
  };

  const removeRecipient = async (r) => {
    if (!window.confirm(`Remove ${r.name} (${fmtNumber(r.whatsapp_number)})?`))
      return;
    try {
      const res = await axios.delete(
        `${BASE_URL}/api/daily-report/recipients/${r.id}`,
        { headers: authHeaders() },
      );
      toast.success(res.data.message);
      if (editingId === r.id) resetRecipient();
      await loadAll();
    } catch (e) {
      toast.error(firstError(e, "Could not remove"));
    }
  };

  const sendNow = async (r) => {
    setSendingId(r.id);
    try {
      const res = await axios.post(
        `${BASE_URL}/api/daily-report/send-now`,
        { recipient_id: r.id, date: previewDate },
        { headers: authHeaders() },
      );
      if (res.data.status) {
        res.data.simulated
          ? toast.info(res.data.message)
          : toast.success(res.data.message);
      } else {
        toast.error(res.data.message);
      }
      setLogPage(1);
      loadLogs();
    } catch (e) {
      toast.error(firstError(e, "Could not send"));
    } finally {
      setSendingId(null);
    }
  };

  const retryLog = async (log) => {
    try {
      const res = await axios.post(
        `${BASE_URL}/api/daily-report/logs/${log.id}/retry`,
        {},
        { headers: authHeaders() },
      );
      res.data.status
        ? res.data.simulated
          ? toast.info(res.data.message)
          : toast.success(res.data.message)
        : toast.error(res.data.message);
      loadLogs();
    } catch (e) {
      toast.error(firstError(e, "Could not retry"));
    }
  };

  /* ───── tables ───── */
  const recipientColumns = [
    {
      name: "Name",
      selector: (r) => r.name,
      sortable: true,
      wrap: true,
      cell: (r) => <Txt strong>{r.name}</Txt>,
    },
    {
      name: "WhatsApp Number",
      selector: (r) => r.whatsapp_number,
      cell: (r) => <Txt>{fmtNumber(r.whatsapp_number)}</Txt>,
    },
    {
      name: "Receives",
      wrap: true,
      cell: (r) =>
        r.branch_id ? (
          <Pill tone="info">{r.branch_name} only</Pill>
        ) : (
          <Pill tone="neutral">All branches</Pill>
        ),
    },
    {
      name: "Profit",
      width: "110px",
      cell: (r) =>
        r.can_see_profit ? (
          <Pill tone="good">Shown</Pill>
        ) : (
          <Pill tone="warn">Hidden</Pill>
        ),
    },
    {
      name: "Active",
      width: "90px",
      center: true,
      cell: (r) => (
        <Switch checked={r.is_active} onChange={() => toggleRecipient(r)} />
      ),
    },
    {
      name: "Actions",
      width: "170px",
      cell: (r) => (
        <div className="flex items-center gap-2">
          <button
            type="button"
            title="Send the report to this number now"
            onClick={() => sendNow(r)}
            disabled={sendingId === r.id}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xl font-semibold text-white"
            style={{
              background: sendingId === r.id ? "#94A3B8" : "#2f63f6",
              border: "none",
              cursor: "pointer",
              whiteSpace: "nowrap",
            }}
          >
            <Send size={14} /> {sendingId === r.id ? "..." : "Send now"}
          </button>
          <button
            type="button"
            title="Edit"
            onClick={() => editRecipient(r)}
            style={{ border: "none", background: "transparent", cursor: "pointer", color: "#4B5563" }}
          >
            <Pencil size={16} />
          </button>
          <button
            type="button"
            title="Remove"
            onClick={() => removeRecipient(r)}
            style={{ border: "none", background: "transparent", cursor: "pointer", color: "#E11D48" }}
          >
            <Trash2 size={16} />
          </button>
        </div>
      ),
    },
  ];

  const statusPill = (l) => {
    if (l.status === "sent")
      return l.provider === "log" ? (
        <Pill tone="info">Simulated</Pill>
      ) : (
        <Pill tone="good">Sent</Pill>
      );
    if (l.status === "failed") return <Pill tone="bad">Failed</Pill>;
    if (l.status === "skipped") return <Pill tone="neutral">Skipped</Pill>;
    return <Pill tone="warn">Pending</Pill>;
  };

  const logColumns = [
    {
      name: "Report Date",
      cell: (l) => <Txt strong>{fmtDate(l.report_date)}</Txt>,
      width: "140px",
    },
    {
      name: "Recipient",
      grow: 1.5,
      wrap: true,
      cell: (l) => (
        <div>
          <Txt strong>{l.recipient_name || "-"}</Txt>
          <div>
            <Txt muted>{fmtNumber(l.whatsapp_number)}</Txt>
          </div>
        </div>
      ),
    },
    { name: "Status", width: "130px", cell: (l) => statusPill(l) },
    {
      name: "Type",
      width: "110px",
      cell: (l) => (
        <Txt>{l.trigger === "auto" ? "Automatic" : "Manual"}</Txt>
      ),
    },
    {
      name: "Time",
      width: "150px",
      cell: (l) => <Txt>{fmtDateTime(l.sent_at || l.created_at)}</Txt>,
    },
    {
      name: "Details",
      grow: 2,
      wrap: true,
      cell: (l) =>
        l.error ? (
          <span className="text-xl" style={{ color: l.status === "failed" ? "#E11D48" : "#6B7280" }}>
            {l.error}
          </span>
        ) : (
          <Txt muted>Click the row to see the message</Txt>
        ),
    },
    {
      name: "",
      width: "100px",
      cell: (l) =>
        l.status === "failed" ? (
          <button
            type="button"
            onClick={() => retryLog(l)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xl font-semibold border border-gray-300 bg-white text-gray-700"
            style={{ cursor: "pointer" }}
          >
            <RefreshCw size={13} /> Retry
          </button>
        ) : null,
    },
  ];

  /* ───── render ───── */
  if (role !== "admin") {
    return (
      <Layout>
        <div className="main-content-inner">
          <div className="main-content-wrap">
            <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-10 text-xl text-center text-gray-500">
              Only the store admin can manage the daily WhatsApp report.
            </div>
          </div>
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      <div className="main-content-inner">
        <div className="main-content-wrap">
          {/* Header */}
          <div className="flex items-center flex-wrap justify-between gap20 mb-27">
            <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
              <span
                style={{
                  width: "5px",
                  height: "34px",
                  borderRadius: "999px",
                  background: "linear-gradient(180deg, #2f63f6, #1f49dd)",
                  display: "inline-block",
                }}
              />
              <div>
                <h3
                  style={{
                    fontSize: "24px",
                    fontWeight: 800,
                    color: "#111827",
                    margin: 0,
                    lineHeight: 1.2,
                  }}
                >
                  Daily WhatsApp Report
                </h3>
                <p style={{ fontSize: "13px", color: "#6b7280", margin: "2px 0 0 0" }}>
                  Get the day's sales on WhatsApp the moment your shop closes
                </p>
              </div>
            </div>
            <ul className="breadcrumbs flex items-center flex-wrap justify-start gap10">
              <li>
                <Link to="/">
                  <div className="text-tiny">Dashboard</div>
                </Link>
              </li>
              <li>
                <i className="icon-chevron-right"></i>
              </li>
              <li>
                <div className="text-tiny">Daily WhatsApp Report</div>
              </li>
            </ul>
          </div>

          {loading || !form ? (
            <div className="h-64 bg-gray-50 rounded-xl animate-pulse" />
          ) : (
            <>
              {!live && (
                <div
                  className="flex items-start gap-3 mb-6"
                  style={{
                    background: "#FFFBEB",
                    border: "1px solid #FDE68A",
                    borderRadius: 14,
                    padding: "12px 16px",
                  }}
                >
                  <MessageCircle size={18} style={{ color: "#D97706", marginTop: 2, flexShrink: 0 }} />
                  <span className="text-xl text-amber-700">
                    WhatsApp delivery is not switched on yet. Your reports are
                    prepared and kept in the delivery log below, but nothing is
                    sent to your phone until the WhatsApp connection is
                    activated.
                  </span>
                </div>
              )}

              <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
                {/* Settings */}
                <div>
                  <Card
                    title="When and what to send"
                    subtitle="Report goes out automatically every day"
                    icon={Clock}
                    right={
                      <div className="flex items-center gap-2">
                        <span className="text-xl font-semibold text-gray-700">
                          {form.is_enabled ? "On" : "Off"}
                        </span>
                        <Switch
                          checked={form.is_enabled}
                          onChange={(v) => set("is_enabled", v)}
                        />
                      </div>
                    }
                  >
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="text-xl text-gray-500">Shop closing time</label>
                        <input
                          type="time"
                          value={form.closing_time}
                          onChange={(e) => set("closing_time", e.target.value)}
                          className={`mt-1 ${inputCls}`}
                        />
                      </div>
                      <div>
                        <label className="text-xl text-gray-500">
                          Send after closing (minutes)
                        </label>
                        <input
                          type="number"
                          min="0"
                          max="120"
                          value={form.send_delay_minutes}
                          onChange={(e) =>
                            set(
                              "send_delay_minutes",
                              Math.max(0, Math.min(120, parseInt(e.target.value || "0", 10) || 0)),
                            )
                          }
                          className={`mt-1 ${inputCls}`}
                        />
                      </div>
                    </div>
                    <p className="text-xl text-gray-400 mt-2">
                      The report is sent at the closing time (plus the minutes
                      above, if any). Bills made after that are not included.
                    </p>

                    <div className="mt-4">
                      <div className="text-xl text-gray-500 mb-2">Send on these days</div>
                      <div className="flex gap-2 flex-wrap">
                        {DAYS.map((d, i) => {
                          const on = form.send_days.includes(i);
                          return (
                            <button
                              key={d}
                              type="button"
                              onClick={() => toggleDay(i)}
                              className="px-4 py-1.5 rounded-full text-xl font-medium border"
                              style={{
                                background: on ? "#2f63f6" : "#fff",
                                color: on ? "#fff" : "#374151",
                                borderColor: on ? "#2f63f6" : "#D1D5DB",
                                cursor: "pointer",
                              }}
                            >
                              {d}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-4">
                      <div>
                        <label className="text-xl text-gray-500">Message language</label>
                        <select
                          value={form.language}
                          onChange={(e) => set("language", e.target.value)}
                          className={`mt-1 ${inputCls}`}
                        >
                          <option value="en">English</option>
                          <option value="hinglish">Hinglish</option>
                        </select>
                      </div>
                      <div className="flex items-end">
                        <Check
                          checked={form.skip_if_no_sales}
                          onChange={(v) => set("skip_if_no_sales", v)}
                          label="Skip days with no sales"
                        />
                      </div>
                    </div>

                    <div className="mt-5">
                      <div className="text-xl text-gray-500 mb-2">Include in the report</div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <Check checked={form.show_profit} onChange={(v) => set("show_profit", v)} label="Profit" hint="Can be hidden per person below" />
                        <Check checked={form.show_payments} onChange={(v) => set("show_payments", v)} label="Cash / online collection" />
                        <Check checked={form.show_returns} onChange={(v) => set("show_returns", v)} label="Sales returns" />
                        <Check checked={form.show_expenses} onChange={(v) => set("show_expenses", v)} label="Expenses" />
                        <Check checked={form.show_dues} onChange={(v) => set("show_dues", v)} label="Credit given (udhaar)" />
                        <Check checked={form.show_branch_breakdown} onChange={(v) => set("show_branch_breakdown", v)} label="Branch-wise sales" />
                        <div>
                          <Check checked={form.show_top_products} onChange={(v) => set("show_top_products", v)} label="Top selling products" />
                          {form.show_top_products && (
                            <select
                              value={form.top_products_count}
                              onChange={(e) => set("top_products_count", parseInt(e.target.value, 10))}
                              className="border border-gray-300 rounded-lg px-2 py-1 text-xl bg-white mt-2"
                            >
                              {[3, 5, 7, 10].map((n) => (
                                <option key={n} value={n}>
                                  Top {n}
                                </option>
                              ))}
                            </select>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-3 flex-wrap mt-6">
                      <span className="text-xl" style={{ color: dirty ? "#D97706" : "#9CA3AF" }}>
                        {dirty ? "You have unsaved changes" : "All changes saved"}
                      </span>
                      <button
                        type="button"
                        onClick={save}
                        disabled={!dirty || saving}
                        className="px-6 py-2.5 rounded-xl text-xl font-bold text-white"
                        style={{
                          background: !dirty || saving ? "#94A3B8" : "#2f63f6",
                          border: "none",
                          cursor: !dirty || saving ? "not-allowed" : "pointer",
                        }}
                      >
                        {saving ? "Saving..." : "Save settings"}
                      </button>
                    </div>

                    {form.is_enabled && data.recipients.filter((r) => r.is_active).length === 0 && (
                      <p className="text-xl mt-3" style={{ color: "#D97706" }}>
                        The report is on, but no active WhatsApp number is added
                        yet. Add one below.
                      </p>
                    )}
                  </Card>
                </div>

                {/* Preview */}
                <div>
                  <Card
                    title="Message preview"
                    subtitle="Exactly how the report will look on WhatsApp"
                    icon={MessageCircle}
                    right={
                      <button
                        type="button"
                        onClick={() => setRefreshKey((k) => k + 1)}
                        className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xl font-semibold border border-gray-300 bg-white text-gray-700"
                        style={{ cursor: "pointer" }}
                      >
                        <RefreshCw size={14} /> Refresh
                      </button>
                    }
                  >
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-3">
                      <div>
                        <label className="text-xl text-gray-500">Date</label>
                        <input
                          type="date"
                          max={todayISO()}
                          value={previewDate}
                          onChange={(e) => setPreviewDate(e.target.value)}
                          className={`mt-1 ${inputCls}`}
                        />
                      </div>
                      <div>
                        <label className="text-xl text-gray-500">Report for</label>
                        <select
                          value={previewBranch}
                          onChange={(e) => setPreviewBranch(e.target.value)}
                          className={`mt-1 ${inputCls}`}
                        >
                          <option value="">All branches</option>
                          {data.branches.map((b) => (
                            <option key={b.id} value={b.id}>
                              {b.name}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                    <Check
                      checked={previewProfit}
                      onChange={setPreviewProfit}
                      label="Show as a person who can see profit"
                    />

                    <div className="mt-4">
                      {previewLoading && !preview ? (
                        <div className="h-48 bg-gray-50 rounded-xl animate-pulse" />
                      ) : preview ? (
                        <Bubble text={preview.text} />
                      ) : (
                        <Txt muted>Preview is not available.</Txt>
                      )}
                    </div>
                    <p className="text-xl text-gray-400 mt-3">
                      The preview uses your saved settings. Save first to see
                      your changes here.
                    </p>
                  </Card>
                </div>
              </div>

              {/* Recipients */}
              <Card
                title="Who gets the report"
                subtitle="Add the owner and anyone else who should receive it"
                icon={Users}
              >
                <div
                  className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end mb-4"
                  style={{
                    background: "#F9FAFB",
                    border: "1px solid #F1F3F6",
                    borderRadius: 14,
                    padding: 14,
                  }}
                >
                  <div className="md:col-span-3">
                    <label className="text-xl text-gray-500">Name</label>
                    <input
                      type="text"
                      maxLength={100}
                      value={recForm.name}
                      onChange={(e) => setRecForm({ ...recForm, name: e.target.value })}
                      placeholder="e.g. Owner"
                      className={`mt-1 ${inputCls}`}
                    />
                  </div>
                  <div className="md:col-span-3">
                    <label className="text-xl text-gray-500">WhatsApp number</label>
                    <input
                      type="tel"
                      maxLength={16}
                      value={recForm.whatsapp_number}
                      onChange={(e) =>
                        setRecForm({
                          ...recForm,
                          whatsapp_number: e.target.value.replace(/[^0-9+ ]/g, ""),
                        })
                      }
                      placeholder="98765 01002"
                      className={`mt-1 ${inputCls}`}
                    />
                  </div>
                  <div className="md:col-span-2">
                    <label className="text-xl text-gray-500">Receives</label>
                    <select
                      value={recForm.branch_id}
                      onChange={(e) => setRecForm({ ...recForm, branch_id: e.target.value })}
                      className={`mt-1 ${inputCls}`}
                    >
                      <option value="">All branches</option>
                      {data.branches.map((b) => (
                        <option key={b.id} value={b.id}>
                          {b.name} only
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="md:col-span-2">
                    <Check
                      checked={recForm.can_see_profit}
                      onChange={(v) => setRecForm({ ...recForm, can_see_profit: v })}
                      label="Can see profit"
                    />
                  </div>
                  <div className="md:col-span-2 flex gap-2">
                    <button
                      type="button"
                      onClick={submitRecipient}
                      disabled={recBusy}
                      className="flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg text-xl font-semibold text-white"
                      style={{
                        background: recBusy ? "#94A3B8" : "#2f63f6",
                        border: "none",
                        cursor: "pointer",
                        whiteSpace: "nowrap",
                        flex: 1,
                      }}
                    >
                      <Plus size={15} /> {editingId ? "Update" : "Add"}
                    </button>
                    {editingId && (
                      <button
                        type="button"
                        onClick={resetRecipient}
                        className="px-3 py-2 rounded-lg text-xl font-semibold border border-gray-300 bg-white text-gray-700"
                        style={{ cursor: "pointer" }}
                      >
                        Cancel
                      </button>
                    )}
                  </div>
                </div>

                <DataTable
                  columns={recipientColumns}
                  data={data.recipients}
                  highlightOnHover
                  responsive
                  customStyles={tableStyles}
                  noDataComponent={
                    <p className="text-xl text-gray-400 py-8">
                      No WhatsApp number added yet.
                    </p>
                  }
                />
                <p className="text-xl text-gray-400 mt-3">
                  "Send now" sends the report of the date chosen in the preview
                  to that number straight away, so you can check it.
                </p>
              </Card>

              {/* Delivery log */}
              <Card
                title="Delivery log"
                subtitle="Every report that was sent, skipped or failed"
                icon={Send}
                right={
                  <select
                    value={logStatus}
                    onChange={(e) => {
                      setLogPage(1);
                      setLogStatus(e.target.value);
                    }}
                    className="border border-gray-300 rounded-lg px-3 py-1.5 text-xl bg-white"
                  >
                    <option value="">All</option>
                    <option value="sent">Sent</option>
                    <option value="failed">Failed</option>
                    <option value="skipped">Skipped</option>
                    <option value="pending">Pending</option>
                  </select>
                }
              >
                <DataTable
                  columns={logColumns}
                  data={logs}
                  progressPending={logLoading}
                  expandableRows
                  expandOnRowClicked
                  expandableRowsComponent={LogDetails}
                  pointerOnHover
                  highlightOnHover
                  responsive
                  customStyles={tableStyles}
                  pagination
                  paginationServer
                  paginationTotalRows={logTotal}
                  paginationPerPage={15}
                  paginationRowsPerPageOptions={[15]}
                  paginationDefaultPage={logPage}
                  onChangePage={(p) => setLogPage(p)}
                  noDataComponent={
                    <p className="text-xl text-gray-400 py-8">
                      Nothing has been sent yet.
                    </p>
                  }
                />
              </Card>
            </>
          )}
        </div>
      </div>
    </Layout>
  );
}