// Shared building blocks for every page in components/reports, so they all look the same.
// Styles live in ./reports.css (scoped under .rp-shell).
import React from "react";
import { Link } from "react-router-dom";
import { RefreshCw, FileSpreadsheet, FileDown, Search } from "lucide-react";
import "./reports.css";

/* ------------------------------------------------------------------ numbers */

const toNum = (v) => {
  const n = typeof v === "string" ? parseFloat(v.replace(/,/g, "")) : Number(v);
  return Number.isFinite(n) ? n : 0;
};

// ₹1,23,456.78 (Indian grouping). digits = decimals shown.
export const inr = (v, digits = 2) => {
  const n = toNum(v);
  const text = Math.abs(n).toLocaleString("en-IN", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
  return `${n < 0 ? "−" : ""}₹${text}`;
};

// Plain number with Indian grouping: 12,345 or 12,345.50
export const num = (v, digits = 0) =>
  toNum(v).toLocaleString("en-IN", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });

export const pct = (v, digits = 1) => `${toNum(v).toFixed(digits)}%`;

// 24 Dec 2026
export const dateText = (d) => {
  if (!d) return "-";
  const x = new Date(d);
  return Number.isNaN(x.getTime())
    ? String(d)
    : x.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
};

// 24 Dec 2026, 03:45 pm
export const dateTimeText = (d) => {
  if (!d) return "-";
  const x = new Date(d);
  return Number.isNaN(x.getTime())
    ? String(d)
    : x.toLocaleString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      });
};

/* ------------------------------------------------------------------ table */

// One look for every react-data-table-component table in the reports.
// Spread extra keys over it when a table needs more: { ...rptTableStyles, table: {...} }
export const rptTableStyles = {
  table: { style: { backgroundColor: "transparent" } },
  headRow: {
    style: {
      minHeight: "46px",
      backgroundColor: "#f8fafc",
      borderBottom: "1px solid #e6ebf2",
    },
  },
  headCells: {
    style: {
      padding: "10px 14px",
      fontSize: "12px",
      fontWeight: 700,
      letterSpacing: "0.04em",
      textTransform: "uppercase",
      color: "#64748b",
      whiteSpace: "nowrap",
    },
  },
  rows: {
    style: {
      minHeight: "52px",
      fontSize: "14px",
      color: "#334155",
      borderBottom: "1px solid #eef2f6",
    },
    highlightOnHoverStyle: {
      backgroundColor: "#f8fbff",
      outline: "none",
      borderBottomColor: "#eef2f6",
    },
  },
  cells: { style: { padding: "10px 14px", fontSize: "14px" } },
  pagination: { style: { borderTop: "1px solid #eef2f6", color: "#64748b", fontSize: "13px" } },
};

/* ------------------------------------------------------------------ layout */

export function ReportShell({ children }) {
  return <div className="rp-shell">{children}</div>;
}

// Title on the left, optional breadcrumb / right-side content on the right.
export function ReportHeader({ title, subtitle, crumb, right }) {
  return (
    <div className="rp-header">
      <div>
        <h3 className="rp-title">{title}</h3>
        {subtitle && <p className="rp-subtitle">{subtitle}</p>}
      </div>
      {right ||
        (crumb && (
          <ul className="rp-crumbs">
            <li>
              <Link to="/dashboard">Dashboard</Link>
            </li>
            <li>›</li>
            <li>Reports</li>
            <li>›</li>
            <li className="is-current">{crumb}</li>
          </ul>
        ))}
    </div>
  );
}

// White bar with filter fields on the left and action buttons on the right.
export function FilterBar({ children, actions }) {
  return (
    <div className="rp-card rp-filters">
      <div className="rp-filter-fields">{children}</div>
      {actions && <div className="rp-actions">{actions}</div>}
    </div>
  );
}

export function Field({ label, wide, children }) {
  return (
    <div className={`rp-field ${wide ? "is-wide" : ""}`}>
      <label>{label}</label>
      {children}
    </div>
  );
}

export function SearchInput({ value, onChange, placeholder = "Search...", ...rest }) {
  return (
    <div className="rp-search">
      <Search size={16} />
      <input
        className="rp-input"
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        {...rest}
      />
    </div>
  );
}

export function IconButton({ tone = "blue", title, onClick, disabled, children }) {
  return (
    <button
      type="button"
      className={`rp-icon-btn is-${tone}`}
      title={title}
      aria-label={title}
      onClick={onClick}
      disabled={disabled}
    >
      {children}
    </button>
  );
}

// The usual refresh / Excel / PDF trio. Pass only the handlers the page has.
export function ReportActions({ onRefresh, onExcel, onPdf, refreshing, refreshTitle = "Refresh" }) {
  return (
    <>
      {onRefresh && (
        <IconButton tone="blue" title={refreshTitle} onClick={onRefresh} disabled={refreshing}>
          <RefreshCw size={17} className={refreshing ? "animate-spin" : ""} />
        </IconButton>
      )}
      {onExcel && (
        <IconButton tone="green" title="Export as Excel" onClick={onExcel}>
          <FileSpreadsheet size={17} />
        </IconButton>
      )}
      {onPdf && (
        <IconButton tone="red" title="Export as PDF" onClick={onPdf}>
          <FileDown size={17} />
        </IconButton>
      )}
    </>
  );
}

/* ------------------------------------------------------------------ KPIs */

// cols = cards per row on a wide screen (3 per row under 1280px, 2 on phones).
export function Kpis({ cols = 4, children }) {
  return (
    <div
      className="rp-kpis"
      style={{ "--rp-kpi-cols": cols, "--rp-kpi-cols-md": Math.min(cols, 3) }}
    >
      {children}
    </div>
  );
}

export function Kpi({ title, value, extra, tone = "blue", icon }) {
  return (
    <div className={`rp-kpi tone-${tone}`}>
      <p className="rp-kpi-title">
        {icon}
        {title}
      </p>
      <h2 className="rp-kpi-value" title={typeof value === "string" ? value : undefined}>
        {value}
      </h2>
      {extra && <p className="rp-kpi-extra">{extra}</p>}
    </div>
  );
}

/* ------------------------------------------------------------------ panels */

export function Panel({ title, meta, right, children, bodyPadding = false, className = "" }) {
  return (
    <div className={`rp-panel ${className}`}>
      {(title || meta || right) && (
        <div className="rp-panel-head">
          <div>
            {title && <h4 className="rp-panel-title">{title}</h4>}
          </div>
          <div className="rp-actions">
            {meta && <span className="rp-panel-meta">{meta}</span>}
            {right}
          </div>
        </div>
      )}
      {bodyPadding ? <div className="rp-panel-body">{children}</div> : children}
    </div>
  );
}

export function Tabs({ tabs, active, onChange }) {
  return (
    <div className="rp-tabs" role="tablist">
      {tabs.map((t) => (
        <button
          key={t.key}
          type="button"
          role="tab"
          aria-selected={active === t.key}
          onClick={() => onChange(t.key)}
          className={`rp-tab ${active === t.key ? "is-active" : ""}`}
        >
          {t.label}
        </button>
      ))}
    </div>
  );
}

export function Pill({ tone = "gray", children }) {
  return <span className={`rp-pill is-${tone}`}>{children}</span>;
}

// Label on the left, amount on the right. total = bold closing row.
export function AmountRow({ label, hint, value, total, valueClass = "" }) {
  return (
    <div className={`rp-row ${total ? "is-total" : ""}`}>
      <span className="rp-row-label">
        {label}
        {hint && <small>{hint}</small>}
      </span>
      <span className={`rp-row-value ${valueClass}`}>{value}</span>
    </div>
  );
}

export function Totals({ items }) {
  return (
    <div className="rp-totals">
      {items.map(([label, value, cls]) => (
        <div key={label} className="rp-total-item">
          <span>{label}</span>
          <strong className={cls || ""}>{value}</strong>
        </div>
      ))}
    </div>
  );
}

export function Loading({ text = "Loading report..." }) {
  return (
    <div className="rp-empty">
      <span className="rp-spinner" />
      <h4>{text}</h4>
    </div>
  );
}

export function Empty({ title = "No data for these filters", text, card }) {
  return (
    <div className={`rp-empty ${card ? "is-card" : ""}`}>
      <h4>{title}</h4>
      {text && <p>{text}</p>}
    </div>
  );
}
