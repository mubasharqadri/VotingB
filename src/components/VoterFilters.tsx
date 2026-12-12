import Link from "next/link";
import { GENDERS, STATUSES, STATUS_LABEL } from "@/lib/constants";
import { btnPrimary, btnSecondary, inputCls } from "@/components/ui";

type Props = {
  values: Record<string, string | undefined>;
  constituencies: { id: number; code: string; name: string }[];
  stations: { id: number; code: string; name: string; constituencyId: number }[];
  action?: string;
  hideConstituency?: boolean;
};

export default function VoterFilters({ values, constituencies, stations, action = "/voters", hideConstituency }: Props) {
  const label = "mb-1 block text-xs font-medium text-slate-500";
  const sel = (id: string, labelText: string, opts: [string, string][]) => (
    <div>
      <label className={label} htmlFor={id}>{labelText}</label>
      <select id={id} name={id} defaultValue={values[id] ?? ""} className={inputCls}>
        {opts.map(([v, l]) => (
          <option key={v} value={v}>{l}</option>
        ))}
      </select>
    </div>
  );
  return (
    <form action={action} method="get" className="grid grid-cols-1 gap-3 border-b border-slate-100 p-5 sm:grid-cols-2 lg:grid-cols-6">
      <div className="sm:col-span-2 lg:col-span-2">
        <label className={label} htmlFor="q">Search</label>
        <input id="q" name="q" defaultValue={values.q} placeholder="Name, CNIC, voter no., family no., mobile, business" className={inputCls} />
      </div>
      {!hideConstituency && (
        <div>
          <label className={label} htmlFor="constituency">Constituency</label>
          <select id="constituency" name="constituency" defaultValue={values.constituency ?? ""} className={inputCls}>
            <option value="">All constituencies</option>
            {constituencies.map((c) => (
              <option key={c.id} value={c.id}>
                {c.code} · {c.name}
              </option>
            ))}
          </select>
        </div>
      )}
      <div>
        <label className={label} htmlFor="station">Polling station</label>
        <select id="station" name="station" defaultValue={values.station ?? ""} className={inputCls}>
          <option value="">All stations</option>
          <option value="none">Unassigned</option>
          {constituencies
            .filter((c) => !hideConstituency || String(c.id) === values.constituency)
            .map((c) => (
              <optgroup key={c.id} label={`${c.code} · ${c.name}`}>
                {stations
                  .filter((s) => s.constituencyId === c.id)
                  .map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.code} · {s.name}
                    </option>
                  ))}
              </optgroup>
            ))}
        </select>
      </div>
      <div>
        <label className={label} htmlFor="status">Status</label>
        <select id="status" name="status" defaultValue={values.status ?? ""} className={inputCls}>
          <option value="">Any status</option>
          {STATUSES.map((s) => (
            <option key={s} value={s}>
              {STATUS_LABEL[s]}
            </option>
          ))}
        </select>
      </div>
      <div>
        <label className={label} htmlFor="gender">Gender</label>
        <select id="gender" name="gender" defaultValue={values.gender ?? ""} className={inputCls}>
          <option value="">Any gender</option>
          {GENDERS.map((g) => (
            <option key={g} value={g} className="capitalize">
              {g[0].toUpperCase() + g.slice(1)}
            </option>
          ))}
        </select>
      </div>
      <div>
        <label className={label} htmlFor="voted">Ballot</label>
        <select id="voted" name="voted" defaultValue={values.voted ?? ""} className={inputCls}>
          <option value="">Any</option>
          <option value="yes">Has voted</option>
          <option value="no">Not yet voted</option>
        </select>
      </div>
      {sel("residence", "Residence", [["", "Pakistan & abroad"], ["pakistan", "In Pakistan"], ["abroad", "Overseas"]])}
      {sel("disability", "معذوری", [["", "Any"], ["yes", "Disability only"]])}
      {sel("nadra", "NADRA", [["", "Any"], ["verified", "Verified"], ["unverified", "Not verified"], ["failed", "Failed"]])}
      {sel("biometric", "Biometrics", [["", "Any"], ["enrolled", "Enrolled / verified"], ["partial", "Partial"], ["not_enrolled", "Not enrolled"], ["mismatch", "Mismatch"]])}
      <div>
        <label className={label} htmlFor="sort">Sort by</label>
        <select id="sort" name="sort" defaultValue={values.sort ?? ""} className={inputCls}>
          <option value="">Newest registered</option>
          <option value="oldest">Oldest registered</option>
          <option value="name">Name (A–Z)</option>
          <option value="age">Age (oldest first)</option>
          <option value="cnic">CNIC expiry (soonest)</option>
        </select>
      </div>
      <div className="flex items-end gap-2 sm:col-span-2 lg:col-span-2">
        <button type="submit" className={btnPrimary}>Apply filters</button>
        <Link href={action} className={btnSecondary}>Reset</Link>
      </div>
    </form>
  );
}
