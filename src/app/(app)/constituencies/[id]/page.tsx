import Link from "next/link";
import { notFound } from "next/navigation";
import ConfirmForm from "@/components/ConfirmForm";
import { StationForm } from "@/components/ConstituencyForms";
import { Donut } from "@/components/charts";
import { Alert, Card, PageHeader, ProgressBar, StatCard, btnDanger, btnPrimary, btnSecondary, tdCls, thCls } from "@/components/ui";
import { deleteConstituency, deleteStation } from "@/lib/actions";
import { fmtNumber, pct } from "@/lib/format";
import { getConstituency } from "@/lib/queries";

export const metadata = { title: "Constituency" };

export default async function ConstituencyPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const id = Number((await params).id);
  const sp = await searchParams;
  if (!Number.isInteger(id)) notFound();
  const c = await getConstituency(id);
  if (!c) notFound();
  const s = c.stats;

  return (
    <>
      <PageHeader
        title={c.name}
        subtitle={`${c.code} · ${c.region} · ${c.type} · ${c.seats} ${c.seats === 1 ? "seat" : "seats"}`}
        breadcrumbs={[{ label: "Constituencies", href: "/constituencies" }, { label: c.code }]}
        actions={
          <>
            <Link href={`/voters?constituency=${c.id}`} className={btnSecondary}>
              View voters
            </Link>
            <Link href={`/reports/voters?constituency=${c.id}`} className={btnSecondary}>
              Voter report
            </Link>
            <a href={`/api/reports/stations?constituency=${c.id}&format=pdf&orientation=landscape`} target="_blank" rel="noopener noreferrer" className={btnSecondary}>
              Stations PDF
            </a>
            <a href={`/api/reports/stations?constituency=${c.id}&format=xlsx&orientation=landscape`} className={btnSecondary}>
              Stations Excel
            </a>
            <Link href={`/voters/new?constituency=${c.id}`} className={btnPrimary}>
              + Register voter
            </Link>
            <ConfirmForm action={deleteConstituency.bind(null, c.id)} message={`Delete constituency ${c.name}? This is only possible if it has no voters.`}>
              <button type="submit" className={btnDanger}>
                Delete
              </button>
            </ConfirmForm>
          </>
        }
      />
      {sp.error === "has-voters" && (
        <Alert tone="error">This constituency still has registered voters. Transfer or delete them before deleting the constituency.</Alert>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Registered" value={s.registered} />
        <StatCard label="Eligible (active)" value={s.active} tone="emerald" hint={`${fmtNumber(s.pending)} pending verification`} />
        <StatCard label="Turnout" value={pct(s.voted, s.active)} tone="sky" hint={`${fmtNumber(s.voted)} ballots recorded`} />
        <StatCard label="Suspended / removed / deceased" value={s.suspended + s.removed + s.deceased} tone="rose" hint={`${s.suspended} suspended · ${s.removed} removed · ${s.deceased} deceased`} />
      </div>
      <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard label="Overseas voters" value={s.overseas} tone="sky" />
        <StatCard label="معذوری · Disability" value={s.disabled} tone="amber" />
        <StatCard label="Transfers in / out" value={`${s.transfersIn} / ${s.transfersOut}`} tone="indigo" hint="Votes moved to or from this constituency" />
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 xl:grid-cols-3">
        <Card title="Polling stations" description={`${c.stations.length} stations in this constituency`} flush className="xl:col-span-2">
          {c.stations.length === 0 ? (
            <p className="px-5 py-8 text-center text-sm text-slate-500">No polling stations yet. Add the first one below.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-100">
                <thead className="bg-slate-50/60">
                  <tr>
                    <th className={thCls}>Station</th>
                    <th className={`${thCls} text-right`}>Assigned</th>
                    <th className={`${thCls} w-44`}>Capacity use</th>
                    <th className={`${thCls} text-right`}>Voted</th>
                    <th className={thCls}></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {c.stations.map((st) => (
                    <tr key={st.id}>
                      <td className={tdCls}>
                        <Link href={`/voters?constituency=${c.id}&station=${st.id}`} className="font-medium text-slate-900 hover:text-indigo-700">
                          {st.name}
                        </Link>
                        <p className="text-xs text-slate-500">
                          {st.code} · {st.address || "No address"}
                        </p>
                      </td>
                      <td className={`${tdCls} text-right tabular-nums`}>{fmtNumber(st.assigned)}</td>
                      <td className={tdCls}>
                        <div className="flex items-center gap-2">
                          <ProgressBar value={st.assigned} max={st.capacity} color={st.assigned > st.capacity ? "bg-rose-500" : "bg-indigo-500"} />
                          <span className="w-16 text-right text-xs tabular-nums text-slate-500">/ {fmtNumber(st.capacity)}</span>
                        </div>
                      </td>
                      <td className={`${tdCls} text-right tabular-nums`}>{fmtNumber(st.voted)}</td>
                      <td className={`${tdCls} text-right`}>
                        <ConfirmForm
                          action={deleteStation.bind(null, c.id, st.id)}
                          message={`Remove ${st.name}? ${st.assigned} assigned voters will become unassigned.`}
                        >
                          <button type="submit" className="text-xs font-medium text-rose-600 hover:text-rose-800">
                            Remove
                          </button>
                        </ConfirmForm>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <div className="border-t border-slate-100 bg-slate-50/50 p-5">
            <p className="mb-3 text-sm font-semibold text-slate-900">Add polling station</p>
            <StationForm constituencyId={c.id} />
          </div>
        </Card>

        <Card title="Demographics" description="Gender split of registered voters">
          <Donut
            centerLabel="voters"
            centerValue={fmtNumber(s.registered)}
            data={[
              { label: "Female", value: s.female, color: "#6366f1" },
              { label: "Male", value: s.male, color: "#0ea5e9" },
              { label: "Other", value: s.other, color: "#f59e0b" },
            ]}
          />
        </Card>
      </div>
    </>
  );
}
