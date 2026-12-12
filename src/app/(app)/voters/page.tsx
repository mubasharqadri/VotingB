import Link from "next/link";
import VoterFilters from "@/components/VoterFilters";
import { Alert, Avatar, BioBadge, Card, CnicBadge, EmptyState, NadraBadge, PageHeader, Pagination, StatusBadge, VotedBadge, btnPrimary, btnSecondary, photoUrl, tdCls, thCls } from "@/components/ui";
import { PAGE_SIZE } from "@/lib/constants";
import { ageFromDob, fmtDate, initials } from "@/lib/format";
import { listConstituencyOptions, listStationOptions, listVoters } from "@/lib/queries";

export const metadata = { title: "Voter Registry" };

type SP = Record<string, string | string[] | undefined>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

export default async function VotersPage({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const filters = {
    q: one(sp.q),
    constituency: one(sp.constituency),
    station: one(sp.station),
    status: one(sp.status),
    gender: one(sp.gender),
    voted: one(sp.voted),
    residence: one(sp.residence),
    disability: one(sp.disability),
    nadra: one(sp.nadra),
    biometric: one(sp.biometric),
    sort: one(sp.sort),
  };
  const page = Math.max(1, Number(one(sp.page)) || 1);
  const [{ rows, total, pages }, cons, stations] = await Promise.all([
    listVoters({ ...filters, page }),
    listConstituencyOptions(),
    listStationOptions(),
  ]);

  const qs = new URLSearchParams();
  Object.entries(filters).forEach(([k, v]) => v && qs.set(k, v));
  const base = qs.toString();
  const hrefFor = (p: number) => `/voters?${base}${base ? "&" : ""}page=${p}`;

  return (
    <>
      <PageHeader
        title="Voter Registry"
        subtitle="Search, filter and manage every registered voter across all constituencies."
        actions={
          <>
            <Link href={`/reports/voters${base ? `?${base}` : ""}`} className={btnSecondary}>
              Report (screen / PDF)
            </Link>
            <Link href={`/api/reports/voters?${base}${base ? "&" : ""}format=xlsx&orientation=landscape`} className={btnSecondary} prefetch={false}>
              Export Excel
            </Link>
            <Link href="/voters/new" className={btnPrimary}>
              + Register voter
            </Link>
          </>
        }
      />
      {one(sp.deleted) && <Alert tone="success">Voter record deleted.</Alert>}
      <Card flush>
        <VoterFilters values={filters} constituencies={cons} stations={stations} />
        {rows.length === 0 ? (
          <EmptyState
            title="No voters match your filters"
            text="Try broadening your search or clearing some filters."
            action={<Link href="/voters" className={btnSecondary}>Clear filters</Link>}
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-100">
              <thead className="bg-slate-50/60">
                <tr>
                  <th className={thCls}>Voter</th>
                  <th className={thCls}>CNIC / Voter no.</th>
                  <th className={thCls}>Constituency</th>
                  <th className={thCls}>Polling station</th>
                  <th className={thCls}>Status</th>
                  <th className={thCls}>Verification</th>
                  <th className={thCls}>Ballot</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.map((v) => (
                  <tr key={v.id} className="hover:bg-slate-50/70">
                    <td className={tdCls}>
                      <div className="flex items-center gap-3">
                        <Avatar size="md" src={photoUrl(v)} text={initials(v.firstName, v.lastName)} />
                        <div className="min-w-0">
                          <Link href={`/voters/${v.id}`} className="font-medium text-slate-900 hover:text-indigo-700">
                            {v.firstName} {v.lastName}
                          </Link>
                          <p className="text-xs capitalize text-slate-500">
                            {v.gender} · {ageFromDob(v.dateOfBirth)} yrs · b. {fmtDate(v.dateOfBirth)}
                          </p>
                          <div className="mt-0.5 flex flex-wrap gap-1">
                            {v.residence === "abroad" && <span className="rounded bg-sky-50 px-1.5 text-[10px] font-medium text-sky-700">Overseas · {v.abroadCountry}</span>}
                            {v.isDisabled && <span className="rounded bg-violet-50 px-1.5 text-[10px] font-medium text-violet-700">معذور</span>}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className={`${tdCls} whitespace-nowrap font-mono text-xs`}>
                      <span className="block text-slate-900">{v.nationalId}</span>
                      <span className="text-slate-500">{v.voterNo}</span>
                    </td>
                    <td className={tdCls}>
                      <Link href={`/constituencies/${v.constituencyId}`} className="hover:text-indigo-700">
                        {v.constituencyName}
                      </Link>
                      <p className="text-xs text-slate-500">{v.constituencyCode}</p>
                    </td>
                    <td className={tdCls}>
                      {v.stationName ? (
                        <>
                          <p>{v.stationName}</p>
                          <p className="text-xs text-slate-500">{v.stationCode}</p>
                        </>
                      ) : (
                        <span className="text-xs text-amber-600">Unassigned</span>
                      )}
                    </td>
                    <td className={tdCls}>
                      <StatusBadge status={v.status} />
                    </td>
                    <td className={tdCls}>
                      <div className="flex flex-col items-start gap-1">
                        <NadraBadge status={v.nadraStatus} />
                        {v.biometricStatus !== "not_enrolled" && <BioBadge status={v.biometricStatus} />}
                        <CnicBadge expiry={v.cnicExpiryDate} />
                      </div>
                    </td>
                    <td className={tdCls}>
                      <VotedBadge voted={v.hasVoted} status={v.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <Pagination page={page} pages={pages} total={total} pageSize={PAGE_SIZE} hrefFor={hrefFor} />
      </Card>
    </>
  );
}
