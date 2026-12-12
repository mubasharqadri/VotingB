import Link from "next/link";
import { Card, PageHeader, ProgressBar, StatCard, StatusBadge, btnPrimary, btnSecondary, thCls, tdCls } from "@/components/ui";
import { ColumnChart, Donut } from "@/components/charts";
import { AGE_BUCKETS, ELECTION_NAME, STATUS_LABEL } from "@/lib/constants";
import { fmtDateTime, fmtNumber, pct, pctNum } from "@/lib/format";
import { constituencySummaries, dashboardData } from "@/lib/queries";

export const metadata = { title: "Dashboard" };

const I = (p: { d: string }) => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    <path d={p.d} />
  </svg>
);

export default async function DashboardPage() {
  const [data, cons] = await Promise.all([dashboardData(), constituencySummaries()]);
  const { totals } = data;
  const genderMap = Object.fromEntries(data.genders.map((g) => [g.key, g.value]));
  const ageMap = Object.fromEntries(data.ages.map((a) => [a.bucket, a.value]));
  const statusMap = Object.fromEntries(data.statuses.map((s) => [s.key, s.value]));

  return (
    <>
      <PageHeader
        title="Registry Overview"
        subtitle={`Voter registration and turnout by constituency — ${ELECTION_NAME}`}
        actions={
          <>
            <Link href="/api/reports/voters?format=xlsx&orientation=landscape" prefetch={false} className={btnSecondary}>
              Export Excel
            </Link>
            <Link href="/voters/new" className={btnPrimary}>
              + Register voter
            </Link>
          </>
        }
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Registered voters"
          value={totals.registered}
          hint={`+${fmtNumber(totals.newThisMonth)} registered this month`}
          icon={<I d="M16 19v-1a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v1M9.5 10a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7ZM21 19v-1a4 4 0 0 0-3-3.9M15 3.1a3.5 3.5 0 0 1 0 6.8" />}
        />
        <StatCard
          label="Eligible (active)"
          value={totals.active}
          tone="emerald"
          hint={`${pct(totals.active, totals.registered)} of the roll`}
          icon={<I d="m5 12 4.5 4.5L19 7" />}
        />
        <StatCard
          label="Overall turnout"
          value={pct(totals.voted, totals.active)}
          tone="sky"
          hint={`${fmtNumber(totals.voted)} ballots recorded`}
          icon={<I d="M4 20V10m6 10V4m6 16v-7m5 7H3" />}
        />
        <StatCard
          label="Awaiting verification"
          value={totals.pending}
          tone="amber"
          hint={`${fmtNumber(totals.unassigned)} active voters without a polling station`}
          icon={<I d="M12 8v4l3 2m6-2a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z" />}
        />
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="NADRA verified"
          value={pct(totals.nadraVerified, totals.registered)}
          tone="emerald"
          hint={`${fmtNumber(totals.nadraVerified)} of ${fmtNumber(totals.registered)} CNICs`}
          icon={<I d="M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6l-8-3Zm-3 9 2 2 4-4" />}
        />
        <StatCard
          label="Biometrics enrolled"
          value={pct(totals.biometricEnrolled, totals.registered)}
          tone="indigo"
          hint={`${fmtNumber(totals.withPhoto)} photographs on file`}
          icon={<I d="M12 4a6 6 0 0 0-6 6v3M12 4a6 6 0 0 1 6 6v6M9 11v6a3 3 0 0 0 3 3M12 9a1 1 0 0 1 1 1v7" />}
        />
        <StatCard
          label="Overseas voters"
          value={totals.overseas}
          tone="sky"
          hint={`${pct(totals.overseas, totals.registered)} living abroad`}
          icon={<I d="M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Zm-9-9h18M12 3c2.5 2.5 3.5 5.5 3.5 9s-1 6.5-3.5 9c-2.5-2.5-3.5-5.5-3.5-9S9.500 5.500 12 3Z" />}
        />
        <StatCard
          label="معذوری · Disability"
          value={totals.disabled}
          tone="amber"
          hint="Voters needing assisted polling"
          icon={<I d="M12 5a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3Zm-3 5h6m-3 0v5l3 5m-3-5-3 5" />}
        />
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 xl:grid-cols-3">
        <Card
          title="Constituency breakdown"
          description="Registered voters and turnout among eligible voters"
          flush
          className="xl:col-span-2"
          action={
            <Link href="/constituencies" className="text-xs font-medium text-indigo-600 hover:text-indigo-800">
              View all →
            </Link>
          }
        >
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-100">
              <thead>
                <tr>
                  <th className={thCls}>Constituency</th>
                  <th className={`${thCls} text-right`}>Registered</th>
                  <th className={`${thCls} text-right`}>Eligible</th>
                  <th className={`${thCls} w-56`}>Turnout</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {cons.map((c) => (
                  <tr key={c.id} className="hover:bg-slate-50/70">
                    <td className={tdCls}>
                      <Link href={`/constituencies/${c.id}`} className="font-medium text-slate-900 hover:text-indigo-700">
                        {c.name}
                      </Link>
                      <p className="text-xs text-slate-500">
                        {c.code} · {c.region}
                      </p>
                    </td>
                    <td className={`${tdCls} text-right tabular-nums`}>{fmtNumber(c.registered)}</td>
                    <td className={`${tdCls} text-right tabular-nums`}>{fmtNumber(c.active)}</td>
                    <td className={tdCls}>
                      <div className="flex items-center gap-3">
                        <ProgressBar value={c.voted} max={c.active} color={pctNum(c.voted, c.active) >= 65 ? "bg-emerald-500" : "bg-indigo-500"} />
                        <span className="w-12 text-right text-xs font-medium tabular-nums text-slate-700">{pct(c.voted, c.active)}</span>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>

        <Card title="Voter status" description="Registration lifecycle">
          <ul className="space-y-4">
            {["active", "pending", "suspended", "removed", "deceased"].map((s) => (
              <li key={s}>
                <div className="mb-1.5 flex items-center justify-between">
                  <StatusBadge status={s} />
                  <span className="text-sm tabular-nums text-slate-700">
                    {fmtNumber(statusMap[s] ?? 0)}
                    <span className="ml-1.5 text-xs text-slate-400">{pct(statusMap[s] ?? 0, totals.registered)}</span>
                  </span>
                </div>
                <ProgressBar
                  value={statusMap[s] ?? 0}
                  max={totals.registered}
                  color={{ active: "bg-emerald-500", pending: "bg-amber-500", suspended: "bg-orange-500", removed: "bg-rose-500", deceased: "bg-slate-500" }[s]}
                />
                <Link href={`/voters?status=${s}`} className="sr-only">
                  {STATUS_LABEL[s]}
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2 xl:grid-cols-3">
        <Card title="Gender distribution">
          <Donut
            centerLabel="voters"
            centerValue={fmtNumber(totals.registered)}
            data={[
              { label: "Female", value: genderMap.female ?? 0, color: "#6366f1" },
              { label: "Male", value: genderMap.male ?? 0, color: "#0ea5e9" },
              { label: "Other", value: genderMap.other ?? 0, color: "#f59e0b" },
            ]}
          />
        </Card>
        <Card title="Age profile" description="Registered voters by age group">
          <ColumnChart data={AGE_BUCKETS.map((b) => ({ label: b, value: ageMap[b] ?? 0 }))} color="bg-sky-500" />
        </Card>
        <Card title="Registration trend" description="New registrations, last 6 months">
          <ColumnChart data={data.trend.map((t) => ({ label: t.month, value: t.value }))} color="bg-indigo-500" />
        </Card>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card title="Overseas voters by country" description="Pakistanis registered while living abroad" flush action={<Link href="/voters?residence=abroad" className="text-xs font-medium text-indigo-600 hover:text-indigo-800">View voters →</Link>}>
          {data.overseas.length === 0 ? (
            <p className="px-5 py-6 text-sm text-slate-500">No overseas voters recorded.</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {data.overseas.map((o) => (
                <li key={o.country} className="flex items-center gap-3 px-5 py-2.5">
                  <span className="w-40 shrink-0 truncate text-sm text-slate-800">{o.country}</span>
                  <ProgressBar value={o.value} max={data.overseas[0].value} color="bg-sky-500" />
                  <span className="w-8 text-right text-sm tabular-nums text-slate-700">{o.value}</span>
                </li>
              ))}
            </ul>
          )}
        </Card>
        <Card title="Registry alerts" description="Items that need attention" flush>
          <ul className="divide-y divide-slate-100 text-sm">
            <li className="flex items-center justify-between px-5 py-3">
              <span className="text-slate-700">Active voters with an expired CNIC</span>
              <Link href="/voters?status=active&sort=cnic" className="font-semibold tabular-nums text-rose-600 hover:underline">{fmtNumber(totals.cnicExpired)}</Link>
            </li>
            <li className="flex items-center justify-between px-5 py-3">
              <span className="text-slate-700">Pending NADRA verification</span>
              <Link href="/voters?nadra=unverified" className="font-semibold tabular-nums text-amber-600 hover:underline">{fmtNumber(totals.registered - totals.nadraVerified)}</Link>
            </li>
            <li className="flex items-center justify-between px-5 py-3">
              <span className="text-slate-700">Deceased voters struck off the roll</span>
              <Link href="/voters?status=deceased" className="font-semibold tabular-nums text-slate-700 hover:underline">{fmtNumber(totals.deceased)}</Link>
            </li>
            <li className="flex items-center justify-between px-5 py-3">
              <span className="text-slate-700">Constituency transfers recorded</span>
              <Link href="/transfers" className="font-semibold tabular-nums text-indigo-600 hover:underline">{fmtNumber(totals.transfers)}</Link>
            </li>
          </ul>
        </Card>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card title="Recent registrations" flush action={<Link href="/voters" className="text-xs font-medium text-indigo-600 hover:text-indigo-800">Open registry →</Link>}>
          <ul className="divide-y divide-slate-100">
            {data.recent.map((v) => (
              <li key={v.id} className="flex items-center justify-between gap-3 px-5 py-3">
                <div className="min-w-0">
                  <Link href={`/voters/${v.id}`} className="block truncate text-sm font-medium text-slate-900 hover:text-indigo-700">
                    {v.firstName} {v.lastName}
                  </Link>
                  <p className="text-xs text-slate-500">
                    {v.voterNo} · {fmtDateTime(v.registeredAt)}
                  </p>
                </div>
                <StatusBadge status={v.status} />
              </li>
            ))}
          </ul>
        </Card>
        <Card title="Latest activity" flush action={<Link href="/audit" className="text-xs font-medium text-indigo-600 hover:text-indigo-800">Audit log →</Link>}>
          <ul className="divide-y divide-slate-100">
            {data.activity.map((a) => (
              <li key={a.id} className="px-5 py-3">
                <p className="text-sm text-slate-700">{a.description}</p>
                <p className="mt-0.5 text-xs text-slate-400">{fmtDateTime(a.createdAt)}</p>
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </>
  );
}
