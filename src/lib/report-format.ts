/** Shared, framework-free report types and formatting (used by screen view, Excel and PDF). */

export type Orientation = "portrait" | "landscape";

export type Col = {
  label: string;
  /** Excel column width in characters; PDF column widths are proportional to this. */
  width: number;
  align?: "left" | "center" | "right";
  type?: "text" | "int" | "pct";
  /** Shown in PDF and on screen (default true). */
  inPdf?: boolean;
  /** Shown in Excel (default true). */
  inExcel?: boolean;
  /** Required when uploading this list from Excel. */
  required?: boolean;
  /** Informational column that is ignored on upload and omitted from templates. */
  info?: boolean;
};

export type Cell = string | number | null;

export type ReportData = {
  id: string;
  title: string;
  subtitle?: string;
  columns: Col[];
  rows: Cell[][];
  totals?: Cell[];
  notes?: string[];
  orientation: Orientation;
  /** Total number of records matching, if rows were capped. */
  totalRecords?: number;
  /** Optional photo block on page 1 of the PDF (single-record reports such as the voter profile). */
  headline?: string[];
  image?: { data: Uint8Array; format: "JPEG" | "PNG" } | null;
};

export type PrintMeta = {
  printedBy: string;
  printedAt: string; // preformatted in the configured time zone
  orientation: Orientation;
};

export const ORG_NAME = "VoteRoll — Constituency Voter Registry";

export function printStamp(d = new Date()): string {
  const tz = process.env.APP_TIMEZONE || "Asia/Karachi";
  return new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
    timeZone: tz,
    timeZoneName: "short",
  }).format(d);
}

export function fmtCell(col: Col, v: Cell): string {
  if (v === null || v === undefined || v === "") return "";
  if (typeof v === "number") {
    if (col.type === "pct") return `${(v * 100).toFixed(1)}%`;
    return new Intl.NumberFormat("en-US").format(v);
  }
  return v;
}

const PDF_MAP: Record<string, string> = {
  "–": "-", "—": "-", "‘": "'", "’": "'", "“": '"', "”": '"', "→": "->", "…": "...", "•": "*", "\u00a0": " ",
};

/** The built-in PDF fonts are Latin-1 only; replace anything else so text never renders as garbage. */
export function pdfSafe(s: string): string {
  return s
    .replace(/[–—‘’“”→…•\u00a0]/g, (c) => PDF_MAP[c] ?? "?")
    .replace(/[^\u0020-\u007E\u00A1-\u00FF]/g, "?");
}

export function visibleCols(report: ReportData, target: "pdf" | "excel" | "screen") {
  const idx: number[] = [];
  report.columns.forEach((c, i) => {
    const on = target === "excel" ? c.inExcel !== false : c.inPdf !== false;
    if (on) idx.push(i);
  });
  return idx;
}

export function orientationLabel(o: Orientation): string {
  return o === "landscape" ? "A4 Landscape" : "A4 Portrait";
}
