import Link from "next/link";
import { Card, PageHeader, ProgressBar, btnPrimary } from "@/components/ui";
import { fmtNumber, pct } from "@/lib/format";
import { constituencySummaries } from "@/lib/queries";

export const metadata = { title: "Constituencies" };

const typeStyle: Record<string, string> = {
  National: "bg-indigo-50 text-indigo-700",
  Provincial: "bg-sky-50 text-sky-700",
  Municipal: "bg-violet-50 text-violet-700",
};

export default async function ConstituenciesPage() {
  const cons = await constituencySummaries();
  const total = cons.reduce((s, c) => s + c.registered, 0);
  return (
    <>
      <PageHeader
        title="Constituencies"
        subtitle={`${cons.length} electoral constituencies · ${fmtNumber(total)} registered voters`}
        actions={
          <Link href="/constituencies/new" className={btnPrimary}>
            + New constituency
          </Link>
        }
      />
      <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
        {cons.map((c) => (
          <Link key={c.id} href={`/constituencies/${c.id}`} className="group block">
            <Card className="h-full transition group-hover:border-indigo-300 group-hover:shadow-md">
              <div className="flex items-start justify-between">
                <div>
                  <p className="font-mono text-xs font-semibold text-slate-500">{c.code}</p>
                  <h3 className="mt-0.5 text-lg font-semibold text-slate-900 group-hover:text-indigo-700">{c.name}</h3>
                  <p className="text-sm text-slate-500">{c.region}</p>
                </div>
                <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${typeStyle[c.type] ?? "bg-slate-100 text-slate-600"}`}>{c.type}</span>
              </div>
              <div className="mt-5 grid grid-cols-3 gap-3 border-y border-slate-100 py-4 text-center">
                <div>
                  <p className="text-xl font-semibold tabular-nums text-slate-900">{fmtNumber(c.registered)}</p>
                  <p className="text-xs text-slate-500">Voters</p>
                </div>
                <div>
                  <p className="text-xl font-semibold tabular-nums text-slate-900">{c.stations}</p>
                  <p className="text-xs text-slate-500">Stations</p>
                </div>
                <div>
                  <p className="text-xl font-semibold tabular-nums text-slate-900">{c.seats}</p>
                  <p className="text-xs text-slate-500">{c.seats === 1 ? "Seat" : "Seats"}</p>
                </div>
              </div>
              <div className="mt-4">
                <div className="mb-1.5 flex justify-between text-xs">
                  <span className="text-slate-500">Turnout</span>
                  <span className="font-medium text-slate-700">{pct(c.voted, c.active)}</span>
                </div>
                <ProgressBar value={c.voted} max={c.active} />
              </div>
            </Card>
          </Link>
        ))}
      </div>
    </>
  );
}
