import { jsPDF } from "jspdf";
import { autoTable } from "jspdf-autotable";
import { ORG_NAME, fmtCell, orientationLabel, pdfSafe, visibleCols, type PrintMeta, type ReportData } from "./report-format";

const MARGIN_X = 10;
const TOP = 29; // table starts below the running header
const BOTTOM = 15;

/**
 * Builds an A4 PDF. Every page carries, at the top: organisation, report title,
 * criteria, "Printed by" and "Print time"; at the bottom: "Page N of M".
 */
export function buildPdf(report: ReportData, meta: PrintMeta): Uint8Array {
  const landscape = meta.orientation === "landscape";
  const doc = new jsPDF({ orientation: meta.orientation, unit: "mm", format: "a4", compress: true });
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const usable = pageW - MARGIN_X * 2;

  doc.setProperties({
    title: report.title,
    subject: ORG_NAME,
    author: meta.printedBy,
    creator: "VoteRoll",
  });

  const idx = visibleCols(report, "pdf");
  const cols = idx.map((i) => report.columns[i]);
  const sumW = cols.reduce((s, c) => s + Math.max(6, c.width), 0);
  const fontSize = cols.length > 14 ? 6 : cols.length > 9 ? (landscape ? 7 : 6.2) : landscape ? 8 : 7.5;

  const columnStyles: Record<number, { cellWidth: number; halign: "left" | "center" | "right" }> = {};
  cols.forEach((c, i) => {
    columnStyles[i] = {
      cellWidth: (usable * Math.max(6, c.width)) / sumW,
      halign: c.type === "int" || c.type === "pct" ? "right" : (c.align ?? "left"),
    };
  });

  const toText = (c: (typeof cols)[number], v: ReportData["rows"][number][number]) => pdfSafe(fmtCell(c, v));
  const body = report.rows.length
    ? report.rows.map((r) => cols.map((c, ci) => toText(c, r[idx[ci]])))
    : [[{ content: "No records match the selected criteria.", colSpan: cols.length, styles: { halign: "center" as const, fontStyle: "italic" as const } }]];

  const blockH = report.headline ? 44 : 0; // photo + headline block above the table on page 1
  autoTable(doc, {
    startY: TOP + blockH,
    margin: { top: TOP, left: MARGIN_X, right: MARGIN_X, bottom: BOTTOM },
    tableWidth: usable,
    head: [cols.map((c) => pdfSafe(c.label))],
    body,
    foot: report.totals
      ? [
          cols.map((c, ci) => ({
            content: toText(c, report.totals?.[idx[ci]] ?? null),
            styles: { halign: columnStyles[ci].halign },
          })),
        ]
      : undefined,
    showHead: "everyPage",
    showFoot: "lastPage",
    theme: "grid",
    styles: { font: "helvetica", fontSize, cellPadding: 1.3, lineColor: [203, 213, 225], lineWidth: 0.1, textColor: [30, 41, 59], overflow: "linebreak", valign: "middle" },
    headStyles: { fillColor: [55, 48, 163], textColor: 255, fontStyle: "bold", halign: "center" },
    footStyles: { fillColor: [226, 232, 240], textColor: [15, 23, 42], fontStyle: "bold" },
    alternateRowStyles: { fillColor: [248, 250, 252] },
    columnStyles,
  });

  // Notes after the table
  const last = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable;
  if (report.notes?.length) {
    let y = (last?.finalY ?? TOP) + 5;
    doc.setFont("helvetica", "italic").setFontSize(7).setTextColor(100, 116, 139);
    for (const n of report.notes) {
      const lines = doc.splitTextToSize(pdfSafe(n), usable) as string[];
      if (y + lines.length * 3.2 > pageH - BOTTOM) {
        doc.addPage();
        y = TOP;
      }
      doc.text(lines, MARGIN_X, y);
      y += lines.length * 3.2 + 1;
    }
  }

  // Running header and footer on every page (total page count is now known)
  const total = doc.getNumberOfPages();
  for (let p = 1; p <= total; p++) {
    doc.setPage(p);
    // --- header
    doc.setTextColor(30, 41, 59).setFont("helvetica", "bold").setFontSize(8.5);
    doc.text(pdfSafe(ORG_NAME), MARGIN_X, 8);
    doc.setFont("helvetica", "normal").setFontSize(7.5);
    doc.text(pdfSafe(`Printed by: ${meta.printedBy}`), pageW - MARGIN_X, 8, { align: "right" });
    doc.setFont("helvetica", "bold").setFontSize(13).setTextColor(49, 46, 129);
    doc.text(pdfSafe(report.title), MARGIN_X, 14.5);
    doc.setFont("helvetica", "normal").setFontSize(7.5).setTextColor(30, 41, 59);
    doc.text(pdfSafe(`Print time: ${meta.printedAt}`), pageW - MARGIN_X, 13, { align: "right" });
    doc.setFontSize(7).setTextColor(100, 116, 139);
    const sub = doc.splitTextToSize(pdfSafe(report.subtitle ?? ""), usable - 2) as string[];
    doc.text(sub.slice(0, 2), MARGIN_X, 19.5);
    doc.setDrawColor(55, 48, 163).setLineWidth(0.4).line(MARGIN_X, 25, pageW - MARGIN_X, 25);
    if (p === 1 && report.headline) {
      const boxW = 32;
      const boxH = 40;
      const top = TOP + 1;
      let drawn = false;
      if (report.image) {
        try {
          const props = doc.getImageProperties(report.image.data);
          const ratio = Math.min(boxW / props.width, boxH / props.height);
          doc.addImage(report.image.data, report.image.format, MARGIN_X, top, props.width * ratio, props.height * ratio);
          drawn = true;
        } catch {
          drawn = false;
        }
      }
      doc.setDrawColor(148, 163, 184).setLineWidth(0.2).rect(MARGIN_X, top, boxW, boxH);
      if (!drawn) doc.setFont("helvetica", "italic").setFontSize(7).setTextColor(148, 163, 184).text("No photograph", MARGIN_X + boxW / 2, top + boxH / 2, { align: "center" });
      const x = MARGIN_X + boxW + 6;
      report.headline.forEach((line, i) => {
        doc.setFont("helvetica", i === 0 ? "bold" : "normal").setFontSize(i === 0 ? 14 : 9).setTextColor(i === 0 ? 49 : 51, i === 0 ? 46 : 65, i === 0 ? 129 : 85);
        doc.text(pdfSafe(line), x, top + 6 + (i === 0 ? 0 : 3) + i * 6.2);
      });
    }
    // --- footer
    doc.setDrawColor(203, 213, 225).setLineWidth(0.2).line(MARGIN_X, pageH - 11, pageW - MARGIN_X, pageH - 11);
    doc.setFont("helvetica", "normal").setFontSize(7).setTextColor(100, 116, 139);
    doc.text(pdfSafe(`${report.id} · ${orientationLabel(meta.orientation)} · Confidential — contains personal data`), MARGIN_X, pageH - 7);
    doc.setFont("helvetica", "bold").setFontSize(8).setTextColor(30, 41, 59);
    doc.text(`Page ${p} of ${total}`, pageW - MARGIN_X, pageH - 7, { align: "right" });
  }

  return new Uint8Array(doc.output("arraybuffer"));
}
