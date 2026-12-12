import Link from "next/link";
import { Card, PageHeader, Pagination, tdCls, thCls } from "@/components/ui";
import { cx, fmtDateTime } from "@/lib/format";
import { listAudit } from "@/lib/queries";

export const metadata = { title: "Audit Log" };

const actionStyle: Record<string, string> = {
  create: "bg-emerald-50 text-emerald-700",
  update: "bg-sky-50 text-sky-700",
  delete: "bg-rose-50 text-rose-700",
  status: "bg-amber-50 text-amber-700",
  turnout: "bg-indigo-50 text-indigo-700",
  seed: "bg-slate-100 text-slate-600",
  transfer: "bg-violet-50 text-violet-700",
  verify: "bg-teal-50 text-teal-700",
  import: "bg-cyan-50 text-cyan-700",
};

const entities = [
  { v: "", l: "All" },
  { v: "voter", l: "Voters" },
  { v: "constituency", l: "Constituencies" },
  { v: "station", l: "Stations" },
  { v: "system", l: "System" },
];

export default async function AuditPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const page = Math.max(1, Number(sp.page) || 1);
  const entity = sp.entity || undefined;
  const { rows, total, pages } = await listAudit(page, entity);
  const hrefFor = (p: number) => `/audit?${entity ? `entity=${entity}&` : ""}page=${p}`;

  return (
    <>
      <PageHeader title="Audit Log" subtitle="An immutable record of every change made to the registry." />
      <div className="mb-4 flex flex-wrap gap-2">
        {entities.map((e) => (
          <Link
            key={e.v}
            href={e.v ? `/audit?entity=${e.v}` : "/audit"}
            className={cx(
              "rounded-full border px-3 py-1 text-sm",
              (entity ?? "") === e.v ? "border-indigo-600 bg-indigo-600 text-white" : "border-slate-300 bg-white text-slate-600 hover:bg-slate-50",
            )}
          >
            {e.l}
          </Link>
        ))}
      </div>
      <Card flush>
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-100">
            <thead className="bg-slate-50/60">
              <tr>
                <th className={thCls}>Time</th>
                <th className={thCls}>Action</th>
                <th className={thCls}>Entity</th>
                <th className={thCls}>Operator</th>
                <th className={thCls}>Description</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map((r) => (
                <tr key={r.id}>
                  <td className={`${tdCls} whitespace-nowrap text-xs text-slate-500`}>{fmtDateTime(r.createdAt)}</td>
                  <td className={tdCls}>
                    <span className={cx("rounded-full px-2 py-0.5 text-xs font-medium capitalize", actionStyle[r.action] ?? "bg-slate-100 text-slate-600")}>
                      {r.action}
                    </span>
                  </td>
                  <td className={`${tdCls} text-xs capitalize`}>
                    {r.entity === "voter" && r.entityId ? (
                      <Link href={`/voters/${r.entityId}`} className="text-indigo-700 hover:underline">
                        voter #{r.entityId}
                      </Link>
                    ) : (
                      r.entity
                    )}
                  </td>
                  <td className={`${tdCls} whitespace-nowrap text-xs text-slate-500`}>{r.actor || "—"}</td>
                  <td className={tdCls}>{r.description}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <Pagination page={page} pages={pages} total={total} pageSize={25} hrefFor={hrefFor} />
      </Card>
    </>
  );
}
