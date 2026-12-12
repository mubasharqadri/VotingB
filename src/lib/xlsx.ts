import { strToU8, zipSync } from "fflate";
import { ORG_NAME, orientationLabel, visibleCols, type Cell, type PrintMeta, type ReportData } from "./report-format";

/**
 * Minimal, dependency-light XLSX writer (Office Open XML via fflate).
 * Produces a print-ready sheet: A4, portrait/landscape, fit to one page wide,
 * repeating header row, and a print header/footer with
 * "Printed by", "Print time" and "Page X of Y".
 */

const NS = "http://schemas.openxmlformats.org/spreadsheetml/2006/main";
const DECL = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';

const esc = (s: string) =>
  s
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

function colName(index: number): string {
  let n = index + 1;
  let s = "";
  while (n > 0) {
    const m = (n - 1) % 26;
    s = String.fromCharCode(65 + m) + s;
    n = Math.floor((n - 1) / 26);
  }
  return s;
}

// Style ids (see styles.xml below)
const S = { title: 1, meta: 2, head: 3, left: 4, int: 5, pct: 6, totText: 7, totInt: 8, totPct: 9, center: 10, right: 11 };

function cell(ref: string, v: Cell | undefined, style: number): string {
  if (v === null || v === undefined || v === "") return `<c r="${ref}" s="${style}"/>`;
  if (typeof v === "number" && Number.isFinite(v)) return `<c r="${ref}" s="${style}"><v>${v}</v></c>`;
  return `<c r="${ref}" s="${style}" t="inlineStr"><is><t xml:space="preserve">${esc(String(v))}</t></is></c>`;
}

const STYLES = `${DECL}<styleSheet xmlns="${NS}">
<numFmts count="1"><numFmt numFmtId="164" formatCode="0.0%"/></numFmts>
<fonts count="5">
<font><sz val="10"/><name val="Calibri"/></font>
<font><b/><sz val="14"/><color rgb="FF312E81"/><name val="Calibri"/></font>
<font><i/><sz val="9"/><color rgb="FF64748B"/><name val="Calibri"/></font>
<font><b/><sz val="10"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font>
<font><b/><sz val="10"/><name val="Calibri"/></font>
</fonts>
<fills count="4">
<fill><patternFill patternType="none"/></fill>
<fill><patternFill patternType="gray125"/></fill>
<fill><patternFill patternType="solid"><fgColor rgb="FF3730A3"/><bgColor indexed="64"/></patternFill></fill>
<fill><patternFill patternType="solid"><fgColor rgb="FFE2E8F0"/><bgColor indexed="64"/></patternFill></fill>
</fills>
<borders count="2">
<border><left/><right/><top/><bottom/><diagonal/></border>
<border><left style="thin"><color rgb="FFCBD5E1"/></left><right style="thin"><color rgb="FFCBD5E1"/></right><top style="thin"><color rgb="FFCBD5E1"/></top><bottom style="thin"><color rgb="FFCBD5E1"/></bottom><diagonal/></border>
</borders>
<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
<cellXfs count="12">
<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>
<xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/>
<xf numFmtId="0" fontId="2" fillId="0" borderId="0" xfId="0" applyFont="1"/>
<xf numFmtId="0" fontId="3" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>
<xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyAlignment="1"><alignment horizontal="left" vertical="top"/></xf>
<xf numFmtId="3" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="top"/></xf>
<xf numFmtId="164" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="top"/></xf>
<xf numFmtId="0" fontId="4" fillId="3" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1"/>
<xf numFmtId="3" fontId="4" fillId="3" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right"/></xf>
<xf numFmtId="164" fontId="4" fillId="3" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right"/></xf>
<xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="top"/></xf>
<xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="top"/></xf>
</cellXfs>
<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>
</styleSheet>`;

/** Escape text for Excel print header/footer codes ('&' is the control character). */
const hf = (s: string, max = 90) => esc(s.slice(0, max).replace(/&/g, "&&"));

const HEADER_ROW = 5;

export function buildXlsx(report: ReportData, meta: PrintMeta): Uint8Array {
  const idx = visibleCols(report, "excel");
  const cols = idx.map((i) => report.columns[i]);
  const sheetName = report.title.replace(/[[\]:*?/\\]/g, " ").slice(0, 31) || "Report";
  const lastCol = colName(Math.max(0, cols.length - 1));

  const styleFor = (c: (typeof cols)[number], totals: boolean) => {
    if (c.type === "int") return totals ? S.totInt : S.int;
    if (c.type === "pct") return totals ? S.totPct : S.pct;
    if (totals) return S.totText;
    return c.align === "center" ? S.center : c.align === "right" ? S.right : S.left;
  };

  const rowsXml: string[] = [];
  const row = (r: number, cells: string, ht?: number) =>
    rowsXml.push(`<row r="${r}"${ht ? ` ht="${ht}" customHeight="1"` : ""}>${cells}</row>`);

  row(1, cell("A1", `${ORG_NAME} — ${report.title}`, S.title), 22);
  row(2, cell("A2", report.subtitle ?? "", S.meta));
  row(3, cell("A3", `Printed by: ${meta.printedBy}   |   Print time: ${meta.printedAt}   |   ${orientationLabel(meta.orientation)}`, S.meta));
  if (report.totalRecords !== undefined && report.totalRecords > report.rows.length)
    row(4, cell("A4", `Showing first ${report.rows.length.toLocaleString("en-US")} of ${report.totalRecords.toLocaleString("en-US")} records.`, S.meta));

  row(HEADER_ROW, cols.map((c, ci) => cell(`${colName(ci)}${HEADER_ROW}`, c.label, S.head)).join(""), 32);

  let r = HEADER_ROW + 1;
  for (const data of report.rows) {
    row(r, cols.map((c, ci) => cell(`${colName(ci)}${r}`, data[idx[ci]], styleFor(c, false))).join(""));
    r++;
  }
  const lastDataRow = r - 1;
  if (report.totals) {
    const t = report.totals;
    row(r, cols.map((c, ci) => cell(`${colName(ci)}${r}`, t[idx[ci]], styleFor(c, true))).join(""));
    r++;
  }
  for (const note of report.notes ?? []) {
    r++;
    row(r, cell(`A${r}`, note, S.meta));
  }

  const colsXml = cols.map((c, i) => `<col min="${i + 1}" max="${i + 1}" width="${Math.max(6, c.width)}" customWidth="1"/>`).join("");
  const landscape = meta.orientation === "landscape";
  const title = hf(`${report.title}`, 70);

  const sheet = `${DECL}<worksheet xmlns="${NS}">
<sheetPr><pageSetUpPr fitToPage="1"/></sheetPr>
<dimension ref="A1:${lastCol}${r}"/>
<sheetViews><sheetView workbookViewId="0" showGridLines="0"><pane ySplit="${HEADER_ROW}" topLeftCell="A${HEADER_ROW + 1}" activePane="bottomLeft" state="frozen"/><selection pane="bottomLeft" activeCell="A${HEADER_ROW + 1}" sqref="A${HEADER_ROW + 1}"/></sheetView></sheetViews>
<sheetFormatPr defaultRowHeight="15"/>
<cols>${colsXml}</cols>
<sheetData>${rowsXml.join("")}</sheetData>
${report.rows.length ? `<autoFilter ref="A${HEADER_ROW}:${lastCol}${lastDataRow}"/>` : ""}
<pageMargins left="0.4" right="0.4" top="0.9" bottom="0.75" header="0.35" footer="0.3"/>
<pageSetup paperSize="9" orientation="${landscape ? "landscape" : "portrait"}" fitToWidth="1" fitToHeight="0"/>
<headerFooter><oddHeader>&amp;L&amp;"Calibri,Bold"&amp;9 ${title}&amp;R&amp;"Calibri,Regular"&amp;8 Printed by: ${hf(meta.printedBy, 40)}   Print time: ${hf(meta.printedAt, 40)}</oddHeader><oddFooter>&amp;L&amp;8 ${hf(ORG_NAME, 60)}&amp;C&amp;9 Page &amp;P of &amp;N&amp;R&amp;8 ${hf(orientationLabel(meta.orientation))}</oddFooter></headerFooter>
</worksheet>`;

  const safeName = sheetName.replace(/'/g, "''");
  const workbook = `${DECL}<workbook xmlns="${NS}" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
<bookViews><workbookView xWindow="0" yWindow="0" windowWidth="24000" windowHeight="12000"/></bookViews>
<sheets><sheet name="${esc(sheetName)}" sheetId="1" r:id="rId1"/></sheets>
<definedNames><definedName name="_xlnm.Print_Titles" localSheetId="0">'${esc(safeName)}'!$${HEADER_ROW}:$${HEADER_ROW}</definedName></definedNames>
</workbook>`;

  const files: Record<string, Uint8Array> = {
    "[Content_Types].xml": strToU8(`${DECL}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>`),
    "_rels/.rels": strToU8(`${DECL}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`),
    "xl/workbook.xml": strToU8(workbook),
    "xl/_rels/workbook.xml.rels": strToU8(`${DECL}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`),
    "xl/styles.xml": strToU8(STYLES),
    "xl/worksheets/sheet1.xml": strToU8(sheet),
  };
  return zipSync(files, { level: 6 });
}
