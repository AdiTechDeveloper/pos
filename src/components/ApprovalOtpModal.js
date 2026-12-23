import React, { useEffect, useRef, useState } from "react";
import axios from "axios";
import { toast } from "react-toastify";

/**
 * Manager ke sensitive kaam (sales return / purchase bill update) par admin ke number par
 * OTP jata hai. Manager admin se OTP leke yahan daalta hai.
 *
 * Props:
 *   open, action ("sales_return" | "purchase_bill_update"), subjectId,
 *   message, sentTo, retryAfter (seconds), error, busy,
 *   onConfirm(otp), onClose()
 */
const styles = {
  overlay: {
    position: "fixed",
    inset: 0,
    background: "rgba(15, 23, 42, 0.55)",
    zIndex: 3000,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    padding: 16,
  },
  card: {
    background: "#fff",
    borderRadius: 14,
    width: "100%",
    maxWidth: 400,
    padding: 24,
    boxShadow: "0 20px 50px rgba(0,0,0,0.25)",
  },
  title: { margin: 0, fontSize: 18, fontWeight: 700, color: "#111827" },
  text: { margin: "8px 0 16px", fontSize: 13.5, color: "#4b5563", lineHeight: 1.5 },
  input: {
    width: "100%",
    boxSizing: "border-box",
    textAlign: "center",
    letterSpacing: 10,
    fontSize: 24,
    fontWeight: 700,
    padding: "10px 12px",
    border: "1.5px solid #d1d5db",
    borderRadius: 10,
    outline: "none",
  },
  error: { color: "#dc2626", fontSize: 13, margin: "8px 0 0" },
  row: { display: "flex", gap: 10, marginTop: 18 },
  btn: {
    flex: 1,
    padding: "11px 14px",
    borderRadius: 10,
    fontSize: 14,
    fontWeight: 600,
    cursor: "pointer",
    border: "1px solid #d1d5db",
    background: "#fff",
    color: "#374151",
  },
  btnPrimary: {
    flex: 1,
    padding: "11px 14px",
    borderRadius: 10,
    fontSize: 14,
    fontWeight: 600,
    cursor: "pointer",
    border: "none",
    background: "#2563eb",
    color: "#fff",
  },
  resend: {
    marginTop: 12,
    background: "none",
    border: "none",
    padding: 0,
    fontSize: 13,
    color: "#2563eb",
    cursor: "pointer",
    textDecoration: "underline",
  },
};

const OTP_LENGTH = 6;

export default function ApprovalOtpModal({
  open,
  action,
  subjectId,
  message,
  sentTo,
  retryAfter = 60,
  error = "",
  busy = false,
  onConfirm,
  onClose,
}) {
  const BASE_URL = process.env.REACT_APP_API_BASE_URL;
  const [otp, setOtp] = useState("");
  const [wait, setWait] = useState(0);
  const [info, setInfo] = useState("");
  const [resending, setResending] = useState(false);
  const inputRef = useRef(null);

  // Modal khulte hi OTP box saaf, countdown shuru
  useEffect(() => {
    if (open) {
      setOtp("");
      setInfo("");
      setWait(Number(retryAfter) || 0);
      setTimeout(() => inputRef.current?.focus(), 50);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  // Galat OTP par box saaf
  useEffect(() => {
    if (error) setOtp("");
  }, [error]);

  useEffect(() => {
    if (!open || wait <= 0) return undefined;
    const t = setTimeout(() => setWait((w) => w - 1), 1000);
    return () => clearTimeout(t);
  }, [open, wait]);

  if (!open) return null;

  const resend = async () => {
    try {
      setResending(true);
      const token = JSON.parse(localStorage.getItem("user_detail"))?.token;
      const res = await axios.post(
        `${BASE_URL}/api/approval-otp/resend`,
        { action, subject_id: subjectId },
        { headers: { Authorization: `Bearer ${token}`, Accept: "application/json" } },
      );
      setInfo(res.data?.message || "OTP sent.");
      setWait(Number(res.data?.retry_after) || 60);
    } catch (err) {
      const data = err.response?.data;
      if (data?.otp_required) {
        // 60 sec ke andar dobara: SMS nahi jata, bas wait batate hain
        setInfo(data.message || "");
        setWait(Number(data.retry_after) || 60);
      } else {
        toast.error(data?.message || "Could not resend the OTP.");
      }
    } finally {
      setResending(false);
    }
  };

  const submit = () => {
    if (otp.length !== OTP_LENGTH || busy) return;
    onConfirm(otp);
  };

  return (
    <div style={styles.overlay}>
      <div style={styles.card}>
        <h3 style={styles.title}>Admin approval needed</h3>
        <p style={styles.text}>
          {info || message || "An OTP has been sent to the admin."}
          {sentTo ? ` (${sentTo})` : ""}
          <br />
          Ask the admin for the {OTP_LENGTH} digit OTP and enter it below.
        </p>

        <input
          ref={inputRef}
          style={styles.input}
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={OTP_LENGTH}
          placeholder="------"
          value={otp}
          onChange={(e) => setOtp(e.target.value.replace(/\D/g, "").slice(0, OTP_LENGTH))}
          onKeyDown={(e) => {
            if (e.key === "Enter") submit();
          }}
          disabled={busy}
        />

        {error ? <p style={styles.error}>{error}</p> : null}

        <div style={styles.row}>
          <button type="button" style={styles.btn} onClick={onClose} disabled={busy}>
            Cancel
          </button>
          <button
            type="button"
            style={{
              ...styles.btnPrimary,
              opacity: otp.length !== OTP_LENGTH || busy ? 0.6 : 1,
            }}
            onClick={submit}
            disabled={otp.length !== OTP_LENGTH || busy}
          >
            {busy ? "Verifying..." : "Verify & Continue"}
          </button>
        </div>

        <button
          type="button"
          style={{ ...styles.resend, opacity: wait > 0 || resending ? 0.5 : 1 }}
          onClick={resend}
          disabled={wait > 0 || resending || busy}
        >
          {wait > 0 ? `Resend OTP in ${wait}s` : resending ? "Sending..." : "Resend OTP"}
        </button>
      </div>
    </div>
  );
}