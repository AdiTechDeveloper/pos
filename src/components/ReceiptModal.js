import React, { forwardRef } from "react";

const ReceiptModal = forwardRef(
  ({ isOpen, onClose, data = {}, onPrint }, ref) => {
    if (!isOpen || !data?.data?.length) return null;

    const billData = data.data[0] || {};
    const {
      store,
      branch,
      customer,
      bill,
      items = [],
      barcode,
      footer,
      prescription,
    } = billData;

    const format = (v) => Number(v || 0).toFixed(2);

    const formatDateTime = (dateStr) => {
      const d = new Date(dateStr || new Date());

      const pad = (n) => String(n).padStart(2, "0");

      return (
        `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()} ` +
        `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`
      );
    };

    // Check if any item has a price override
    const hasAnyOverride = items.some((item) => item.is_price_overridden);

    const hasRxItem = items.some(
      (item) => item.drug_schedule && item.drug_schedule !== "none",
    );

    const metaRows = [
      ["Bill No", bill?.number],
      ["Date", bill?.date],
      ["Cashier", bill?.cashier || "-"],
    ];

    return (
      <div style={styles.overlay}>
        <div style={styles.modal}>
          <div ref={ref} style={styles.receiptBox}>
            <div style={styles.watermark}>VAKARO POS</div>

            {/* ================= HEADER ================= */}
            <div style={styles.center}>
              <div style={styles.storeName}>{store?.name || "STORE NAME"}</div>
              <div>{store?.company}</div>
              <div>{branch?.address}</div>
              <div>Phone: {store?.phone}</div>
              {store?.gst && <div>GST: {store?.gst}</div>}
              {store?.is_pharmacy && store?.drug_licence_no && (
                <div>D.L. No: {store.drug_licence_no}</div>
              )}
              {store?.is_pharmacy && store?.pharmacist_name && (
                <div>
                  Pharmacist: {store.pharmacist_name}
                  {store?.pharmacist_reg_no
                    ? ` (Reg: ${store.pharmacist_reg_no})`
                    : ""}
                </div>
              )}
            </div>
            <div style={styles.dash} />
            <div style={styles.taxInvoice}>Tax Invoice</div>
            <div style={styles.dash} />

            <div>Customer Name: {customer?.name}</div>
            <div>Customer Mobile No: {customer?.mobile}</div>

            {prescription && (
              <>
                <div>Patient: {prescription.patient_name}</div>
                <div>Doctor: {prescription.doctor_name}</div>
              </>
            )}

            {/* ================= SAVINGS ================= */}
            {bill?.total_saved > 0 && (
              <div style={styles.savedBanner}>
                You have saved Rs.{format(bill?.total_saved)}
              </div>
            )}
            <div style={styles.dash} />
            {/* ================= META ================= */}
            {metaRows.map(([k, v], i) => (
              <div key={i} style={styles.row}>
                <span>{k}</span>
                <span>{v}</span>
              </div>
            ))}
            <div style={styles.dash} />
            {/* ================= ITEMS ================= */}
            <div style={styles.tableHeader}>
              <span style={{ whiteSpace: "nowrap" }}>Item</span>
              <span style={styles.numCell}>MRP</span>
              <span style={styles.numCell}>Gross</span>
              <span style={styles.numCell}>Qty</span>
              <span style={styles.numCell}>Amt</span>
            </div>
            <div style={styles.dash} />
            {items.map((item, i) => (
              <div key={i} className="receipt-item" style={styles.item}>
                {/* Name gets the full width so long names stay readable */}
                <div>{item.name ?? ""}</div>
                <div style={styles.itemRow}>
                  <span />
                  <span style={styles.numCell}>{item.mrp ?? ""}</span>
                  <span style={styles.numCell}>{format(item.selling)}</span>
                  <span style={styles.numCell}>
                    {item.qty ?? ""}
                    {item.unit && (
                      <div style={{ fontSize: 10 }}>{item.unit}</div>
                    )}
                  </span>
                  <span style={styles.numCell}>{format(item.amount)}</span>
                </div>

                {item.batch_no && (
                  <div style={styles.batchNote}>
                    Batch: {item.batch_no}
                    {item.expiry ? `  Exp: ${item.expiry}` : ""}
                    {item.drug_schedule && item.drug_schedule !== "none"
                      ? `  [Sch ${item.drug_schedule}]`
                      : ""}
                  </div>
                )}

                {item.is_price_overridden && (
                  <div style={styles.overrideNote}>
                    * Price: ₹{format(item.original_price)} → ₹
                    {format(item.selling)}
                  </div>
                )}
              </div>
            ))}
            <div style={styles.dash} />
            {/* ================= TOTALS ================= */}
            <div style={styles.row}>
              <span>Gross</span>
              <span>{format(bill?.subtotal)}</span>
            </div>
            <div style={styles.row}>
              <span>Taxable</span>
              <span>{format(bill?.subtotal - bill?.total_gst)}</span>
            </div>
            <div style={styles.row}>
              <span>GST</span>
              <span>{format(bill?.total_gst)}</span>
            </div>
            <div style={{ ...styles.row, fontWeight: "bold", fontSize: 16 }}>
              <span>Total</span>
              <span>{format(bill?.total_amount)}</span>
            </div>
            <div style={styles.dash} />
            {/* PRICE OVERRIDE SUMMARY ── only shown if any override exists */}
            {hasAnyOverride && (
              <>
                <div style={styles.overrideSummaryBox}>
                  <div style={styles.overrideSummaryTitle}>
                    * Special Price Applied
                  </div>
                  {items
                    .filter((item) => item.is_price_overridden)
                    .map((item, i) => (
                      <div key={i} style={styles.overrideSummaryRow}>
                        <span style={{ flex: 2 }}>{item.name ?? ""}</span>
                        <span
                          style={{
                            flex: 1,
                            textDecoration: "line-through",
                            color: "#999",
                          }}
                        >
                          ₹{format(item.original_price)}
                        </span>
                        <span style={{ flex: 1, textAlign: "right" }}>
                          ₹{format(item.selling)}
                        </span>
                      </div>
                    ))}
                </div>
                <div style={styles.dash} />
              </>
            )}
            {/* ================= GST BREAKUP ================= */}
            <div style={styles.sectionTitle}>GST Breakup</div>
            <div style={styles.row}>
              <span>CGST</span>
              <span>{format(bill?.cgst_total)}</span>
            </div>
            <div style={styles.row}>
              <span>SGST</span>
              <span>{format(bill?.sgst_total)}</span>
            </div>
            <div style={styles.row}>
              <span>CESS</span>
              <span>{format(bill?.cess_total ?? bill?.cess)}</span>
            </div>
            <div style={styles.dash} />
            {/* ================= BARCODE ================= */}
            {barcode && (
              <div>
                <img
                  style={styles.barcode}
                  src={barcode}
                  alt="barcode"
                />
              </div>
            )}
            {/* ================= FOOTER ================= */}
            {hasRxItem && (
              <div style={styles.footer}>
                * Schedule drugs sold on prescription of a registered medical
                practitioner.
              </div>
            )}

            <div style={styles.footer}>
              {(footer || "Thank you for shopping with us")
                .split("\n")
                .map((line, i) => (
                  <div key={i}>{line}</div>
                ))}
            </div>

            <div style={styles.footer}>Powered by Vakaro POS Software.</div>
          </div>

          {/* ================= ACTIONS ================= */}
          <div style={styles.actions}>
            <button onClick={onPrint} style={styles.printBtn}>
              Print
            </button>
            <button onClick={onClose} style={styles.closeBtn}>
              Close
            </button>
          </div>
        </div>
      </div>
    );
  },
);

export default ReceiptModal;

// Item | MRP | Gross | Qty | Amt - shared by the header and every item row
const itemColumns =
  "minmax(0, 2fr) minmax(0, 8fr) minmax(0, 9fr) minmax(0, 8fr) minmax(0, 10fr)";

const styles = {
  overlay: {
    position: "fixed",
    inset: 0,
    background: "rgba(0,0,0,0.5)",
    display: "flex",
    justifyContent: "center",
    alignItems: "center",
    zIndex: 9999,
  },

  modal: {
    background: "#fff",
    padding: 15,
    borderRadius: 6,
    width: 320,
    maxHeight: "90vh",
    overflowY: "auto",
  },

  receiptBox: {
    position: "relative",
    lineHeight: 1.2,
    overflowWrap: "anywhere",
    width: 280,
    margin: "0 auto",
    fontFamily: "Courier New, monospace",
    fontSize: 13,
    color: "#000",
  },

  center: {
    textAlign: "center",
  },

  storeName: {
    fontWeight: "bold",
    fontSize: 18,
  },

  dash: {
    borderTop: "1px dashed #000",
    margin: "6px 0",
  },

  savedBanner: {
    textAlign: "center",
    fontWeight: "bold",
    fontSize: 18,
  },

  row: {
    display: "flex",
    justifyContent: "space-between",
    margin: "2px 0",
  },

  tableHeader: {
    display: "grid",
    gridTemplateColumns: itemColumns,
    fontWeight: "bold",
  },

  item: {
    margin: "4px 0",
  },

  itemRow: {
    display: "grid",
    gridTemplateColumns: itemColumns,
  },

  numCell: {
    textAlign: "right",
    whiteSpace: "nowrap",
  },

  barcode: {
    display: "block",
    height: 70,
    maxWidth: "100%",
    margin: "0 auto",
  },

  overrideNote: {
    fontSize: 11,
    color: "#555",
    marginLeft: 2,
    marginBottom: 3,
    fontStyle: "italic",
  },

  overrideSummaryBox: {
    marginBottom: 4,
  },
  overrideSummaryTitle: {
    fontWeight: "bold",
    fontSize: 12,
    marginBottom: 3,
    textAlign: "center",
  },
  overrideSummaryRow: {
    display: "flex",
    fontSize: 11,
    margin: "2px 0",
  },

  sectionTitle: {
    textAlign: "center",
    fontWeight: "bold",
  },

  footer: {
    textAlign: "center",
    marginTop: 10,
    fontSize: 12,
  },

  actions: {
    marginTop: 10,
    display: "flex",
    justifyContent: "space-between",
  },

  printBtn: {
    padding: "10px 18px",
    background: "#007bff",
    color: "#fff",
    border: "none",
    borderRadius: 4,
    cursor: "pointer",
  },

  closeBtn: {
    padding: "10px 18px",
    background: "#dc3545",
    color: "#fff",
    border: "none",
    borderRadius: 4,
    cursor: "pointer",
  },

  taxInvoice: {
    textAlign: "center",
    fontWeight: "bold",
    fontSize: 14,
    marginBottom: 6,
  },

  watermark: {
    position: "absolute",
    top: "50%",
    left: "50%",
    transform: "translate(-50%, -50%) rotate(-30deg)",
    fontSize: 48,
    fontWeight: "bold",
    color: "rgba(0,0,0,0.05)",
    whiteSpace: "nowrap",
    pointerEvents: "none",
    zIndex: 0,
  },

  batchNote: {
    fontSize: 11,
    color: "#444",
    marginLeft: 2,
  },
};
