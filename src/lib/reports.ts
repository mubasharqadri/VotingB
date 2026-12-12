import { eq, and } from "drizzle-orm";
import { db } from "@/db";
import { voterMedia } from "@/db/schema";
import { AGE_BUCKETS, BIO_LABEL, NADRA_LABEL, STATUS_LABEL } from "./constants";
import { ageFromDob, fmtDate, fmtDateTime } from "./format";
import {
  constituencySummaries,
  countVoters,
  dashboardData,
  getVoter,
  getVoterFamily,
  getVoterTransfers,
  exportAudit,
  exportFamilyMembers,
  exportTransfers,
  exportVoters,
  listConstituencyOptions,
  listStationOptions,
  reportData,
  reportStations,
  type VoterFilters,
} from "./queries";
import { getReportInfo } from "./report-catalogue";
import type { Cell, Col, ReportData } from "./report-format";

export type ReportParams = Record<string, string | undefined>;
export type BuildOptions = {
  /** Return an empty, importable template (importable columns + one sample row). */
  template?: boolean;
  /** Maximum rows to include (lists only). */
  limit?: number;
};

/** Streets are stored as "Street 8" or just "8" — always print "Street 8". */
const street = (s: string) => `Street ${s.replace(/^Street\s*/i, "") || "—"}`;
const txt = (label: string, width: number, extra: Partial<Col> = {}): Col => ({ label, width, ...extra });
const int = (label: string, width = 11, extra: Partial<Col> = {}): Col => ({ label, width, type: "int", ...extra });
const pctCol = (label: string, width = 10, extra: Partial<Col> = {}): Col => ({ label, width, type: "pct", ...extra });

export function filtersFromParams(sp: ReportParams): VoterFilters {
  return {
    q: sp.q || undefined,
    constituency: sp.constituency || undefined,
    station: sp.station || undefined,
    status: sp.status || undefined,
    gender: sp.gender || undefined,
    voted: sp.voted || undefined,
    residence: sp.residence || undefined,
    disability: sp.disability || undefined,
    nadra: sp.nadra || undefined,
    biometric: sp.biometric || undefined,
    sort: sp.sort || undefined,
  };
}

async function describeFilters(f: VoterFilters): Promise<string> {
  const parts: string[] = [];
  if (f.q) parts.push(`Search: “${f.q}”`);
  if (f.constituency) {
    const c = (await listConstituencyOptions()).find((x) => String(x.id) === f.constituency);
    parts.push(`Constituency: ${c ? `${c.code} ${c.name}` : f.constituency}`);
  }
  if (f.station) {
    const s = (await listStationOptions()).find((x) => String(x.id) === f.station);
    parts.push(`Polling station: ${f.station === "none" ? "Unassigned" : s ? s.code : f.station}`);
  }
  if (f.status) parts.push(`Status: ${STATUS_LABEL[f.status] ?? f.status}`);
  if (f.gender) parts.push(`Gender: ${f.gender}`);
  if (f.voted) parts.push(`Ballot: ${f.voted === "yes" ? "voted" : "not yet voted"}`);
  if (f.residence) parts.push(`Residence: ${f.residence === "abroad" ? "overseas" : "Pakistan"}`);
  if (f.disability) parts.push("Disability (Maazoori) only");
  if (f.nadra) parts.push(`NADRA: ${f.nadra}`);
  if (f.biometric) parts.push(`Biometrics: ${f.biometric}`);
  return parts.length ? `Criteria — ${parts.join("  ·  ")}` : "Criteria — all voters";
}

/* ------------------------------ Voter list ------------------------------ */

type VoterRow = Awaited<ReturnType<typeof exportVoters>>[number];
const VOTER_COLS: { col: Col; get: (v: VoterRow) => Cell; sample: Cell }[] = [
  { col: txt("Voter No", 16, { info: true }), get: (v) => v.voterNo, sample: "" },
  { col: txt("Full Name", 24, { inExcel: false, info: true }), get: (v) => `${v.firstName} ${v.lastName}`, sample: "" },
  { col: txt("Constituency Code", 13, { required: true, inPdf: false, align: "center" }), get: (v) => v.constituencyCode, sample: "NA-46" },
  { col: txt("First Name", 16, { required: true, inPdf: false }), get: (v) => v.firstName, sample: "Ahmed" },
  { col: txt("Last Name", 16, { required: true, inPdf: false }), get: (v) => v.lastName, sample: "Khan" },
  { col: txt("Father/Husband Name", 22, { inPdf: false }), get: (v) => v.fatherName, sample: "Saad Khan" },
  { col: txt("Gender", 9, { required: true, align: "center" }), get: (v) => v.gender, sample: "male" },
  { col: txt("Date of Birth", 13, { required: true, inPdf: false, align: "center" }), get: (v) => v.dateOfBirth, sample: "1990-05-21" },
  { col: int("Age", 6, { info: true, align: "center" }), get: (v) => ageFromDob(v.dateOfBirth), sample: "" },
  { col: txt("CNIC", 17, { required: true }), get: (v) => v.nationalId, sample: "61101-1234567-1" },
  { col: txt("CNIC Issue Date", 13, { required: true, inPdf: false, align: "center" }), get: (v) => v.cnicIssueDate, sample: "2022-03-10" },
  { col: txt("CNIC Expiry Date", 13, { required: true, inPdf: false, align: "center" }), get: (v) => v.cnicExpiryDate, sample: "2032-03-10" },
  { col: txt("NTN", 12, { inPdf: false }), get: (v) => v.ntn, sample: "" },
  { col: txt("Mobile", 14), get: (v) => v.phone, sample: "0300-1234567" },
  { col: txt("Email", 24, { inPdf: false }), get: (v) => v.email, sample: "" },
  { col: txt("Permanent Street #", 14, { required: true, inPdf: false }), get: (v) => v.permanentStreet, sample: "Street 12" },
  { col: txt("Permanent House #", 14, { required: true, inPdf: false }), get: (v) => v.permanentHouse, sample: "45-B" },
  { col: txt("Permanent Address", 28, { required: true, inPdf: false }), get: (v) => v.permanentAddress, sample: "Sector F-7, Islamabad" },
  { col: txt("Current Street #", 14, { inPdf: false }), get: (v) => v.currentStreet, sample: "" },
  { col: txt("Current House #", 14, { inPdf: false }), get: (v) => v.currentHouse, sample: "" },
  { col: txt("Current Address", 28, { inPdf: false }), get: (v) => v.currentAddress, sample: "" },
  { col: txt("Residence", 11, { inPdf: false }), get: (v) => v.residence, sample: "pakistan" },
  { col: txt("Country Abroad", 18, { inPdf: false }), get: (v) => v.abroadCountry, sample: "" },
  { col: txt("City Abroad", 16, { inPdf: false }), get: (v) => v.abroadCity, sample: "" },
  { col: txt("Education", 24, { inPdf: false }), get: (v) => v.education, sample: "Bachelor's" },
  { col: txt("Occupation", 20, { inPdf: false }), get: (v) => v.occupation, sample: "Teacher" },
  { col: txt("Business Name", 22, { inPdf: false }), get: (v) => v.businessName, sample: "" },
  { col: txt("Disability (Yes/No)", 12, { inPdf: false, align: "center" }), get: (v) => (v.isDisabled ? "yes" : "no"), sample: "no" },
  { col: txt("Disability Type", 20, { inPdf: false }), get: (v) => v.disabilityType, sample: "" },
  { col: txt("Disability Note", 26, { inPdf: false }), get: (v) => v.disabilityNote, sample: "" },
  { col: txt("Family No", 13, { inPdf: false }), get: (v) => v.familyNo, sample: "" },
  { col: txt("Polling Station Code", 17, { inPdf: false }), get: (v) => v.stationCode ?? "", sample: "NA-46-PS01" },
  { col: txt("Station", 14, { info: true, inExcel: false, align: "center" }), get: (v) => v.stationCode ?? "—", sample: "" },
  { col: txt("Constituency", 13, { info: true, inExcel: false, align: "center" }), get: (v) => v.constituencyCode, sample: "" },
  { col: txt("Status", 11, { align: "center" }), get: (v) => v.status, sample: "pending" },
  { col: txt("Date of Death", 13, { inPdf: false, align: "center" }), get: (v) => v.dateOfDeath, sample: "" },
  { col: txt("Member Since", 13, { info: true, inPdf: false, align: "center" }), get: (v) => v.memberSince, sample: "" },
  { col: txt("NADRA Status", 12, { info: true, align: "center" }), get: (v) => v.nadraStatus, sample: "" },
  { col: txt("Biometric Status", 14, { info: true, inPdf: false, align: "center" }), get: (v) => v.biometricStatus, sample: "" },
  { col: txt("Voted", 7, { info: true, align: "center" }), get: (v) => (v.hasVoted ? "yes" : "no"), sample: "" },
  { col: txt("Registered At", 17, { info: true, inPdf: false, align: "center" }), get: (v) => v.registeredAt.toISOString().slice(0, 16).replace("T", " "), sample: "" },
];

/* ------------------------------ Builder ------------------------------ */

export async function buildReport(id: string, sp: ReportParams = {}, opts: BuildOptions = {}): Promise<ReportData | null> {
  const info = getReportInfo(id);
  if (!info) return null;
  const base = { id, title: info.title, orientation: info.orientation };
  const limit = opts.limit ?? 50000;

  /** In template mode keep only importable columns and add one sample row. */
  const templateOf = (columns: Col[], sample: Cell[], title: string): ReportData => {
    const keep = columns.map((c, i) => ({ c, i })).filter(({ c }) => !c.info);
    return {
      ...base,
      title: `${title} — upload template`,
      subtitle: "Fill one record per row below the header. Columns marked * are required. Delete the sample row before uploading.",
      columns: keep.map(({ c }) => ({ ...c, label: c.required ? `${c.label} *` : c.label, inPdf: true, inExcel: true })),
      rows: [keep.map(({ i }) => sample[i])],
    };
  };

  switch (id) {
    case "turnout": {
      const { byConstituency: c } = await reportData();
      const sum = (f: (x: (typeof c)[number]) => number) => c.reduce((a, x) => a + f(x), 0);
      return {
        ...base,
        subtitle: "Turnout = ballots recorded ÷ eligible (active) voters",
        columns: [txt("Code", 10), txt("Constituency", 22), txt("Province / Region", 20), int("Registered"), int("Eligible"), int("Pending"), int("Stations", 9), int("Voted"), pctCol("Turnout")],
        rows: c.map((x) => [x.code, x.name, x.region, x.registered, x.active, x.pending, x.stations, x.voted, x.active ? x.voted / x.active : 0]),
        totals: ["Total", "", "", sum((x) => x.registered), sum((x) => x.active), sum((x) => x.pending), sum((x) => x.stations), sum((x) => x.voted), sum((x) => x.active) ? sum((x) => x.voted) / sum((x) => x.active) : 0],
      };
    }
    case "age": {
      const { byConstituency: c, ageMatrix } = await reportData();
      const look = new Map(ageMatrix.map((r) => [`${r.code}|${r.bucket}`, r.value]));
      const rows = c.map((x) => {
        const vals = AGE_BUCKETS.map((b) => look.get(`${x.code}|${b}`) ?? 0);
        return [x.code, x.name, ...vals, vals.reduce((a, b) => a + b, 0)] as Cell[];
      });
      const totals: Cell[] = ["Total", "", ...AGE_BUCKETS.map((_, i) => rows.reduce((a, r) => a + (r[2 + i] as number), 0)), rows.reduce((a, r) => a + (r[8] as number), 0)];
      return {
        ...base,
        subtitle: "Registered voters by age group (all statuses)",
        columns: [txt("Code", 10), txt("Constituency", 22), ...AGE_BUCKETS.map((b) => int(b, 9)), int("Total", 10)],
        rows,
        totals,
      };
    }
    case "gender": {
      const { byConstituency: c, genderMatrix } = await reportData();
      const g = new Map(genderMatrix.map((x) => [x.code, x]));
      const rows = c.map((x) => {
        const m = g.get(x.code);
        const f = m?.female ?? 0, ma = m?.male ?? 0, o = m?.other ?? 0, t = f + ma + o;
        return [x.code, x.name, f, ma, o, t ? f / t : 0, m?.suspended ?? 0, m?.removed ?? 0, m?.deceased ?? 0] as Cell[];
      });
      const col = (i: number) => rows.reduce((a, r) => a + (r[i] as number), 0);
      const tot = col(2) + col(3) + col(4);
      return {
        ...base,
        subtitle: "Gender mix and non-active registrations per constituency",
        columns: [txt("Code", 10), txt("Constituency", 22), int("Female", 9), int("Male", 9), int("Other", 9), pctCol("Female %", 10), int("Suspended", 10), int("Removed", 9), int("Deceased", 9)],
        rows,
        totals: ["Total", "", col(2), col(3), col(4), tot ? col(2) / tot : 0, col(6), col(7), col(8)],
      };
    }
    case "education": {
      const { education } = await reportData();
      const total = education.reduce((a, e) => a + e.value, 0);
      return {
        ...base,
        subtitle: "Highest qualification recorded for registered voters",
        columns: [txt("Education level", 34), int("Voters", 12), pctCol("Share", 12)],
        rows: education.map((e) => [e.key || "Not stated", e.value, total ? e.value / total : 0]),
        totals: ["Total", total, 1],
      };
    }
    case "overseas": {
      const { overseas } = await reportData();
      const total = overseas.reduce((a, o) => a + o.value, 0);
      return {
        ...base,
        subtitle: "Voters currently living outside Pakistan",
        columns: [txt("Country", 24), int("Voters", 10), txt("Cities", 44)],
        rows: overseas.map((o) => [o.country, o.value, o.cities]),
        totals: ["Total", total, ""],
      };
    }
    case "transfer-summary": {
      const { byConstituency: c, flows } = await reportData();
      const f = new Map(flows.map((x) => [x.code, x]));
      const rows = c.map((x) => {
        const a = f.get(x.code);
        const inn = a?.inflow ?? 0, out = a?.outflow ?? 0;
        return [x.code, x.name, inn, out, inn - out] as Cell[];
      });
      return {
        ...base,
        subtitle: "Votes transferred into and out of each constituency",
        columns: [txt("Code", 10), txt("Constituency", 24), int("Transferred in", 14), int("Transferred out", 14), int("Net", 10)],
        rows,
        totals: ["Total", "", rows.reduce((a, r) => a + (r[2] as number), 0), rows.reduce((a, r) => a + (r[3] as number), 0), 0],
      };
    }
    case "voters": {
      const cols = VOTER_COLS.map((x) => x.col);
      if (opts.template) return templateOf(cols, VOTER_COLS.map((x) => x.sample), "Voters");
      const f = filtersFromParams(sp);
      const [rows, total, subtitle] = await Promise.all([exportVoters(f, limit), countVoters(f), describeFilters(f)]);
      return {
        ...base,
        subtitle: `${subtitle}  ·  Records: ${total.toLocaleString("en-US")}`,
        columns: cols,
        rows: rows.map((v) => VOTER_COLS.map((x) => x.get(v))),
        totalRecords: total,
        notes: total > rows.length ? [`Only the first ${rows.length.toLocaleString("en-US")} of ${total.toLocaleString("en-US")} records are included. Narrow the criteria or download the Excel file for the complete list.`] : undefined,
      };
    }
    case "constituencies": {
      const c = await constituencySummaries();
      const columns = [
        txt("Code", 11, { required: true }), txt("Name", 24, { required: true }), txt("Province / Region", 22, { required: true }),
        txt("Type", 12), int("Seats", 8, { align: "center" }),
        int("Registered Voters", 12, { info: true }), int("Eligible Voters", 12, { info: true }), int("Polling Stations", 11, { info: true }), int("Voted", 9, { info: true }), pctCol("Turnout", 9, { info: true }),
      ];
      if (opts.template) return templateOf(columns, ["NA-100", "Sample City-I", "Punjab", "National", 1, "", "", "", "", ""], "Constituencies");
      return {
        ...base,
        subtitle: `Constituencies: ${c.length}`,
        columns,
        rows: c.map((x) => [x.code, x.name, x.region, x.type, x.seats, x.registered, x.active, x.stations, x.voted, x.active ? x.voted / x.active : 0]),
        totals: ["Total", "", "", "", c.reduce((a, x) => a + x.seats, 0), c.reduce((a, x) => a + x.registered, 0), c.reduce((a, x) => a + x.active, 0), c.reduce((a, x) => a + x.stations, 0), c.reduce((a, x) => a + x.voted, 0), ""],
      };
    }
    case "stations": {
      const columns = [
        txt("Constituency Code", 13, { required: true, align: "center" }), txt("Station Code", 15), txt("Station Name", 34, { required: true }), txt("Address", 36),
        int("Capacity", 10),
        int("Assigned Voters", 11, { info: true }), int("Voted", 9, { info: true }), pctCol("Utilisation", 11, { info: true }),
      ];
      if (opts.template) return templateOf(columns, ["NA-46", "", "Government Boys High School", "Street 4, F-7, Islamabad", 1000, "", "", ""], "Polling stations");
      const all = await reportStations();
      const s = sp.constituency ? all.filter((x) => String(x.constituencyId) === sp.constituency) : all;
      const scope = sp.constituency && s[0] ? ` · ${s[0].constituencyCode} ${s[0].constituencyName}` : "";
      return {
        ...base,
        subtitle: `Polling stations: ${s.length}${scope}`,
        columns,
        rows: s.map((x) => [x.constituencyCode, x.code, x.name, x.address, x.capacity, x.assigned, x.voted, x.capacity ? x.assigned / x.capacity : 0]),
        totals: ["Total", "", "", "", s.reduce((a, x) => a + x.capacity, 0), s.reduce((a, x) => a + x.assigned, 0), s.reduce((a, x) => a + x.voted, 0), ""],
      };
    }
    case "family-members": {
      const columns = [
        txt("Voter CNIC", 17, { required: true }), txt("Voter No", 15, { info: true }), txt("Voter Name", 22, { info: true }),
        txt("Member Name", 24, { required: true }), txt("Relation", 12, { required: true }), txt("Member CNIC", 17), txt("Member Date of Birth", 14, { align: "center" }),
        txt("Linked Voter No", 15, { info: true }),
      ];
      if (opts.template) return templateOf(columns, ["61101-1234567-1", "", "", "Ayesha Khan", "Wife", "61101-7654321-2", "1992-08-14", ""], "Family members");
      const f = await exportFamilyMembers(limit);
      return {
        ...base,
        subtitle: `Family member entries: ${f.length.toLocaleString("en-US")}`,
        columns,
        rows: f.map((x) => [x.ownerCnic, x.ownerNo, `${x.ownerFirst} ${x.ownerLast}`, x.name, x.relation, x.cnic, x.dateOfBirth, x.linkedNo ?? ""]),
      };
    }
    case "transfers": {
      const t = await exportTransfers(limit);
      return {
        ...base,
        subtitle: `Transfers recorded: ${t.length.toLocaleString("en-US")}`,
        columns: [txt("Effective Date", 13, { align: "center" }), txt("Voter No", 15), txt("Voter Name", 22), txt("CNIC", 17), txt("From", 22), txt("To", 22), txt("Reason", 30), txt("Remarks", 24, { inPdf: false })],
        rows: t.map((x) => [fmtDate(x.effectiveDate), x.voterNo, `${x.firstName} ${x.lastName}`, x.cnic, `${x.fromCode} ${x.fromName}`, `${x.toCode} ${x.toName}`, x.reason, x.remarks]),
      };
    }
    case "audit": {
      const a = await exportAudit(Math.min(limit, 5000));
      return {
        ...base,
        subtitle: `Latest ${a.length.toLocaleString("en-US")} audit entries`,
        columns: [txt("Time", 18), txt("Action", 10, { align: "center" }), txt("Entity", 12), int("Entity ID", 9, { align: "center" }), txt("Operator", 20), txt("Description", 70)],
        rows: a.map((x) => [x.createdAt.toISOString().slice(0, 19).replace("T", " "), x.action, x.entity, x.entityId, x.actor || "—", x.description]),
      };
    }
    case "summary": {
      const d = await dashboardData();
      const t = d.totals;
      const st = Object.fromEntries(d.statuses.map((x) => [x.key, x.value]));
      const n = (v: number) => new Intl.NumberFormat("en-US").format(v);
      const pc = (a: number, b: number) => (b ? `${((a / b) * 100).toFixed(1)}%` : "0.0%");
      const rows: Cell[][] = [
        ["Registration", "Registered voters", n(t.registered), `+${n(t.newThisMonth)} registered this month`],
        ["", "Constituencies / polling stations", `${n(t.constituencies)} / ${n(t.stations)}`, ""],
        ["", "Eligible (active) voters", n(t.active), `${pc(t.active, t.registered)} of the registry`],
        ["", "Pending verification", n(st.pending ?? 0), ""],
        ["", "Suspended / removed / deceased", `${n(st.suspended ?? 0)} / ${n(st.removed ?? 0)} / ${n(st.deceased ?? 0)}`, ""],
        ["Turnout", "Ballots recorded", n(t.voted), ""],
        ["", "Overall turnout", pc(t.voted, t.active), "Ballots ÷ eligible voters"],
        ["Verification", "NADRA verified CNICs", n(t.nadraVerified), pc(t.nadraVerified, t.registered)],
        ["", "Biometrics enrolled (face + thumb)", n(t.biometricEnrolled), pc(t.biometricEnrolled, t.registered)],
        ["", "Photographs on file", n(t.withPhoto), pc(t.withPhoto, t.registered)],
        ["Demographics", "Overseas voters", n(t.overseas), pc(t.overseas, t.registered)],
        ["", "Voters with disability (Maazoori)", n(t.disabled), "Need assisted polling"],
        ["Alerts", "Active voters with expired CNIC", n(t.cnicExpired), "Renewal required"],
        ["", "Active voters without polling station", n(t.unassigned), ""],
        ["", "Constituency transfers recorded", n(t.transfers), ""],
      ];
      return {
        ...base,
        subtitle: "Key figures for the whole registry",
        columns: [txt("Area", 16, { type: "text" }), txt("Measure", 36), txt("Value", 18, { align: "right" }), txt("Note", 40)],
        rows,
      };
    }
    case "voter-profile": {
      const vid = Number(sp.id);
      const v = Number.isInteger(vid) ? await getVoter(vid) : null;
      if (!v) return null;
      const [fam, transfers, media] = await Promise.all([
        getVoterFamily(v.id, v.familyNo),
        getVoterTransfers(v.id),
        db.select({ data: voterMedia.data, mime: voterMedia.mime }).from(voterMedia).where(and(eq(voterMedia.voterId, v.id), eq(voterMedia.kind, "face"))),
      ]);
      const age = ageFromDob(v.dateOfBirth);
      const yn = (b: boolean) => (b ? "Yes" : "No");
      const rows: Cell[][] = [];
      const section = (title: string, items: [string, Cell][]) => items.forEach(([f, val], i) => rows.push([i === 0 ? title : "", f, val === null || val === undefined ? "" : val]));
      section("Identity", [
        ["Voter number", v.voterNo], ["Full name", `${v.firstName} ${v.lastName}`], ["Father / husband name", v.fatherName],
        ["Gender", v.gender], ["Date of birth", `${fmtDate(v.dateOfBirth)} (${age} years)`], ["CNIC", v.nationalId],
        ["CNIC issue date", fmtDate(v.cnicIssueDate)],
        ["CNIC expiry date", `${fmtDate(v.cnicExpiryDate)}${v.cnicExpiryDate && v.cnicExpiryDate < new Date().toISOString().slice(0, 10) ? "  — EXPIRED" : ""}`],
        ["NTN", v.ntn],
      ]);
      section("Contact", [["Mobile number", v.phone], ["Email", v.email]]);
      section("Addresses", [
        ["Permanent address", `${street(v.permanentStreet)}, House ${v.permanentHouse}, ${v.permanentAddress}`],
        ["Current address", `${street(v.currentStreet)}, House ${v.currentHouse}, ${v.currentAddress}`],
        ["Currently living", v.residence === "abroad" ? `Abroad — ${v.abroadCity}, ${v.abroadCountry}` : "In Pakistan"],
      ]);
      section("Background", [["Education", v.education], ["Occupation", v.occupation], ["Business name", v.businessName]]);
      section("Disability", [["Disability (Maazoori)", yn(v.isDisabled)], ...(v.isDisabled ? ([["Type", v.disabilityType], ["Assistance required", v.disabilityNote]] as [string, Cell][]) : [])]);
      section("Electoral", [
        ["Constituency", `${v.constituencyCode} ${v.constituencyName}`], ["Member of constituency since", fmtDate(v.memberSince)],
        ["Polling station", v.stationName ? `${v.stationCode} ${v.stationName}${v.stationAddress ? ` — ${v.stationAddress}` : ""}` : "Unassigned"],
        ["Registration status", STATUS_LABEL[v.status] ?? v.status], ...(v.status === "deceased" ? ([["Date of death", fmtDate(v.dateOfDeath)]] as [string, Cell][]) : []),
        ["Ballot", v.status !== "active" ? "Not eligible" : v.hasVoted ? `Voted ${fmtDateTime(v.votedAt)}` : "Not yet voted"],
        ["Registered", fmtDateTime(v.registeredAt)],
      ]);
      section("Verification", [
        ["NADRA CNIC", `${NADRA_LABEL[v.nadraStatus] ?? v.nadraStatus}${v.nadraMode ? ` (${v.nadraMode})` : ""}`],
        ["NADRA reference", v.nadraReference ? `${v.nadraReference} — ${fmtDateTime(v.nadraVerifiedAt)}` : ""],
        ["Biometrics", `${BIO_LABEL[v.biometricStatus] ?? v.biometricStatus}${v.biometricMethod ? ` (${v.biometricMethod === "manual" ? "officer review" : "engine"})` : ""}`],
        ["Photograph / thumb on file", `${yn(v.hasFacePhoto)} / ${yn(v.hasThumb)}`],
      ]);
      section("Family", fam.members.length || fam.voterMembers.length
        ? [
            ...fam.members.map((m): [string, Cell] => [m.relation, `${m.name}${m.cnic ? ` · CNIC ${m.cnic}` : " · no CNIC"}${m.dateOfBirth ? ` · b. ${fmtDate(m.dateOfBirth)}` : ""}${m.linkedVoterNo ? ` · voter ${m.linkedVoterNo}` : ""}`]),
            ...(v.familyNo ? ([["Family number", v.familyNo]] as [string, Cell][]) : []),
            ...(fam.voterMembers.length ? ([["Voter members in household", fam.voterMembers.map((m) => `${m.firstName} ${m.lastName} (${m.voterNo})`).join("; ")]] as [string, Cell][]) : []),
          ]
        : [["Family members", "None recorded"]]);
      section("Transfers", transfers.length
        ? transfers.map((t): [string, Cell] => [fmtDate(t.effectiveDate), `${t.fromCode} ${t.fromName} → ${t.toCode} ${t.toName} · ${t.reason}${t.remarks ? ` · ${t.remarks}` : ""}`])
        : [["History", "Never transferred"]]);

      const m = media[0];
      const format = m && m.data[0] === 0xff && m.data[1] === 0xd8 ? "JPEG" : m && m.data[0] === 0x89 && m.data[1] === 0x50 ? "PNG" : null;
      return {
        ...base,
        title: `Voter profile — ${v.firstName} ${v.lastName}`,
        subtitle: `Voter no. ${v.voterNo} · CNIC ${v.nationalId} · ${v.constituencyCode} ${v.constituencyName}`,
        columns: [txt("Section", 14, { type: "text" }), txt("Field", 30), txt("Details", 78)],
        rows,
        headline: [`${v.firstName} ${v.lastName}`, `Voter no. ${v.voterNo}`, `CNIC ${v.nationalId}`, `${v.constituencyCode} ${v.constituencyName}`, `Status: ${STATUS_LABEL[v.status] ?? v.status} · ${NADRA_LABEL[v.nadraStatus] ?? v.nadraStatus}`],
        image: m && format ? { data: new Uint8Array(m.data), format } : null,
      };
    }
    default:
      return null;
  }
}
