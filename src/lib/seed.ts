import { sql } from "drizzle-orm";
import { db } from "@/db";
import { auditLogs, constituencies, familyMembers, pollingStations, voterTransfers, voters } from "@/db/schema";

function mulberry32(seed: number) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Sample data only — constituency names/codes are illustrative.
const CONSTITUENCIES = [
  { code: "NA-46", name: "Islamabad-I", region: "Islamabad Capital Territory", city: "Islamabad", type: "National", seats: 1, weight: 1.2, prov: 6 },
  { code: "NA-53", name: "Rawalpindi-II", region: "Punjab", city: "Rawalpindi", type: "National", seats: 1, weight: 1.1, prov: 3 },
  { code: "NA-127", name: "Lahore-X", region: "Punjab", city: "Lahore", type: "National", seats: 1, weight: 1.6, prov: 3 },
  { code: "NA-240", name: "Karachi South-I", region: "Sindh", city: "Karachi", type: "National", seats: 1, weight: 1.5, prov: 4 },
  { code: "NA-28", name: "Peshawar-III", region: "Khyber Pakhtunkhwa", city: "Peshawar", type: "National", seats: 1, weight: 1.0, prov: 1 },
  { code: "NA-264", name: "Quetta-I", region: "Balochistan", city: "Quetta", type: "National", seats: 1, weight: 0.8, prov: 5 },
  { code: "PP-150", name: "Lahore-VII", region: "Punjab", city: "Lahore", type: "Provincial", seats: 1, weight: 0.9, prov: 3 },
  { code: "PS-103", name: "Karachi East-IV", region: "Sindh", city: "Karachi", type: "Provincial", seats: 1, weight: 0.9, prov: 4 },
];

const STATION_NAMES = [
  "Government Boys Primary School",
  "Government Girls High School",
  "Community Centre",
  "Government Degree College",
  "Union Council Office",
  "Municipal Library",
  "Government Boys High School",
  "Basic Health Unit",
];

const MALE = ["Muhammad", "Ahmed", "Hassan", "Hussain", "Usman", "Bilal", "Imran", "Asif", "Kamran", "Faisal", "Zeeshan", "Tariq", "Naveed", "Shahid", "Rashid", "Saad", "Hamza", "Waqas", "Adnan", "Irfan", "Salman", "Farhan", "Junaid", "Rizwan"];
const FEMALE = ["Ayesha", "Fatima", "Zainab", "Maryam", "Sana", "Hina", "Nadia", "Saima", "Bushra", "Rabia", "Amna", "Khadija", "Sadia", "Iqra", "Noor", "Mehwish", "Samina", "Uzma", "Farah", "Shazia"];
const LAST = ["Khan", "Malik", "Chaudhry", "Butt", "Sheikh", "Qureshi", "Siddiqui", "Ansari", "Raza", "Abbasi", "Hashmi", "Mirza", "Baig", "Gill", "Bhatti", "Awan", "Rana", "Niazi", "Yousafzai", "Baloch", "Memon", "Shah", "Syed", "Cheema", "Javed"];
const AREAS = ["Model Town", "Satellite Town", "Gulshan Colony", "Block C", "Sector F", "Phase II", "Cantt Area", "Johar Town", "Bahria Enclave", "Old City"];

const EDUCATION = ["No formal education", "Primary", "Middle", "Matriculation (SSC)", "Intermediate (HSSC)", "Diploma / Vocational", "Bachelor's", "Master's", "MPhil / PhD", "Madrassa / Dars-e-Nizami"];
const EDU_W = [0.12, 0.12, 0.1, 0.2, 0.15, 0.05, 0.14, 0.08, 0.01, 0.03];
const OCCUPATIONS = [
  { o: "Business owner", b: true }, { o: "Shopkeeper", b: true }, { o: "Contractor", b: true }, { o: "Trader", b: true },
  { o: "Teacher", b: false }, { o: "Government servant", b: false }, { o: "Private employee", b: false }, { o: "Farmer", b: false },
  { o: "Doctor", b: false }, { o: "Engineer", b: false }, { o: "Driver", b: false }, { o: "Housewife", b: false },
  { o: "Student", b: false }, { o: "Retired", b: false }, { o: "Labourer", b: false },
];
const BIZ = ["Traders", "General Store", "Electronics", "Construction Co.", "Mart", "Enterprises", "Textiles", "Pharmacy", "Auto Parts", "Brothers"];

const ABROAD: Record<string, { cities: string[]; dial: string }> = {
  "Saudi Arabia": { cities: ["Riyadh", "Jeddah", "Dammam"], dial: "+966" },
  "United Arab Emirates": { cities: ["Dubai", "Abu Dhabi", "Sharjah"], dial: "+971" },
  "United Kingdom": { cities: ["London", "Birmingham", "Manchester"], dial: "+44" },
  "United States": { cities: ["New York", "Houston", "Chicago"], dial: "+1" },
  Canada: { cities: ["Toronto", "Mississauga"], dial: "+1" },
  Qatar: { cities: ["Doha"], dial: "+974" },
  Oman: { cities: ["Muscat"], dial: "+968" },
  Kuwait: { cities: ["Kuwait City"], dial: "+965" },
  Malaysia: { cities: ["Kuala Lumpur"], dial: "+60" },
  Australia: { cities: ["Sydney", "Melbourne"], dial: "+61" },
};
const ABROAD_W: Record<string, number> = { "Saudi Arabia": 5, "United Arab Emirates": 5, "United Kingdom": 3, "United States": 2, Canada: 1, Qatar: 1, Oman: 1, Kuwait: 1, Malaysia: 1, Australia: 1 };

const DISABILITY = ["Visual impairment", "Hearing impairment", "Physical / mobility", "Speech impairment", "Intellectual", "Multiple"];

let seeding: Promise<void> | null = null;

export function ensureSeed(): Promise<void> {
  if (!seeding) {
    seeding = runSeed().catch((err) => {
      seeding = null;
      throw err;
    });
  }
  return seeding;
}

const iso = (d: Date) => d.toISOString().slice(0, 10);
const addYears = (d: Date, y: number) => new Date(Date.UTC(d.getUTCFullYear() + y, d.getUTCMonth(), d.getUTCDate()));

async function runSeed() {
  const [{ count }] = await db.select({ count: sql<number>`count(*)::int` }).from(constituencies);
  if (count > 0) return;

  await db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(424242)`);
    const [{ count: again }] = await tx.select({ count: sql<number>`count(*)::int` }).from(constituencies);
    if (again > 0) return;

    const rand = mulberry32(20260101);
    const pick = <T,>(arr: readonly T[]) => arr[Math.floor(rand() * arr.length)];
    const weighted = (items: readonly string[], w: readonly number[]) => {
      let r = rand() * w.reduce((a, b) => a + b, 0);
      for (let i = 0; i < items.length; i++) {
        r -= w[i];
        if (r <= 0) return items[i];
      }
      return items[items.length - 1];
    };
    const digits = (n: number) => Array.from({ length: n }, () => Math.floor(rand() * 10)).join("");

    const cons = await tx
      .insert(constituencies)
      .values(CONSTITUENCIES.map((c) => ({ code: c.code, name: c.name, region: c.region, type: c.type, seats: c.seats })))
      .returning();

    const stationRows = cons.flatMap((c, ci) => {
      const n = 3 + (ci % 2);
      const city = CONSTITUENCIES[ci].city;
      return Array.from({ length: n }, (_, i) => ({
        constituencyId: c.id,
        code: `${c.code}-PS${String(i + 1).padStart(2, "0")}`,
        name: `${STATION_NAMES[(ci + i * 3) % STATION_NAMES.length]}, ${pick(AREAS)}`,
        address: `Street ${1 + Math.floor(rand() * 40)}, ${pick(AREAS)}, ${city}`,
        capacity: 600 + Math.floor(rand() * 8) * 100,
      }));
    });
    const stations = await tx.insert(pollingStations).values(stationRows).returning();

    type Row = typeof voters.$inferInsert & { id: number };
    const rows: Row[] = [];
    const usedCnic = new Set<string>();
    let seq = 1;
    let famSeq = 1;
    const now = new Date();

    cons.forEach((c, ci) => {
      const meta = CONSTITUENCIES[ci];
      const total = Math.round(170 * meta.weight);
      const cStations = stations.filter((s) => s.constituencyId === c.id);
      const turnout = 0.52 + rand() * 0.25;
      let fam: { no: string; last: string; father: string; street: string; house: string; area: string; left: number } | null = null;

      for (let i = 0; i < total; i++) {
        if (!fam || fam.left <= 0) {
          const last = pick(LAST);
          fam = {
            no: `FAM-${String(famSeq++).padStart(6, "0")}`,
            last,
            father: `${pick(MALE)} ${last}`,
            street: `Street ${1 + Math.floor(rand() * 40)}`,
            house: `${1 + Math.floor(rand() * 320)}${rand() < 0.2 ? "-A" : ""}`,
            area: `${pick(AREAS)}, ${meta.city}`,
            left: Math.floor(rand() * 4), // 0..3 more members
          };
        } else fam.left--;

        const gRoll = rand();
        const gender = gRoll < 0.51 ? "male" : gRoll < 0.995 ? "female" : "other";
        const first = gender === "female" ? pick(FEMALE) : pick(MALE);
        const age = 18 + Math.floor(Math.pow(rand(), 1.1) * 62);
        const dob = new Date(Date.UTC(now.getUTCFullYear() - age, Math.floor(rand() * 12), 1 + Math.floor(rand() * 28)));

        const sRoll = rand();
        const status = sRoll < 0.85 ? "active" : sRoll < 0.92 ? "pending" : sRoll < 0.95 ? "suspended" : sRoll < 0.97 ? "removed" : "deceased";
        const hasVoted = status === "active" && rand() < turnout;
        const registeredAt = new Date(now.getTime() - Math.floor(rand() * 900) * 86400000);
        const votedAt = hasVoted ? new Date(now.getTime() - Math.floor(rand() * 36) * 3600000) : null;
        const dateOfDeath = status === "deceased" ? iso(new Date(now.getTime() - Math.floor(rand() * 600) * 86400000)) : null;

        // CNIC: province digit + 4 digits, 7 digits, gender digit (odd male / even female)
        let cnic = "";
        do {
          const last = gender === "male" ? 1 + 2 * Math.floor(rand() * 5) : 2 * Math.floor(rand() * 5);
          cnic = `${meta.prov}${digits(4)}-${digits(7)}-${last}`;
        } while (usedCnic.has(cnic));
        usedCnic.add(cnic);

        const earliestIssue = addYears(dob, 18);
        const issueMs = Math.max(earliestIssue.getTime(), now.getTime() - Math.floor(rand() * 13 * 365) * 86400000);
        const issue = new Date(issueMs);
        const expiry = addYears(issue, 10);

        const occ = pick(OCCUPATIONS);
        const abroad = rand() < 0.07;
        const country = abroad ? weighted(Object.keys(ABROAD_W), Object.values(ABROAD_W)) : "";
        const abroadCity = abroad ? pick(ABROAD[country].cities) : "";
        const permanentAddress = fam.area;
        const sameAddr = !abroad && rand() < 0.75;
        const disabled = rand() < 0.04;
        const id = seq++;
        const nadraRoll = rand();
        const nadra = status === "pending" ? (nadraRoll < 0.3 ? "verified" : "unverified") : nadraRoll < 0.78 ? "verified" : nadraRoll < 0.96 ? "unverified" : "failed";
        const ntnRoll = rand();

        rows.push({
          id,
          voterNo: `${c.code}-${String(id).padStart(6, "0")}`,
          nationalId: cnic,
          cnicIssueDate: iso(issue),
          cnicExpiryDate: iso(expiry),
          ntn: occ.b && ntnRoll < 0.7 ? `${digits(7)}-${digits(1)}` : ntnRoll < 0.1 ? cnic : "",
          firstName: first,
          lastName: fam.last,
          fatherName: fam.father,
          gender,
          dateOfBirth: iso(dob),
          phone: abroad ? `${ABROAD[country].dial} ${digits(2)} ${digits(7)}` : `03${pick(["00", "01", "03", "11", "21", "31", "33", "34", "45"])}-${digits(7)}`,
          email: rand() < 0.45 ? `${first}.${fam.last}${id}@example.pk`.toLowerCase() : "",
          permanentStreet: fam.street,
          permanentHouse: fam.house,
          permanentAddress,
          currentStreet: sameAddr ? fam.street : abroad ? `Street ${1 + Math.floor(rand() * 90)}` : `Street ${1 + Math.floor(rand() * 40)}`,
          currentHouse: sameAddr ? fam.house : `${1 + Math.floor(rand() * 320)}`,
          currentAddress: sameAddr ? permanentAddress : abroad ? `${abroadCity}, ${country}` : `${pick(AREAS)}, ${meta.city}`,
          residence: abroad ? "abroad" : "pakistan",
          abroadCountry: country,
          abroadCity,
          education: weighted(EDUCATION, EDU_W),
          occupation: occ.o,
          businessName: occ.b ? `${rand() < 0.5 ? fam.last : first} ${pick(BIZ)}` : "",
          isDisabled: disabled,
          disabilityType: disabled ? pick(DISABILITY) : "",
          disabilityNote: disabled ? "Requires assistance at the polling station." : "",
          familyNo: fam.no,
          constituencyId: c.id,
          pollingStationId: status === "removed" && rand() < 0.5 ? null : pick(cStations).id,
          memberSince: iso(registeredAt),
          status,
          dateOfDeath,
          hasVoted,
          votedAt,
          nadraStatus: nadra,
          nadraVerifiedAt: nadra === "unverified" ? null : new Date(registeredAt.getTime() + 86400000),
          nadraReference: nadra === "unverified" ? "" : `SEED-${digits(8)}`,
          nadraMode: nadra === "unverified" ? "" : "sandbox",
          registeredAt,
        });
      }
    });

    for (let i = 0; i < rows.length; i += 400) {
      await tx.insert(voters).values(rows.slice(i, i + 400));
    }

    // Family members (CNIC family tree): registered relatives + unregistered minors
    const ageOf = (r: Row) => now.getUTCFullYear() - Number(r.dateOfBirth.slice(0, 4));
    const byFamily = new Map<string, Row[]>();
    rows.forEach((r) => byFamily.set(r.familyNo as string, [...(byFamily.get(r.familyNo as string) ?? []), r]));
    const fam: (typeof familyMembers.$inferInsert)[] = [];
    for (const members of byFamily.values()) {
      for (const me of members) {
        for (const other of members) {
          if (other.id === me.id) continue;
          const diff = ageOf(other) - ageOf(me);
          let relation = "Other";
          if (diff >= 16) relation = other.gender === "female" ? "Mother" : "Father";
          else if (diff <= -16) relation = other.gender === "female" ? "Daughter" : "Son";
          else if (me.gender !== other.gender && Math.abs(diff) <= 12 && ageOf(me) >= 24) relation = other.gender === "female" ? "Wife" : "Husband";
          else relation = other.gender === "female" ? "Sister" : "Brother";
          fam.push({ voterId: me.id, name: `${other.firstName} ${other.lastName}`, relation, cnic: other.nationalId, dateOfBirth: other.dateOfBirth, linkedVoterId: other.id });
        }
        if (rand() < 0.35 && ageOf(me) >= 26) {
          const kids = 1 + Math.floor(rand() * 2);
          for (let k = 0; k < kids; k++) {
            const female = rand() < 0.5;
            const kidAge = 1 + Math.floor(rand() * 16);
            fam.push({
              voterId: me.id,
              name: `${female ? pick(FEMALE) : pick(MALE)} ${me.lastName}`,
              relation: female ? "Daughter" : "Son",
              cnic: "",
              dateOfBirth: iso(new Date(Date.UTC(now.getUTCFullYear() - kidAge, Math.floor(rand() * 12), 1 + Math.floor(rand() * 28)))),
              linkedVoterId: null,
            });
          }
        }
      }
    }
    for (let i = 0; i < fam.length; i += 800) await tx.insert(familyMembers).values(fam.slice(i, i + 800));

    // Sample constituency transfers
    const movable = rows.filter((r) => r.status === "active" && !r.hasVoted).slice(0, 400).filter((_, i) => i % 14 === 0);
    const transfers: (typeof voterTransfers.$inferInsert)[] = [];
    for (const r of movable) {
      const from = pick(cons.filter((c) => c.id !== r.constituencyId));
      const date = iso(new Date(now.getTime() - (20 + Math.floor(rand() * 300)) * 86400000));
      transfers.push({
        voterId: r.id,
        fromConstituencyId: from.id,
        toConstituencyId: r.constituencyId,
        toStationId: r.pollingStationId ?? null,
        reason: pick(["Relocation / change of residence", "Marriage", "Employment / business", "Correction of registry error"]),
        remarks: "",
        effectiveDate: date,
      });
      await tx.update(voters).set({ memberSince: date }).where(sql`${voters.id} = ${r.id}`);
    }
    if (transfers.length) await tx.insert(voterTransfers).values(transfers);

    await tx.execute(sql`select setval(pg_get_serial_sequence('voters','id'), (select max(id) from voters))`);
    await tx.insert(auditLogs).values({
      action: "seed",
      entity: "system",
      description: `Registry initialised with sample data: ${cons.length} constituencies, ${stations.length} polling stations and ${rows.length} voters.`,
    });
  });
}
