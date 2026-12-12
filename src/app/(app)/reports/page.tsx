import ConfirmForm from "@/components/ConfirmForm";
import ReportActions from "@/components/ReportActions";
import { Alert, Card, PageHeader, btnDanger } from "@/components/ui";
import { resetTurnout } from "@/lib/actions";
import { getOperator } from "@/lib/operator";
import { visibleReports } from "@/lib/report-catalogue";
import { printStamp } from "@/lib/report-format";

export const metadata = { title: "Reports" };

export default async function ReportsPage() {
  const operator = await getOperator();
  return (
    <>
      <PageHeader
        title="Reports"
        subtitle={`Printed by ${operator} · ${printStamp()}`}
      />
      <Alert tone="info">
        Every report is available as a <strong>screen view</strong>, an <strong>Excel</strong> workbook and an <strong>A4 PDF</strong> (portrait or landscape).
        Pick the orientation first. Excel and PDF carry “Printed by”, “Print time” and “Page X of Y”. Printing directly from the browser screen is disabled — open the PDF and print from there.
      </Alert>

      {(
        [
          ["analytics", "Analytical reports", "Summaries by constituency, demographics and movement"],
          ["lists", "Lists & registers", "Detailed record listings (the registry list supports filters)"],
        ] as const
      ).map(([group, title, desc]) => (
        <Card key={group} title={title} description={desc} flush className="mb-6">
          <ul className="divide-y divide-slate-100">
            {visibleReports().filter((r) => r.group === group).map((r) => (
              <li key={r.id} className="flex flex-col gap-3 px-5 py-4 lg:flex-row lg:items-center lg:justify-between">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-slate-900">{r.title}</p>
                  <p className="mt-0.5 text-sm text-slate-500">{r.description}</p>
                </div>
                <ReportActions id={r.id} defaultOrientation={r.orientation} showView />
              </li>
            ))}
          </ul>
        </Card>
      ))}

      <div className="flex flex-col gap-3 rounded-xl border border-rose-200 bg-rose-50/50 p-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-sm font-semibold text-slate-900">Reset turnout counters</p>
          <p className="text-sm text-slate-600">Clears all recorded ballots to prepare the registry for a new election cycle.</p>
        </div>
        <ConfirmForm action={resetTurnout} message="Reset turnout for ALL constituencies? This cannot be undone.">
          <button type="submit" className={btnDanger}>
            Reset turnout
          </button>
        </ConfirmForm>
      </div>
    </>
  );
}
