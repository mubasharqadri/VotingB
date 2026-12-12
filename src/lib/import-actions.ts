"use server";

import { and, eq, inArray, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { readSheet, type SheetData } from "read-excel-file/node";
import { db } from "@/db";
import { auditLogs, constituencies, familyMembers, pollingStations, voters } from "@/db/schema";
import { CONSTITUENCY_TYPES, DISABILITY_TYPES, EDUCATION_LEVELS, FAMILY_RELATIONS } from "./constants";
import { getOperator } from "./operator";
import { normaliseCnic } from "./nadra";
import { buildReport } from "./reports";
import { dbFields, isDate, today, validateVoterValues } from "./voter-validation";

export type ImportResult = {
  ok?: boolean;
  message?: string;
  created?: number;
  updated?: number;
  failed?: number;
  total?: number;
  errors?: { row: number; message: string }[];
};

const MAX_ROWS = 5000;
const MAX_BYTES = 5 * 1024 * 1024;

type Rec = Record<string, string>;
type Line = { line: number; r: Rec };
type Outcome = { created: number; updated: number; errors: { row: number; message: string }[] };

const norm = (s: string) => s.toLowerCase().replace(/\*/g, "").replace(/[^a-z0-9]/g, "");

function cellStr(v: unknown): string {
  if (v === null || v === undefined) return "";
  if (v instanceof Date) return v.toISOString().slice(0, 10);
  if (typeof v === "boolean") return v ? "yes" : "no";
  return String(v).trim();
}

function toIso(s: string): string {
  if (!s) return "";
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10);
  const m = s.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/);
  if (m) return `${m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`;
  return s;
}

const matchList = (list: readonly string[], s: string) => list.find((x) => x.toLowerCase() === s.toLowerCase()) ?? s;
const yes = (s: string) => ["yes", "y", "true", "1", "on"].includes(s.toLowerCase());

async function audit(description: string) {
  await db.insert(auditLogs).values({ action: "import", entity: "system", description, actor: await getOperator() });
}

/* ------------------------------ Importers ------------------------------ */

async function importVoters(lines: Line[], upsert: boolean): Promise<Outcome> {
  const out: Outcome = { created: 0, updated: 0, errors: [] };
  const cons = new Map((await db.select().from(constituencies)).map((c) => [c.code.toUpperCase(), c]));
  const stations = new Map((await db.select().from(pollingStations)).map((s) => [s.code.toUpperCase(), s]));

  const cnics = lines.map((l) => normaliseCnic(l.r.cnic ?? "")).filter((c): c is string => !!c);
  const existing = new Map<string, typeof voters.$inferSelect>();
  for (let i = 0; i < cnics.length; i += 1000) {
    const rows = await db.select().from(voters).where(inArray(voters.nationalId, cnics.slice(i, i + 1000)));
    rows.forEach((v) => existing.set(v.nationalId, v));
  }

  type Plan = { line: number; values: Record<string, string>; cid: number; sid: number | null };
  const inserts: Plan[] = [];
  const updates: (Plan & { current: typeof voters.$inferSelect })[] = [];
  const seen = new Set<string>();

  for (const { line, r } of lines) {
    const cur = [r.currentstreet, r.currenthouse, r.currentaddress].map((x) => x ?? "");
    const resRaw = (r.residence ?? "").toLowerCase();
    const values: Record<string, string> = {
      nationalId: r.cnic ?? "",
      cnicIssueDate: toIso(r.cnicissuedate ?? ""),
      cnicExpiryDate: toIso(r.cnicexpirydate ?? ""),
      ntn: r.ntn ?? "",
      firstName: r.firstname ?? "",
      lastName: r.lastname ?? "",
      fatherName: r.fatherhusbandname ?? "",
      gender: (r.gender ?? "").toLowerCase(),
      dateOfBirth: toIso(r.dateofbirth ?? ""),
      phone: r.mobile ?? "",
      email: r.email ?? "",
      permanentStreet: r.permanentstreet ?? "",
      permanentHouse: r.permanenthouse ?? "",
      permanentAddress: r.permanentaddress ?? "",
      currentStreet: cur[0],
      currentHouse: cur[1],
      currentAddress: cur[2],
      sameAddress: cur.every((x) => !x) ? "on" : "",
      residence: ["abroad", "overseas"].includes(resRaw) ? "abroad" : resRaw === "" ? "pakistan" : resRaw,
      abroadCountry: r.countryabroad ?? "",
      abroadCity: r.cityabroad ?? "",
      education: matchList(EDUCATION_LEVELS, r.education ?? ""),
      occupation: r.occupation ?? "",
      businessName: r.businessname ?? "",
      isDisabled: yes(r.disabilityyesno ?? "") ? "on" : "",
      disabilityType: matchList(DISABILITY_TYPES, r.disabilitytype ?? ""),
      disabilityNote: r.disabilitynote ?? "",
      familyNo: r.familyno ?? "",
      constituencyId: "",
      pollingStationId: "",
      status: (r.status ?? "").toLowerCase() || "pending",
      dateOfDeath: toIso(r.dateofdeath ?? ""),
    };
    const problems: string[] = [];

    const c = cons.get((r.constituencycode ?? "").toUpperCase());
    if (!c) problems.push(`Constituency Code “${r.constituencycode ?? ""}” does not exist`);
    else values.constituencyId = String(c.id);

    let sid: number | null = null;
    if (r.pollingstationcode) {
      const s = stations.get(r.pollingstationcode.toUpperCase());
      if (!s) problems.push(`Polling Station Code “${r.pollingstationcode}” does not exist`);
      else if (c && s.constituencyId !== c.id) problems.push("Polling station belongs to a different constituency");
      else sid = s.id;
    }

    const v = validateVoterValues(values);
    for (const [k, m] of Object.entries(v.errors)) if (k !== "constituencyId" || c) problems.push(m);

    const key = v.values.nationalId;
    if (!v.errors.nationalId) {
      if (seen.has(key)) problems.push("Duplicate CNIC inside the file");
      seen.add(key);
    }
    const cur0 = !v.errors.nationalId ? existing.get(key) : undefined;
    if (cur0) {
      if (!upsert) problems.push("CNIC is already registered (choose “add and update”)");
      else if (c && cur0.constituencyId !== c.id) problems.push("Constituency differs from the registry — use “Transfer constituency” instead");
    }
    if (problems.length || !c) {
      out.errors.push({ row: line, message: problems.join("; ") });
      continue;
    }
    if (cur0) updates.push({ line, values: v.values, cid: c.id, sid, current: cur0 });
    else inserts.push({ line, values: v.values, cid: c.id, sid });
  }

  await db.transaction(async (tx) => {
    if (inserts.length) {
      const ids = (
        await tx.execute<{ id: number }>(
          sql`select nextval(pg_get_serial_sequence('voters','id'))::int as id from generate_series(1, ${inserts.length}::int)`,
        )
      ).rows.map((x) => x.id);
      const codeOf = new Map([...cons.values()].map((c) => [c.id, c.code]));
      const rows = inserts.map((p, i) => ({
        ...dbFields(p.values),
        id: ids[i],
        voterNo: `${codeOf.get(p.cid)}-${String(ids[i]).padStart(6, "0")}`,
        constituencyId: p.cid,
        pollingStationId: p.sid,
        memberSince: today(),
      }));
      for (let i = 0; i < rows.length; i += 300) await tx.insert(voters).values(rows.slice(i, i + 300));
      out.created = rows.length;
    }
    for (const p of updates) {
      const cur = p.current;
      const active = p.values.status === "active";
      const identityChanged =
        cur.nationalId !== p.values.nationalId || cur.dateOfBirth !== p.values.dateOfBirth || cur.firstName !== p.values.firstName ||
        cur.lastName !== p.values.lastName || cur.cnicIssueDate !== p.values.cnicIssueDate || cur.cnicExpiryDate !== p.values.cnicExpiryDate;
      await tx
        .update(voters)
        .set({
          ...dbFields(p.values),
          pollingStationId: p.sid,
          hasVoted: active ? cur.hasVoted : false,
          votedAt: active ? cur.votedAt : null,
          ...(identityChanged ? { nadraStatus: "unverified", nadraVerifiedAt: null, nadraReference: "", nadraMode: "" } : {}),
          updatedAt: new Date(),
        })
        .where(eq(voters.id, cur.id));
    }
    out.updated = updates.length;
  });
  return out;
}

async function importConstituencies(lines: Line[], upsert: boolean): Promise<Outcome> {
  const out: Outcome = { created: 0, updated: 0, errors: [] };
  const existing = new Map((await db.select().from(constituencies)).map((c) => [c.code, c]));
  const seen = new Set<string>();
  const ins: (typeof constituencies.$inferInsert)[] = [];
  const upd: { id: number; v: Partial<typeof constituencies.$inferInsert> }[] = [];
  for (const { line, r } of lines) {
    const code = (r.code ?? "").toUpperCase();
    const type = matchList(CONSTITUENCY_TYPES, r.type ?? "") || "National";
    const seats = r.seats ? Number(r.seats) : 1;
    const p: string[] = [];
    if (!/^[A-Z0-9-]{2,16}$/.test(code)) p.push("Code must be 2–16 letters, digits or dashes");
    if (!r.name) p.push("Name is required");
    if (!r.provinceregion) p.push("Province / Region is required");
    if (!(CONSTITUENCY_TYPES as readonly string[]).includes(type)) p.push("Type must be National, Provincial or Municipal");
    if (!Number.isInteger(seats) || seats < 1 || seats > 50) p.push("Seats must be 1–50");
    if (seen.has(code)) p.push("Duplicate code inside the file");
    seen.add(code);
    const cur = existing.get(code);
    if (cur && !upsert) p.push("Code already exists (choose “add and update”)");
    if (p.length) {
      out.errors.push({ row: line, message: p.join("; ") });
      continue;
    }
    const v = { code, name: r.name, region: r.provinceregion, type, seats };
    if (cur) upd.push({ id: cur.id, v });
    else ins.push(v);
  }
  await db.transaction(async (tx) => {
    if (ins.length) await tx.insert(constituencies).values(ins);
    for (const u of upd) await tx.update(constituencies).set(u.v).where(eq(constituencies.id, u.id));
  });
  out.created = ins.length;
  out.updated = upd.length;
  return out;
}

async function importStations(lines: Line[], upsert: boolean): Promise<Outcome> {
  const out: Outcome = { created: 0, updated: 0, errors: [] };
  const cons = new Map((await db.select().from(constituencies)).map((c) => [c.code.toUpperCase(), c]));
  const all = await db.select().from(pollingStations);
  const byCode = new Map(all.map((s) => [s.code.toUpperCase(), s]));
  const used = new Set(byCode.keys());
  const counters = new Map<number, number>();
  for (const s of all) counters.set(s.constituencyId, (counters.get(s.constituencyId) ?? 0) + 1);
  const ins: (typeof pollingStations.$inferInsert)[] = [];
  const upd: { id: number; v: Partial<typeof pollingStations.$inferInsert> }[] = [];

  for (const { line, r } of lines) {
    const c = cons.get((r.constituencycode ?? "").toUpperCase());
    const capacity = r.capacity ? Number(r.capacity) : 1000;
    const p: string[] = [];
    if (!c) p.push(`Constituency Code “${r.constituencycode ?? ""}” does not exist`);
    if (!r.stationname) p.push("Station Name is required");
    if (!Number.isInteger(capacity) || capacity < 50 || capacity > 100000) p.push("Capacity must be 50–100,000");
    let code = (r.stationcode ?? "").toUpperCase();
    if (code && !/^[A-Z0-9-]{2,24}$/.test(code)) p.push("Station Code must be 2–24 letters, digits or dashes");
    const cur = code ? byCode.get(code) : undefined;
    if (cur && !upsert) p.push("Station Code already exists (choose “add and update”)");
    if (cur && c && cur.constituencyId !== c.id) p.push("Station Code belongs to another constituency");
    if (p.length || !c) {
      out.errors.push({ row: line, message: p.join("; ") });
      continue;
    }
    const v = { name: r.stationname, address: r.address ?? "", capacity };
    if (cur) {
      upd.push({ id: cur.id, v });
      continue;
    }
    if (!code) {
      let n = (counters.get(c.id) ?? 0) + 1;
      code = `${c.code}-PS${String(n).padStart(2, "0")}`;
      while (used.has(code)) code = `${c.code}-PS${String(++n).padStart(2, "0")}`;
      counters.set(c.id, n);
    }
    used.add(code);
    ins.push({ ...v, code, constituencyId: c.id });
  }
  await db.transaction(async (tx) => {
    if (ins.length) await tx.insert(pollingStations).values(ins);
    for (const u of upd) await tx.update(pollingStations).set(u.v).where(eq(pollingStations.id, u.id));
  });
  out.created = ins.length;
  out.updated = upd.length;
  return out;
}

async function importFamily(lines: Line[]): Promise<Outcome> {
  const out: Outcome = { created: 0, updated: 0, errors: [] };
  const wanted = new Set<string>();
  for (const { r } of lines) {
    for (const k of ["votercnic", "membercnic"]) {
      const c = normaliseCnic(r[k] ?? "");
      if (c) wanted.add(c);
    }
  }
  const list = [...wanted];
  const byCnic = new Map<string, number>();
  for (let i = 0; i < list.length; i += 1000) {
    const rows = await db.select({ id: voters.id, cnic: voters.nationalId }).from(voters).where(inArray(voters.nationalId, list.slice(i, i + 1000)));
    rows.forEach((v) => byCnic.set(v.cnic, v.id));
  }
  const ownerIds = [...new Set(lines.map((l) => byCnic.get(normaliseCnic(l.r.votercnic ?? "") ?? "")).filter((x): x is number => !!x))];
  const have = new Set<string>();
  for (let i = 0; i < ownerIds.length; i += 1000) {
    const rows = await db.select().from(familyMembers).where(inArray(familyMembers.voterId, ownerIds.slice(i, i + 1000)));
    rows.forEach((f) => have.add(`${f.voterId}|${f.name.toLowerCase()}|${f.relation}`));
  }
  const ins: (typeof familyMembers.$inferInsert)[] = [];
  for (const { line, r } of lines) {
    const p: string[] = [];
    const ownerCnic = normaliseCnic(r.votercnic ?? "");
    const owner = ownerCnic ? byCnic.get(ownerCnic) : undefined;
    if (!owner) p.push("Voter CNIC is not registered");
    if (!r.membername) p.push("Member Name is required");
    const relation = matchList(FAMILY_RELATIONS, r.relation ?? "");
    if (!(FAMILY_RELATIONS as readonly string[]).includes(relation)) p.push("Relation is not valid");
    let mc = "";
    if (r.membercnic) {
      const n = normaliseCnic(r.membercnic);
      if (!n) p.push("Member CNIC must have 13 digits");
      else mc = n;
    }
    const dob = toIso(r.memberdateofbirth ?? "");
    if (dob && !isDate(dob)) p.push("Member Date of Birth is invalid");
    if (owner && mc && byCnic.get(mc) === owner) p.push("Member CNIC equals the voter’s own CNIC");
    const key = `${owner}|${(r.membername ?? "").toLowerCase()}|${relation}`;
    if (owner && have.has(key)) p.push("This family member already exists");
    if (p.length || !owner) {
      out.errors.push({ row: line, message: p.join("; ") });
      continue;
    }
    have.add(key);
    ins.push({ voterId: owner, name: r.membername, relation, cnic: mc, dateOfBirth: dob || null, linkedVoterId: mc ? (byCnic.get(mc) ?? null) : null });
  }
  for (let i = 0; i < ins.length; i += 500) await db.insert(familyMembers).values(ins.slice(i, i + 500));
  out.created = ins.length;
  return out;
}

/* ------------------------------- Entry point ------------------------------- */

const LABEL: Record<string, string> = { voters: "voters", constituencies: "constituencies", stations: "polling stations", "family-members": "family members" };

export async function importList(_prev: ImportResult, fd: FormData): Promise<ImportResult> {
  const listId = String(fd.get("listId") ?? "");
  if (!(listId in LABEL)) return { message: "Unknown list." };
  const file = fd.get("file");
  if (!(file instanceof File) || file.size === 0) return { message: "Choose an .xlsx file to upload." };
  if (!file.name.toLowerCase().endsWith(".xlsx")) return { message: "Only Excel .xlsx workbooks are supported (not .xls or .csv). Save the file as “Excel Workbook (.xlsx)”." };
  if (file.size > MAX_BYTES) return { message: "File is larger than 5 MB." };
  const upsert = fd.get("mode") === "upsert";

  let sheet: SheetData;
  try {
    sheet = await readSheet(Buffer.from(await file.arrayBuffer()));
  } catch {
    return { message: "The file could not be read. Make sure it is a valid .xlsx workbook." };
  }

  // Locate the header row using the importable columns of this list
  const template = await buildReport(listId, {}, { template: true });
  const known = new Set((template?.columns ?? []).map((c) => norm(c.label)));
  let headerAt = -1;
  for (let i = 0; i < Math.min(sheet.length, 25); i++) {
    const hits = sheet[i].filter((c) => known.has(norm(cellStr(c)))).length;
    if (hits >= Math.min(3, known.size)) {
      headerAt = i;
      break;
    }
  }
  if (headerAt < 0) return { message: "Header row not found. Download the template and keep its column headings." };
  const heads = sheet[headerAt].map((c) => norm(cellStr(c)));
  const missing = (template?.columns ?? []).filter((c) => c.required && !heads.includes(norm(c.label)));
  if (missing.length) return { message: `Required column(s) missing: ${missing.map((m) => m.label.replace(" *", "")).join(", ")}.` };

  const lines: Line[] = [];
  for (let i = headerAt + 1; i < sheet.length; i++) {
    const r: Rec = {};
    let any = false;
    heads.forEach((h, ci) => {
      if (!h) return;
      const v = cellStr(sheet[i][ci]);
      if (v) any = true;
      r[h] = v;
    });
    if (any) lines.push({ line: i + 1, r });
  }
  if (lines.length === 0) return { message: "The file has no data rows." };
  if (lines.length > MAX_ROWS) return { message: `The file has ${lines.length.toLocaleString("en-US")} rows; the limit is ${MAX_ROWS.toLocaleString("en-US")} per upload. Split the file.` };

  let outcome: Outcome;
  try {
    outcome =
      listId === "voters" ? await importVoters(lines, upsert)
      : listId === "constituencies" ? await importConstituencies(lines, upsert)
      : listId === "stations" ? await importStations(lines, upsert)
      : await importFamily(lines);
  } catch {
    return { message: "Import failed and was rolled back. No records were saved. Check the file and try again." };
  }

  const failed = outcome.errors.length;
  await audit(`Excel upload of ${LABEL[listId]} (${file.name}): ${outcome.created} created, ${outcome.updated} updated, ${failed} rejected of ${lines.length} rows.`);
  revalidatePath("/", "layout");
  return {
    ok: outcome.created + outcome.updated > 0 || failed === 0,
    message: `${outcome.created} created · ${outcome.updated} updated · ${failed} rejected (of ${lines.length} rows)`,
    created: outcome.created,
    updated: outcome.updated,
    failed,
    total: lines.length,
    errors: outcome.errors.slice(0, 200),
  };
}
