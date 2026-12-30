import * as XLSX from "xlsx";

// Bulk purchase bill import: Excel file browser me padho aur server ke liye chhote batches banao.

export const MAX_ROWS = 100000;
const BATCH_ROWS = 250; // ek request itni rows ki: server par kuch hi second lagte hain
const MAX_GROUP_ROWS = 5000; // server ek request me isse zyada rows nahi leta

const REQUIRED_HEADINGS = [
  "supplier_name",
  "bill_no",
  "bill_date",
  "qty",
  "purchase_rate",
  "mrp",
  "selling_price",
];

const clean = (value) => String(value ?? "").trim();
const headingKey = (value) =>
  clean(value)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");

/** File -> [{ row: Excel row number, cells: { heading: value } }]. Galat file par Error. */
export function parseRows(data, fileName) {
  const isCsv = /\.(csv|txt)$/i.test(fileName);
  let sheet;
  try {
    const book = XLSX.read(data, {
      type: "array",
      sheets: 0, // sirf pehli sheet
      dense: true,
      cellFormula: false,
      cellHTML: false,
      cellText: false,
      // CSV: text jaisa hai waisa hi rakho, warna 05/12/2026 ka din aur mahina badal jaata hai
      ...(isCsv ? { raw: true, codepage: 65001 } : {}),
    });
    sheet = book.Sheets[book.SheetNames[0]];
  } catch {
    throw new Error("The Excel file could not be read. Please use the sample template.");
  }

  const records = XLSX.utils.sheet_to_json(sheet, { raw: true });
  const headings = new Set();
  const rows = [];

  records.forEach((record) => {
    const cells = {};
    Object.entries(record).forEach(([heading, value]) => {
      const key = headingKey(heading);
      headings.add(key);
      if (key && !(key in cells) && clean(value) !== "") cells[key] = value;
    });
    if (Object.keys(cells).length) rows.push({ row: record.__rowNum__ + 1, cells });
  });

  if (!rows.length) throw new Error("The file has no purchase bill rows.");

  const missing = REQUIRED_HEADINGS.filter((heading) => !headings.has(heading));
  if (missing.length) {
    throw new Error(
      `Column "${missing.join('", "')}" is missing or empty. Please download the template and keep its headings unchanged.`,
    );
  }
  if (rows.length > MAX_ROWS) {
    throw new Error(
      `The file has ${rows.length.toLocaleString("en-IN")} rows. Please import at most ${MAX_ROWS.toLocaleString("en-IN")} rows at a time.`,
    );
  }
  return rows;
}

/**
 * Same bill_no wali saari rows (file me kahin bhi hon) ek hi batch me rehni chahiye, warna bill
 * adhoora ban jayega. Supplier ke hisaab se bill alag karna server ka kaam hai.
 */
export function makeBatches(rows) {
  const groups = new Map();
  let current = null;

  rows.forEach((item) => {
    const { cells, row } = item;
    const billNo = clean(cells.bill_no).replace(/\s+/g, " ").toLowerCase();
    const hasSupplier = clean(cells.supplier_name) !== "" || clean(cells.supplier_gstin) !== "";

    if (billNo) current = `bill:${billNo}`;
    // Bill details khaali = upar wale bill ka agla product. Bina number wale lost bill ki rows bhi saath rehti hain.
    else if (current === null || (hasSupplier && !clean(cells.bill_available))) current = `row:${row}`;

    if (!groups.has(current)) groups.set(current, []);
    groups.get(current).push(item);
  });

  const batches = [];
  const errors = [];
  let batch = [];

  groups.forEach((group) => {
    if (group.length > MAX_GROUP_ROWS) {
      errors.push({
        row: group[0].row,
        bill_no: clean(group[0].cells.bill_no) || null,
        errors: [`${group.length} rows have this bill number. A bill can have at most 200 products.`],
      });
      return;
    }
    if (batch.length && batch.length + group.length > BATCH_ROWS) {
      batches.push(batch);
      batch = [];
    }
    batch = batch.concat(group);
  });
  if (batch.length) batches.push(batch);

  return { batches, errors };
}

/** Saari errors ek Excel me, taaki hazaaron rows sudhaarna aasan ho. */
export function downloadErrors(errors) {
  const sheet = XLSX.utils.json_to_sheet(
    errors.map((item) => ({
      excel_row: item.row,
      bill_no: item.bill_no || "",
      error: (item.errors || []).join(" "),
    })),
  );
  sheet["!cols"] = [{ wch: 10 }, { wch: 22 }, { wch: 120 }];
  const book = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(book, sheet, "Errors");
  XLSX.writeFile(book, "purchase-bill-import-errors.xlsx");
}
