import Link from "next/link";
import { Card, EmptyState, PageHeader, Pagination, btnPrimary, btnSecondary, inputCls, tdCls, thCls } from "@/components/ui";
import { fmtDate } from "@/lib/format";
import { listConstituencyOptions, listTransfers } from "@/lib/queries";

export const metadata = { title: "Vote Transfers" };

export default async function TransfersPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const page = Math.max(1, Number(sp.page) || 1);
  const constituency = sp.constituency || undefined;
  const [{ rows, total, pages, size }, cons] = await Promise.all([listTransfers(page, constituency), listConstituencyOptions()]);
  const hrefFor = (p: number) => `/transfers?${constituency ? `constituency=${constituency}&` : ""}page=${p}`;

  return (
    <>
      <PageHeader
        title="Vote Transfers"
        subtitle="Every movement of a voter between constituencies. Transfer a vote from the voter’s profile."
      />
      <Card flush>
        <form method="get" className="flex flex-wrap items-end gap-3 border-b border-slate-100 p-5">
          <div className="w-72">
            <label className="mb-1 block text-xs font-medium text-slate-500" htmlFor="constituency">Constituency (from or to)</label>
            <select id="constituency" name="constituency" defaultValue={constituency ?? ""} className={inputCls}>
              <option value="">All constituencies</option>
              {cons.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.code} · {c.name}
                </option>
              ))}
            </select>
          </div>
          <button type="submit" className={btnPrimary}>Filter</button>
          <Link href="/transfers" className={btnSecondary}>Reset</Link>
        </form>
        {rows.length === 0 ? (
          <EmptyState title="No transfers recorded" text="Transfers appear here once a voter is moved to another constituency." />
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-100">
              <thead className="bg-slate-50/60">
                <tr>
                  <th className={thCls}>Effective</th>
                  <th className={thCls}>Voter</th>
                  <th className={thCls}>From</th>
                  <th className={thCls}>To</th>
                  <th className={thCls}>Reason</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.map((t) => (
                  <tr key={t.id} className="hover:bg-slate-50/70">
                    <td className={`${tdCls} whitespace-nowrap`}>{fmtDate(t.effectiveDate)}</td>
                    <td className={tdCls}>
                      <Link href={`/voters/${t.voterId}`} className="font-medium text-slate-900 hover:text-indigo-700">
                        {t.firstName} {t.lastName}
                      </Link>
                      <p className="font-mono text-xs text-slate-500">{t.voterNo}</p>
                    </td>
                    <td className={tdCls}>
                      {t.fromName}
                      <p className="text-xs text-slate-500">{t.fromCode}</p>
                    </td>
                    <td className={tdCls}>
                      {t.toName}
                      <p className="text-xs text-slate-500">{t.toCode}</p>
                    </td>
                    <td className={tdCls}>
                      {t.reason}
                      {t.remarks && <p className="text-xs text-slate-500">{t.remarks}</p>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <Pagination page={page} pages={pages} total={total} pageSize={size} hrefFor={hrefFor} />
      </Card>
    </>
  );
}
