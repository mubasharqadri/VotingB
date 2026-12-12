import { getOperator } from "@/lib/operator";
import { buildPdf } from "@/lib/pdf";
import { getReportInfo } from "@/lib/report-catalogue";
import { printStamp, type Orientation } from "@/lib/report-format";
import { buildReport } from "@/lib/reports";
import { buildXlsx } from "@/lib/xlsx";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const XLSX_MIME = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

/**
 * GET /api/reports/:id?format=xlsx|pdf&orientation=portrait|landscape
 *   [&template=1]  (xlsx only: blank upload template)
 *   [&download=1]  (pdf: force download instead of opening in the viewer)
 * plus the registry filters for the "voters" report.
 */
export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const info = getReportInfo(id);
  if (!info) return new Response("Unknown report", { status: 404 });

  const sp = Object.fromEntries(new URL(req.url).searchParams.entries());
  const format = sp.format === "pdf" ? "pdf" : "xlsx";
  const template = sp.template === "1" && format === "xlsx";
  const orientation: Orientation | undefined =
    sp.orientation === "landscape" || sp.orientation === "portrait" ? sp.orientation : undefined;

  const report = await buildReport(id, sp, { template, limit: format === "pdf" ? 5000 : 50000 });
  if (!report) return new Response("Unknown report", { status: 404 });

  const meta = {
    printedBy: await getOperator(),
    printedAt: printStamp(),
    orientation: orientation ?? report.orientation,
  };
  const stamp = new Date().toISOString().slice(0, 10);
  const name = `${id}${template ? "-template" : ""}-${stamp}`;
  const noStore = { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" };

  if (format === "pdf") {
    const bytes = buildPdf(report, meta);
    return new Response(new Uint8Array(bytes), {
      headers: {
        ...noStore,
        "Content-Type": "application/pdf",
        "Content-Disposition": `${sp.download === "1" ? "attachment" : "inline"}; filename="${name}.pdf"`,
      },
    });
  }
  const bytes = buildXlsx(report, meta);
  return new Response(new Uint8Array(bytes), {
    headers: {
      ...noStore,
      "Content-Type": XLSX_MIME,
      "Content-Disposition": `attachment; filename="${name}.xlsx"`,
    },
  });
}
