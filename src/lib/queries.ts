import { alias } from "drizzle-orm/pg-core";
import { and, asc, count, desc, eq, getTableColumns, ilike, isNull, ne, or, sql, type SQL } from "drizzle-orm";
import { db } from "@/db";
import { auditLogs, constituencies, familyMembers, pollingStations, voterTransfers, voters } from "@/db/schema";
import { PAGE_SIZE } from "./constants";
import { ensureSeed } from "./seed";

export type VoterFilters = {
  q?: string;
  constituency?: string;
  station?: string;
  status?: string;
  gender?: string;
  voted?: string;
  residence?: string;
  disability?: string;
  nadra?: string;
  biometric?: string;
  page?: number;
  sort?: string;
};

function buildWhere(f: VoterFilters): SQL | undefined {
  const conds: SQL[] = [];
  if (f.q?.trim()) {
    const term = `%${f.q.trim()}%`;
    const digitsOnly = f.q.replace(/\D/g, "");
    const c = or(
      ilike(voters.firstName, term),
      ilike(voters.lastName, term),
      ilike(voters.fatherName, term),
      ilike(voters.voterNo, term),
      ilike(voters.nationalId, term),
      ilike(voters.familyNo, term),
      ilike(voters.phone, term),
      ilike(voters.businessName, term),
      ilike(voters.ntn, term),
      ilike(sql`${voters.firstName} || ' ' || ${voters.lastName}`, term),
      digitsOnly.length >= 5 ? ilike(sql`replace(${voters.nationalId}, '-', '')`, `%${digitsOnly}%`) : undefined,
    );
    if (c) conds.push(c);
  }
  if (f.constituency) conds.push(eq(voters.constituencyId, Number(f.constituency)));
  if (f.station === "none") conds.push(isNull(voters.pollingStationId));
  else if (f.station) conds.push(eq(voters.pollingStationId, Number(f.station)));
  if (f.status) conds.push(eq(voters.status, f.status));
  if (f.gender) conds.push(eq(voters.gender, f.gender));
  if (f.voted === "yes") conds.push(eq(voters.hasVoted, true));
  if (f.voted === "no") conds.push(eq(voters.hasVoted, false));
  if (f.residence) conds.push(eq(voters.residence, f.residence));
  if (f.disability === "yes") conds.push(eq(voters.isDisabled, true));
  if (f.nadra) conds.push(eq(voters.nadraStatus, f.nadra));
  if (f.biometric === "enrolled") conds.push(or(eq(voters.biometricStatus, "enrolled"), eq(voters.biometricStatus, "verified"))!);
  else if (f.biometric) conds.push(eq(voters.biometricStatus, f.biometric));
  return conds.length ? and(...conds) : undefined;
}

function buildOrder(sort?: string) {
  switch (sort) {
    case "name":
      return [asc(voters.lastName), asc(voters.firstName)];
    case "oldest":
      return [asc(voters.registeredAt)];
    case "age":
      return [asc(voters.dateOfBirth)];
    case "cnic":
      return [asc(voters.cnicExpiryDate)];
    default:
      return [desc(voters.registeredAt), desc(voters.id)];
  }
}

const voterSelect = {
  ...getTableColumns(voters),
  constituencyName: constituencies.name,
  constituencyCode: constituencies.code,
  stationName: pollingStations.name,
  stationCode: pollingStations.code,
  stationAddress: pollingStations.address,
};

export async function listVoters(f: VoterFilters) {
  await ensureSeed();
  const where = buildWhere(f);
  const page = Math.max(1, f.page ?? 1);
  const [rows, [{ total }]] = await Promise.all([
    db
      .select(voterSelect)
      .from(voters)
      .innerJoin(constituencies, eq(voters.constituencyId, constituencies.id))
      .leftJoin(pollingStations, eq(voters.pollingStationId, pollingStations.id))
      .where(where)
      .orderBy(...buildOrder(f.sort))
      .limit(PAGE_SIZE)
      .offset((page - 1) * PAGE_SIZE),
    db.select({ total: count() }).from(voters).where(where),
  ]);
  return { rows, total, page, pages: Math.max(1, Math.ceil(total / PAGE_SIZE)) };
}

export async function countVoters(f: VoterFilters) {
  await ensureSeed();
  const [{ total }] = await db.select({ total: count() }).from(voters).where(buildWhere(f));
  return total;
}

export async function exportVoters(f: VoterFilters, limit = 50000) {
  await ensureSeed();
  return db
    .select(voterSelect)
    .from(voters)
    .innerJoin(constituencies, eq(voters.constituencyId, constituencies.id))
    .leftJoin(pollingStations, eq(voters.pollingStationId, pollingStations.id))
    .where(buildWhere(f))
    .orderBy(asc(constituencies.code), asc(voters.lastName), asc(voters.firstName))
    .limit(limit);
}

export async function getVoter(id: number) {
  await ensureSeed();
  const [row] = await db
    .select(voterSelect)
    .from(voters)
    .innerJoin(constituencies, eq(voters.constituencyId, constituencies.id))
    .leftJoin(pollingStations, eq(voters.pollingStationId, pollingStations.id))
    .where(eq(voters.id, id));
  return row ?? null;
}

export async function getVoterFamily(voterId: number, familyNo: string) {
  const members = await db
    .select({
      id: familyMembers.id,
      name: familyMembers.name,
      relation: familyMembers.relation,
      cnic: familyMembers.cnic,
      dateOfBirth: familyMembers.dateOfBirth,
      linkedVoterId: familyMembers.linkedVoterId,
      linkedVoterNo: voters.voterNo,
      linkedStatus: voters.status,
    })
    .from(familyMembers)
    .leftJoin(voters, eq(familyMembers.linkedVoterId, voters.id))
    .where(eq(familyMembers.voterId, voterId))
    .orderBy(asc(familyMembers.id));
  const linked = new Set(members.map((m) => m.linkedVoterId).filter(Boolean));
  const sameFamily = familyNo
    ? await db
        .select({
          id: voters.id,
          firstName: voters.firstName,
          lastName: voters.lastName,
          voterNo: voters.voterNo,
          status: voters.status,
          gender: voters.gender,
          dateOfBirth: voters.dateOfBirth,
          hasFacePhoto: voters.hasFacePhoto,
          updatedAt: voters.updatedAt,
          constituencyCode: constituencies.code,
        })
        .from(voters)
        .innerJoin(constituencies, eq(voters.constituencyId, constituencies.id))
        .where(and(eq(voters.familyNo, familyNo), ne(voters.id, voterId)))
        .orderBy(asc(voters.dateOfBirth))
    : [];
  return { members, voterMembers: sameFamily.filter((v) => !linked.has(v.id) || true) };
}

const fromC = alias(constituencies, "from_c");
const toC = alias(constituencies, "to_c");

const transferSelect = {
  id: voterTransfers.id,
  voterId: voterTransfers.voterId,
  effectiveDate: voterTransfers.effectiveDate,
  reason: voterTransfers.reason,
  remarks: voterTransfers.remarks,
  createdAt: voterTransfers.createdAt,
  fromCode: fromC.code,
  fromName: fromC.name,
  toCode: toC.code,
  toName: toC.name,
};

export async function getVoterTransfers(voterId: number) {
  return db
    .select(transferSelect)
    .from(voterTransfers)
    .innerJoin(fromC, eq(voterTransfers.fromConstituencyId, fromC.id))
    .innerJoin(toC, eq(voterTransfers.toConstituencyId, toC.id))
    .where(eq(voterTransfers.voterId, voterId))
    .orderBy(desc(voterTransfers.effectiveDate), desc(voterTransfers.id));
}

export async function listTransfers(page: number, constituency?: string) {
  await ensureSeed();
  const size = 20;
  const where = constituency
    ? or(eq(voterTransfers.fromConstituencyId, Number(constituency)), eq(voterTransfers.toConstituencyId, Number(constituency)))
    : undefined;
  const [rows, [{ total }]] = await Promise.all([
    db
      .select({
        ...transferSelect,
        voterNo: voters.voterNo,
        firstName: voters.firstName,
        lastName: voters.lastName,
      })
      .from(voterTransfers)
      .innerJoin(voters, eq(voterTransfers.voterId, voters.id))
      .innerJoin(fromC, eq(voterTransfers.fromConstituencyId, fromC.id))
      .innerJoin(toC, eq(voterTransfers.toConstituencyId, toC.id))
      .where(where)
      .orderBy(desc(voterTransfers.effectiveDate), desc(voterTransfers.id))
      .limit(size)
      .offset((page - 1) * size),
    db.select({ total: count() }).from(voterTransfers).where(where),
  ]);
  return { rows, total, pages: Math.max(1, Math.ceil(total / size)), size };
}

export async function listConstituencyOptions() {
  await ensureSeed();
  return db
    .select({ id: constituencies.id, code: constituencies.code, name: constituencies.name })
    .from(constituencies)
    .orderBy(asc(constituencies.code));
}

export async function listStationOptions() {
  await ensureSeed();
  return db
    .select({
      id: pollingStations.id,
      code: pollingStations.code,
      name: pollingStations.name,
      constituencyId: pollingStations.constituencyId,
    })
    .from(pollingStations)
    .orderBy(asc(pollingStations.code));
}

const registeredCount = sql<number>`count(${voters.id})::int`;
const activeCount = sql<number>`count(${voters.id}) filter (where ${voters.status} = 'active')::int`;
const votedCount = sql<number>`count(${voters.id}) filter (where ${voters.hasVoted})::int`;
const pendingCount = sql<number>`count(${voters.id}) filter (where ${voters.status} = 'pending')::int`;

export async function constituencySummaries() {
  await ensureSeed();
  return db
    .select({
      id: constituencies.id,
      code: constituencies.code,
      name: constituencies.name,
      region: constituencies.region,
      type: constituencies.type,
      seats: constituencies.seats,
      registered: registeredCount,
      active: activeCount,
      pending: pendingCount,
      voted: votedCount,
      overseas: sql<number>`count(${voters.id}) filter (where ${voters.residence} = 'abroad')::int`,
      disabled: sql<number>`count(${voters.id}) filter (where ${voters.isDisabled})::int`,
      stations: sql<number>`(select count(*)::int from ${pollingStations} where ${pollingStations.constituencyId} = ${constituencies.id})`,
    })
    .from(constituencies)
    .leftJoin(voters, eq(voters.constituencyId, constituencies.id))
    .groupBy(constituencies.id)
    .orderBy(asc(constituencies.code));
}

export async function getConstituency(id: number) {
  await ensureSeed();
  const [row] = await db.select().from(constituencies).where(eq(constituencies.id, id));
  if (!row) return null;
  const [stats] = await db
    .select({
      registered: registeredCount,
      active: activeCount,
      pending: pendingCount,
      voted: votedCount,
      suspended: sql<number>`count(${voters.id}) filter (where ${voters.status} = 'suspended')::int`,
      removed: sql<number>`count(${voters.id}) filter (where ${voters.status} = 'removed')::int`,
      deceased: sql<number>`count(${voters.id}) filter (where ${voters.status} = 'deceased')::int`,
      male: sql<number>`count(${voters.id}) filter (where ${voters.gender} = 'male')::int`,
      female: sql<number>`count(${voters.id}) filter (where ${voters.gender} = 'female')::int`,
      other: sql<number>`count(${voters.id}) filter (where ${voters.gender} = 'other')::int`,
      overseas: sql<number>`count(${voters.id}) filter (where ${voters.residence} = 'abroad')::int`,
      disabled: sql<number>`count(${voters.id}) filter (where ${voters.isDisabled})::int`,
      transfersIn: sql<number>`(select count(*)::int from ${voterTransfers} where ${voterTransfers.toConstituencyId} = ${id})`,
      transfersOut: sql<number>`(select count(*)::int from ${voterTransfers} where ${voterTransfers.fromConstituencyId} = ${id})`,
    })
    .from(voters)
    .where(eq(voters.constituencyId, id));
  const stations = await db
    .select({
      id: pollingStations.id,
      code: pollingStations.code,
      name: pollingStations.name,
      address: pollingStations.address,
      capacity: pollingStations.capacity,
      assigned: registeredCount,
      voted: votedCount,
    })
    .from(pollingStations)
    .leftJoin(voters, eq(voters.pollingStationId, pollingStations.id))
    .where(eq(pollingStations.constituencyId, id))
    .groupBy(pollingStations.id)
    .orderBy(asc(pollingStations.code));
  return { ...row, stats, stations };
}

function ageBucketSql() {
  return sql.raw(`case
    when date_part('year', age(date_of_birth)) < 25 then '18-24'
    when date_part('year', age(date_of_birth)) < 35 then '25-34'
    when date_part('year', age(date_of_birth)) < 45 then '35-44'
    when date_part('year', age(date_of_birth)) < 55 then '45-54'
    when date_part('year', age(date_of_birth)) < 65 then '55-64'
    else '65+' end`);
}

export async function dashboardData() {
  await ensureSeed();
  const [[totals], genders, ageRows, statusRows, recent, activity, trend, overseas] = await Promise.all([
    db
      .select({
        registered: registeredCount,
        active: activeCount,
        pending: pendingCount,
        voted: votedCount,
        constituencies: sql<number>`(select count(*)::int from ${constituencies})`,
        stations: sql<number>`(select count(*)::int from ${pollingStations})`,
        newThisMonth: sql<number>`count(${voters.id}) filter (where ${voters.registeredAt} >= date_trunc('month', now()))::int`,
        unassigned: sql<number>`count(${voters.id}) filter (where ${voters.pollingStationId} is null and ${voters.status} = 'active')::int`,
        nadraVerified: sql<number>`count(${voters.id}) filter (where ${voters.nadraStatus} = 'verified')::int`,
        biometricEnrolled: sql<number>`count(${voters.id}) filter (where ${voters.biometricStatus} in ('enrolled','verified'))::int`,
        withPhoto: sql<number>`count(${voters.id}) filter (where ${voters.hasFacePhoto})::int`,
        overseas: sql<number>`count(${voters.id}) filter (where ${voters.residence} = 'abroad')::int`,
        disabled: sql<number>`count(${voters.id}) filter (where ${voters.isDisabled})::int`,
        deceased: sql<number>`count(${voters.id}) filter (where ${voters.status} = 'deceased')::int`,
        cnicExpired: sql<number>`count(${voters.id}) filter (where ${voters.cnicExpiryDate} < current_date and ${voters.status} = 'active')::int`,
        transfers: sql<number>`(select count(*)::int from ${voterTransfers})`,
      })
      .from(voters),
    db.select({ key: voters.gender, value: sql<number>`count(*)::int` }).from(voters).groupBy(voters.gender),
    db.execute<{ bucket: string; value: number }>(sql`
      select ${ageBucketSql()} as bucket, count(*)::int as value
      from ${voters} group by 1 order by 1`),
    db.select({ key: voters.status, value: sql<number>`count(*)::int` }).from(voters).groupBy(voters.status),
    db
      .select({
        id: voters.id,
        firstName: voters.firstName,
        lastName: voters.lastName,
        voterNo: voters.voterNo,
        status: voters.status,
        hasFacePhoto: voters.hasFacePhoto,
        updatedAt: voters.updatedAt,
        registeredAt: voters.registeredAt,
        constituencyCode: constituencies.code,
      })
      .from(voters)
      .innerJoin(constituencies, eq(voters.constituencyId, constituencies.id))
      .orderBy(desc(voters.registeredAt), desc(voters.id))
      .limit(6),
    db.select().from(auditLogs).orderBy(desc(auditLogs.createdAt), desc(auditLogs.id)).limit(6),
    db.execute<{ month: string; value: number }>(sql`
      select to_char(date_trunc('month', registered_at), 'Mon YY') as month,
             count(*)::int as value, date_trunc('month', registered_at) as m
      from voters
      where registered_at >= date_trunc('month', now()) - interval '5 months'
      group by m order by m`),
    db
      .select({ country: voters.abroadCountry, value: sql<number>`count(*)::int` })
      .from(voters)
      .where(eq(voters.residence, "abroad"))
      .groupBy(voters.abroadCountry)
      .orderBy(desc(sql`count(*)`))
      .limit(6),
  ]);
  return {
    totals,
    genders,
    ages: [...ageRows.rows],
    statuses: statusRows,
    recent,
    activity,
    trend: [...trend.rows],
    overseas,
  };
}

export async function reportData() {
  await ensureSeed();
  const [byConstituency, ageMatrix, genderMatrix, education, overseas, flows] = await Promise.all([
    constituencySummaries(),
    db.execute<{ code: string; bucket: string; value: number }>(sql`
      select c.code as code, ${ageBucketSql()} as bucket, count(*)::int as value
      from voters v join constituencies c on c.id = v.constituency_id
      group by 1, 2`),
    db
      .select({
        code: constituencies.code,
        male: sql<number>`count(${voters.id}) filter (where ${voters.gender} = 'male')::int`,
        female: sql<number>`count(${voters.id}) filter (where ${voters.gender} = 'female')::int`,
        other: sql<number>`count(${voters.id}) filter (where ${voters.gender} = 'other')::int`,
        suspended: sql<number>`count(${voters.id}) filter (where ${voters.status} = 'suspended')::int`,
        removed: sql<number>`count(${voters.id}) filter (where ${voters.status} = 'removed')::int`,
        deceased: sql<number>`count(${voters.id}) filter (where ${voters.status} = 'deceased')::int`,
      })
      .from(constituencies)
      .leftJoin(voters, eq(voters.constituencyId, constituencies.id))
      .groupBy(constituencies.code)
      .orderBy(asc(constituencies.code)),
    db
      .select({ key: voters.education, value: sql<number>`count(*)::int` })
      .from(voters)
      .groupBy(voters.education)
      .orderBy(desc(sql`count(*)`)),
    db
      .select({
        country: voters.abroadCountry,
        value: sql<number>`count(*)::int`,
        cities: sql<string>`string_agg(distinct ${voters.abroadCity}, ', ')`,
      })
      .from(voters)
      .where(eq(voters.residence, "abroad"))
      .groupBy(voters.abroadCountry)
      .orderBy(desc(sql`count(*)`)),
    db.execute<{ code: string; inflow: number; outflow: number }>(sql`
      select c.code as code,
        (select count(*)::int from voter_transfers t where t.to_constituency_id = c.id) as inflow,
        (select count(*)::int from voter_transfers t where t.from_constituency_id = c.id) as outflow
      from constituencies c order by c.code`),
  ]);
  return { byConstituency, ageMatrix: [...ageMatrix.rows], genderMatrix, education, overseas, flows: [...flows.rows] };
}

export async function listAudit(page: number, entity?: string) {
  await ensureSeed();
  const size = 25;
  const where = entity ? eq(auditLogs.entity, entity) : undefined;
  const [rows, [{ total }]] = await Promise.all([
    db
      .select()
      .from(auditLogs)
      .where(where)
      .orderBy(desc(auditLogs.createdAt), desc(auditLogs.id))
      .limit(size)
      .offset((page - 1) * size),
    db.select({ total: count() }).from(auditLogs).where(where),
  ]);
  return { rows, total, pages: Math.max(1, Math.ceil(total / size)) };
}

export async function reportStations() {
  await ensureSeed();
  return db
    .select({
      id: pollingStations.id,
      code: pollingStations.code,
      name: pollingStations.name,
      address: pollingStations.address,
      capacity: pollingStations.capacity,
      constituencyId: constituencies.id,
      constituencyCode: constituencies.code,
      constituencyName: constituencies.name,
      assigned: registeredCount,
      voted: votedCount,
    })
    .from(pollingStations)
    .innerJoin(constituencies, eq(pollingStations.constituencyId, constituencies.id))
    .leftJoin(voters, eq(voters.pollingStationId, pollingStations.id))
    .groupBy(pollingStations.id, constituencies.id)
    .orderBy(asc(pollingStations.code));
}

export async function exportTransfers(limit = 50000) {
  await ensureSeed();
  return db
    .select({
      ...transferSelect,
      voterNo: voters.voterNo,
      cnic: voters.nationalId,
      firstName: voters.firstName,
      lastName: voters.lastName,
    })
    .from(voterTransfers)
    .innerJoin(voters, eq(voterTransfers.voterId, voters.id))
    .innerJoin(fromC, eq(voterTransfers.fromConstituencyId, fromC.id))
    .innerJoin(toC, eq(voterTransfers.toConstituencyId, toC.id))
    .orderBy(desc(voterTransfers.effectiveDate), desc(voterTransfers.id))
    .limit(limit);
}

export async function exportAudit(limit = 5000) {
  await ensureSeed();
  return db.select().from(auditLogs).orderBy(desc(auditLogs.createdAt), desc(auditLogs.id)).limit(limit);
}

const linkedVoter = alias(voters, "linked_voter");

export async function exportFamilyMembers(limit = 50000) {
  await ensureSeed();
  return db
    .select({
      ownerCnic: voters.nationalId,
      ownerNo: voters.voterNo,
      ownerFirst: voters.firstName,
      ownerLast: voters.lastName,
      name: familyMembers.name,
      relation: familyMembers.relation,
      cnic: familyMembers.cnic,
      dateOfBirth: familyMembers.dateOfBirth,
      linkedNo: linkedVoter.voterNo,
    })
    .from(familyMembers)
    .innerJoin(voters, eq(familyMembers.voterId, voters.id))
    .leftJoin(linkedVoter, eq(familyMembers.linkedVoterId, linkedVoter.id))
    .orderBy(asc(voters.voterNo), asc(familyMembers.id))
    .limit(limit);
}
