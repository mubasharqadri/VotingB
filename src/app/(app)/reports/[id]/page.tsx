import { notFound } from "next/navigation";
import ReportActions from "@/components/ReportActions";
import VoterFilters from "@/components/VoterFilters";
import { Card, PageHeader, tdCls, thCls } from "@/components/ui";
import { cx } from "@/lib/format";
import { getOperator } from "@/lib/operator";
import { listConstituencyOptions, listStationOptions } from "@/lib/queries";
import { getReportInfo } from "@/lib/report-catalogue";
import { fmtCell, orientationLabel, printStamp, visibleCols } from "@/lib/report-format";
import { buildReport } from "@/lib/reports";

const SCREEN_ROWS = 500;

export default async function ReportScreenPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { id } = await params;
  const raw = await searchParams;
  const info = getReportInfo(id);
  if (!info) notFound();
  const sp: Record<string, string | undefined> = {};
  for (const [k, v] of Object.entries(raw)) sp[k] = Array.isArray(v) ? v[0] : v;

  const [report, operator] = await Promise.all([buildReport(id, sp, { limit: SCREEN_ROWS }), getOperator()]);
  if (!report) notFound();

  const idx = visibleCols(report, "pdf");
  const cols = idx.map((i) => report.columns[i]);
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(sp)) if (v) qs.set(k, v);
  const query = qs.toString();
  const [cons, stations] = info.filters ? await Promise.all([listConstituencyOptions(), listStationOptions()]) : [[], []];

  return (
    <>
      <PageHeader
        title={report.title}
        breadcrumbs={[{ label: "Reports", href: "/reports" }, { label: report.title }]}
        actions={<ReportActions id={id} query={query} defaultOrientation={report.orientation} />}
      />

      <Card flush>
        {info.filters && <VoterFilters values={sp} constituencies={cons} stations={stations} action="/reports/voters" />}
        <div className="border-b border-slate-100 px-5 py-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-indigo-700">VoteRoll — Constituency Voter Registry</p>
          <h2 className="mt-0.5 text-lg font-semibold text-slate-900">{report.title}</h2>
          {report.subtitle && <p className="mt-0.5 text-sm text-slate-500">{report.subtitle}</p>}
          <p className="mt-2 text-xs text-slate-500">
            Printed by <span className="font-medium text-slate-700">{operator}</span> · Print time{" "}
            <span className="font-medium text-slate-700">{printStamp()}</span> · Default layout {orientationLabel(report.orientation)}
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-100">
            <thead className="bg-slate-50">
              <tr>
                {cols.map((c) => (
                  <th key={c.label} className={cx(thCls, (c.type === "int" || c.type === "pct" || c.align === "right") && "text-right", c.align === "center" && "text-center")}>
                    {c.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {report.rows.length === 0 && (
                <tr>
                  <td colSpan={cols.length} className="px-5 py-10 text-center text-sm text-slate-500">
                    No records match the selected criteria.
                  </td>
                </tr>
              )}
              {report.rows.map((r, ri) => (
                <tr key={ri} className="hover:bg-slate-50/70">
                  {cols.map((c, ci) => (
                    <td key={c.label} className={cx(tdCls, "py-2", (c.type === "int" || c.type === "pct" || c.align === "right") && "text-right tabular-nums", c.align === "center" && "text-center")}>
                      {fmtCell(c, r[idx[ci]])}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
            {report.totals && (
              <tfoot className="bg-slate-100 font-semibold">
                <tr>
                  {cols.map((c, ci) => (
                    <td key={c.label} className={cx(tdCls, (c.type === "int" || c.type === "pct" || c.align === "right") && "text-right tabular-nums")}>
                      {fmtCell(c, report.totals?.[idx[ci]] ?? null)}
                    </td>
                  ))}
                </tr>
              </tfoot>
            )}
          </table>
        </div>
        <div className="border-t border-slate-100 px-5 py-3 text-xs text-slate-500">
          {report.totalRecords !== undefined && report.totalRecords > report.rows.length
            ? `Screen view shows the first ${report.rows.length.toLocaleString("en-US")} of ${report.totalRecords.toLocaleString("en-US")} records. Excel contains up to 50,000 and PDF up to 5,000.`
            : `${report.rows.length.toLocaleString("en-US")} row${report.rows.length === 1 ? "" : "s"}.`}{" "}
          Excel and PDF add “Printed by”, “Print time” and “Page X of Y”.
        </div>
      </Card>
    </>
  );
}
