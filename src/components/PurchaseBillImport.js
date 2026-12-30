import React, { useEffect, useRef, useState } from "react";
import axios from "axios";
import { hasFeature } from "../utils/hasFeature";
import { downloadErrors, makeBatches, parseRows } from "../utils/purchaseBillExcel";

/**
 * Bulk purchase bill import from Excel (Purchase Bills list page par khulta hai).
 *
 * <PurchaseBillImport onImported={async () => { ...list refresh... }} />
 */

const MAX_SIZE_MB = 50;
const MAX_SHOWN = 200; // hazaaron items ek saath dikhane se page atak jaata hai
const MAX_TRIES = 4;

const sleep = (ms) => new Promise((resolve) => window.setTimeout(resolve, ms));
const count = (n) => Number(n || 0).toLocaleString("en-IN");
const byRow = (a, b) => a.row - b.row;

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

function ResultList({ title, tone, items: all, render }) {
  const items = all.slice(0, MAX_SHOWN);
  if (!items.length) return null;
  const { color, border } = TONES[tone];

  return (
    <>
      <h4 style={{ margin: "14px 0 0", fontSize: 14, fontWeight: 600, color }}>
        {title} ({count(all.length)}
        {all.length > MAX_SHOWN ? `, first ${MAX_SHOWN} shown` : ""})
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
            {render(item)}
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
  const [progress, setProgress] = useState(null); // { done, total } rows

  // Import ke beech tab band / refresh karne par browser pehle poochhe
  useEffect(() => {
    if (!busy) return undefined;
    const warn = (event) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [busy]);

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

  // Net ya server thodi der ke liye ruke to wahi batch dobara bhejo. Jo bill save ho chuke hain
  // server unhe "already saved" maan kar chhod deta hai, isliye bill do baar nahi bante.
  const sendBatch = async (rows) => {
    for (let attempt = 1; ; attempt += 1) {
      try {
        const res = await axios.post(`${BASE_URL}/api/purchase-bill/import`, { rows });
        return res.data;
      } catch (error) {
        const status = error.response?.status;
        const temporary = !status || status === 429 || status >= 500;
        if (!temporary || attempt >= MAX_TRIES) throw error;
        await sleep(attempt * 3000);
      }
    }
  };

  const upload = async () => {
    if (!file || busy) return;

    setBusy(true);
    setMessage("");
    setResult(null);
    setProgress(null);

    const totals = {
      rows: 0,
      created: 0,
      skipped: 0,
      createdBills: [],
      alreadySaved: [],
      errors: [],
      warnings: [],
    };
    let started = false;

    try {
      await sleep(50); // "Reading file..." dikh jaye, badi file padhne me kuch second lagte hain
      const rows = parseRows(await file.arrayBuffer(), file.name);
      const { batches, errors } = makeBatches(rows);
      totals.rows = rows.length;
      totals.errors.push(...errors);
      totals.skipped += errors.length;

      let done = 0;
      started = true;
      setProgress({ done, total: rows.length });

      for (const batch of batches) {
        const data = await sendBatch(batch);
        totals.created += data.summary?.created || 0;
        totals.skipped += data.summary?.skipped || 0;
        totals.createdBills.push(...(data.created_bills || []));
        totals.alreadySaved.push(...(data.already_saved || []));
        totals.errors.push(...(data.errors || []));
        totals.warnings.push(...(data.warnings || []));
        done += batch.length;
        setProgress({ done, total: rows.length });
      }

      if (!totals.created && !totals.alreadySaved.length && !totals.errors.length) {
        started = false;
        setMessage(
          'This file has only the sample rows (bill_no SAMPLE-001 / SAMPLE-002), so nothing was imported. Write your own bills in the "Purchase Bills" sheet, save the file and upload it again.',
        );
      }
    } catch (error) {
      const reason = error.response?.data?.message || error.message || "Import failed.";
      setMessage(
        started
          ? `The import stopped before the end: ${reason} The bills listed below are saved. Upload the same file again to continue; saved bills are not added twice.`
          : reason,
      );
    } finally {
      if (started) {
        totals.errors.sort(byRow);
        totals.warnings.sort(byRow);
        setResult(totals);
      }
      // File sudhaar kar dobara chunni hogi: browser badli hui file purane selection se nahi bhejta
      setFile(null);
      if (inputRef.current) inputRef.current.value = "";
      setBusy(false);
      setProgress(null);
    }

    if (totals.created > 0) await onImported?.();
  };

  const percent = progress ? Math.floor((progress.done / progress.total) * 100) : 0;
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
        3) Upload the file (up to <b>1,00,000</b> rows). A bill with any error is skipped
        completely; the other bills are saved and added to stock. Keep this page open
        until a large import finishes.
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

      {busy && (
        <div style={{ marginTop: 14, fontSize: 14, color: "#374151" }} role="status">
          {progress
            ? `Importing: ${count(progress.done)} of ${count(progress.total)} rows (${percent}%). Please do not close or leave this page.`
            : "Reading file..."}
          <div
            style={{
              marginTop: 8,
              height: 8,
              borderRadius: 4,
              background: "#e5e7eb",
              overflow: "hidden",
            }}
          >
            <div
              style={{
                width: `${percent}%`,
                height: "100%",
                background: "#4f46e5",
                transition: "width 0.3s",
              }}
            />
          </div>
        </div>
      )}

      {result && (
        <>
          <div style={styles.summary} role="status">
            <div>
              <b>{count(result.created)}</b> bills created
            </div>
            {result.alreadySaved.length > 0 && (
              <div>
                <b>{count(result.alreadySaved.length)}</b> already saved earlier
              </div>
            )}
            <div>
              <b>{count(result.skipped)}</b> bills skipped
            </div>
            <div>
              <b>{count(result.rows)}</b> total rows
            </div>
          </div>

          {result.errors.length > 0 && (
            <button
              type="button"
              style={{ ...styles.btn, marginTop: 14 }}
              onClick={() => downloadErrors(result.errors)}
            >
              ↓ Download all errors (Excel)
            </button>
          )}

          <ResultList
            title="Errors: these bills were not saved"
            tone="error"
            items={result.errors}
            render={rowIssue}
          />
          <ResultList
            title="Not added again: already saved earlier"
            tone="warning"
            items={result.alreadySaved}
            render={rowIssue}
          />
          <ResultList
            title="Saved, but please check"
            tone="warning"
            items={result.warnings}
            render={rowIssue}
          />
          <ResultList
            title="Created bills"
            tone="success"
            items={result.createdBills}
            render={(bill) => (
              <>
                <b>{bill.bill_no}</b> – {bill.supplier}, {bill.lines} product(s), ₹
                {Number(bill.total_amount).toFixed(2)} ({bill.inward_no})
              </>
            )}
          />
        </>
      )}
    </div>
  );
}
