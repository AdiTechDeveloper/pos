import React, { useRef, useState } from "react";
import axios from "axios";
import { hasFeature } from "../utils/hasFeature";

/**
 * Bulk purchase bill import from Excel (Purchase Bills list page par khulta hai).
 *
 * <PurchaseBillImport onImported={async () => { ...list refresh... }} />
 */

const MAX_SIZE_MB = 10;

const styles = {
  box: {
    border: "1px solid #e5e7eb",
    borderRadius: 12,
    padding: 16,
    background: "#fff",
    width: "100%",
    marginBottom: 20,
  },
  title: { margin: 0, fontSize: 16, fontWeight: 600 },
  hint: { margin: "6px 0 14px", fontSize: 13, color: "#6b7280", lineHeight: 1.6 },
  row: { display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" },
  btn: {
    height: 36,
    padding: "0 14px",
    borderRadius: 8,
    border: "1px solid #d1d5db",
    background: "#fff",
    color: "#374151",
    fontSize: 14,
    fontWeight: 500,
    cursor: "pointer",
  },
  primary: {
    height: 36,
    padding: "0 14px",
    borderRadius: 8,
    border: 0,
    background: "#4f46e5",
    color: "#fff",
    fontSize: 14,
    fontWeight: 600,
    cursor: "pointer",
  },
  file: { fontSize: 13, color: "#374151", width: "auto" },
  message: {
    marginTop: 14,
    padding: 10,
    fontSize: 14,
    border: "1px solid #fecaca",
    borderRadius: 8,
    background: "#fef2f2",
    color: "#991b1b",
  },
  summary: {
    display: "flex",
    flexWrap: "wrap",
    gap: 16,
    marginTop: 14,
    padding: 12,
    fontSize: 14,
    border: "1px solid #e5e7eb",
    borderRadius: 8,
    background: "#f9fafb",
  },
};

const TONES = {
  error: { color: "#991b1b", border: "#fecaca" },
  warning: { color: "#92400e", border: "#fde68a" },
  success: { color: "#166534", border: "#bbf7d0" },
};

function ResultList({ title, tone, items }) {
  if (!items.length) return null;
  const { color, border } = TONES[tone];

  return (
    <>
      <h4 style={{ margin: "14px 0 0", fontSize: 14, fontWeight: 600, color }}>
        {title} ({items.length})
      </h4>
      <div
        style={{
          marginTop: 8,
          maxHeight: 280,
          overflow: "auto",
          border: `1px solid ${border}`,
          borderRadius: 8,
        }}
      >
        {items.map((item, index) => (
          <div
            key={index}
            style={{
              padding: "8px 12px",
              fontSize: 13,
              lineHeight: 1.5,
              color,
              borderBottom: index < items.length - 1 ? `1px solid ${border}` : 0,
            }}
          >
            {item}
          </div>
        ))}
      </div>
    </>
  );
}

const rowIssue = (item) => (
  <>
    <b>Row {item.row}</b>
    {item.bill_no ? ` (Bill ${item.bill_no})` : ""}: {(item.errors || []).join(" ")}
  </>
);

// responseType "blob" me error ka JSON bhi blob ban kar aata hai
const blobErrorMessage = async (error) => {
  try {
    return JSON.parse(await error.response.data.text()).message;
  } catch {
    return null;
  }
};

export default function PurchaseBillImport({ onImported }) {
  const BASE_URL = process.env.REACT_APP_API_BASE_URL;
  const isPharmacy = hasFeature("pharmacy");
  const inputRef = useRef(null);
  const [file, setFile] = useState(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [result, setResult] = useState(null);

  const downloadTemplate = async () => {
    setMessage("");
    try {
      const res = await axios.get(`${BASE_URL}/api/purchase-bill/import-template`, {
        responseType: "blob",
      });
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const a = document.createElement("a");
      a.href = url;
      a.download = "purchase-bill-import-template.xlsx";
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.setTimeout(() => window.URL.revokeObjectURL(url), 1000);
    } catch (error) {
      setMessage(
        (await blobErrorMessage(error)) ||
          "Unable to download the template. Please try again.",
      );
    }
  };

  const pickFile = (event) => {
    const picked = event.target.files?.[0] || null;
    setResult(null);
    setMessage("");

    if (picked && picked.size > MAX_SIZE_MB * 1024 * 1024) {
      event.target.value = "";
      setFile(null);
      setMessage(`The file must be smaller than ${MAX_SIZE_MB} MB.`);
      return;
    }
    setFile(picked);
  };

  const upload = async () => {
    if (!file || busy) return;

    const form = new FormData();
    form.append("file", file);

    setBusy(true);
    setMessage("");
    setResult(null);

    try {
      const res = await axios.post(`${BASE_URL}/api/purchase-bill/import`, form, {
        headers: { "Content-Type": "multipart/form-data" },
      });

      setResult(res.data);
      if (res.data?.summary?.created > 0) await onImported?.(res.data);
    } catch (error) {
      const data = error.response?.data;
      setMessage(
        data?.errors?.file?.[0] ||
          data?.message ||
          "Import failed. Check the purchase bill list before uploading the file again.",
      );
    } finally {
      // File sudhaar kar dobara chunni hogi: browser badli hui file purane selection se nahi bhejta
      setFile(null);
      if (inputRef.current) inputRef.current.value = "";
      setBusy(false);
    }
  };

  const summary = result?.summary;
  const disabled = !file || busy;

  return (
    <div style={styles.box}>
      <h3 style={styles.title}>Import Purchase Bills from Excel</h3>

      <p style={styles.hint}>
        1) Download the sample template and <b>replace the sample rows</b> with your own
        bills. Branch, supplier, product and GST have a dropdown in the sheet.
        <br />
        2) Write <b>one row per product</b>. Rows with the same supplier and{" "}
        <b>bill_no</b> become one purchase bill. Suppliers and products must already
        exist.
        {isPharmacy && (
          <>
            {" "}
            <b>batch_no</b> and <b>expiry_date</b> are required.
          </>
        )}
        <br />
        3) Upload the file (up to <b>2,000</b> rows). A bill with any error is skipped
        completely; the other bills are saved and added to stock.
      </p>

      <div style={styles.row}>
        <button type="button" style={styles.btn} onClick={downloadTemplate} disabled={busy}>
          ↓ Download Sample Template
        </button>

        <input
          ref={inputRef}
          type="file"
          accept=".xlsx,.xls,.csv"
          onChange={pickFile}
          disabled={busy}
          style={styles.file}
          aria-label="Purchase bill Excel file"
        />

        <button
          type="button"
          style={{
            ...styles.primary,
            opacity: disabled ? 0.5 : 1,
            cursor: disabled ? "not-allowed" : "pointer",
          }}
          disabled={disabled}
          onClick={upload}
        >
          {busy ? "Importing..." : "Import Purchase Bills"}
        </button>
      </div>

      {message && (
        <div role="alert" style={styles.message}>
          {message}
        </div>
      )}

      {summary && (
        <>
          <div style={styles.summary} role="status">
            <div>
              <b>{summary.created}</b> bills created
            </div>
            <div>
              <b>{summary.skipped}</b> bills skipped
            </div>
            <div>
              <b>{summary.total_rows}</b> total rows
            </div>
          </div>

          <ResultList
            title="Errors: these bills were not saved"
            tone="error"
            items={(result.errors || []).map(rowIssue)}
          />
          <ResultList
            title="Saved, but please check"
            tone="warning"
            items={(result.warnings || []).map(rowIssue)}
          />
          <ResultList
            title="Created bills"
            tone="success"
            items={(result.created_bills || []).map((bill) => (
              <>
                <b>{bill.bill_no}</b> – {bill.supplier}, {bill.lines} product(s), ₹
                {Number(bill.total_amount).toFixed(2)} ({bill.inward_no})
              </>
            ))}
          />
        </>
      )}
    </div>
  );
}
