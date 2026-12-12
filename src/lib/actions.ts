"use server";

import { and, eq, ne, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { auditLogs, constituencies, familyMembers, pollingStations, voterMedia, voterTransfers, voters } from "@/db/schema";
import {
  CONSTITUENCY_TYPES,
  FAMILY_RELATIONS,
  STATUSES,
  TRANSFER_REASONS,
} from "./constants";
import { dbFields, isDate, today, validateVoterValues, VOTER_FIELDS } from "./voter-validation";
import { getOperator, OPERATOR_COOKIE } from "./operator";
import { cookies } from "next/headers";
import { biometricLive, matchBiometrics, normaliseCnic, verifyCnicWithNadra } from "./nadra";

export type FormState = {
  ok?: boolean;
  message?: string;
  errors?: Record<string, string>;
  values?: Record<string, string>;
};

function str(fd: FormData, key: string): string {
  const v = fd.get(key);
  return typeof v === "string" ? v.trim() : "";
}


async function log(action: string, entity: string, entityId: number | null, description: string) {
  await db.insert(auditLogs).values({ action, entity, entityId, description, actor: await getOperator() });
}

/** Sets the operator name shown on reports ("Printed by") and recorded in the audit log. */
export async function setOperator(fd: FormData) {
  const name = str(fd, "operator").replace(/[\u0000-\u001F\u007F]/g, "").slice(0, 60);
  if (name.length < 2) return;
  (await cookies()).set(OPERATOR_COOKIE, name, { httpOnly: true, sameSite: "lax", path: "/", maxAge: 60 * 60 * 24 * 365 });
  revalidatePath("/", "layout");
}

function refresh() {
  revalidatePath("/", "layout");
}

/* ------------------------------- Media -------------------------------- */

async function readImage(file: File): Promise<{ buf: Buffer; mime: string } | { error: string }> {
  if (file.size === 0) return { error: "File is empty." };
  if (file.size > 2 * 1024 * 1024) return { error: "Image must be smaller than 2 MB." };
  const buf = Buffer.from(await file.arrayBuffer());
  let mime = "";
  if (buf[0] === 0xff && buf[1] === 0xd8) mime = "image/jpeg";
  else if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) mime = "image/png";
  else if (buf.subarray(0, 4).toString() === "RIFF" && buf.subarray(8, 12).toString() === "WEBP") mime = "image/webp";
  if (!mime) return { error: "Only JPEG, PNG or WebP images are supported." };
  return { buf, mime };
}

async function syncBiometric(voterId: number) {
  const media = await db.select({ kind: voterMedia.kind }).from(voterMedia).where(eq(voterMedia.voterId, voterId));
  const face = media.some((m) => m.kind === "face");
  const thumb = media.some((m) => m.kind === "thumb");
  await db
    .update(voters)
    .set({
      hasFacePhoto: face,
      hasThumb: thumb,
      biometricStatus: face && thumb ? "enrolled" : face || thumb ? "partial" : "not_enrolled",
      biometricCheckedAt: null,
      biometricMethod: "",
      updatedAt: new Date(),
    })
    .where(eq(voters.id, voterId));
}

async function saveMedia(voterId: number, kind: "face" | "thumb", file: File): Promise<string | null> {
  const img = await readImage(file);
  if ("error" in img) return img.error;
  await db
    .insert(voterMedia)
    .values({ voterId, kind, mime: img.mime, size: img.buf.length, data: img.buf })
    .onConflictDoUpdate({
      target: [voterMedia.voterId, voterMedia.kind],
      set: { mime: img.mime, size: img.buf.length, data: img.buf, createdAt: new Date() },
    });
  await syncBiometric(voterId);
  return null;
}

export async function uploadMedia(voterId: number, fd: FormData): Promise<FormState> {
  const kind = str(fd, "kind");
  const file = fd.get("file");
  if ((kind !== "face" && kind !== "thumb") || !(file instanceof File)) return { message: "Invalid upload." };
  const [v] = await db.select({ id: voters.id, voterNo: voters.voterNo }).from(voters).where(eq(voters.id, voterId));
  if (!v) return { message: "Voter not found." };
  const err = await saveMedia(voterId, kind, file);
  if (err) return { message: err };
  await log("update", "voter", voterId, `${kind === "face" ? "Photograph" : "Thumb impression"} captured for ${v.voterNo}.`);
  refresh();
  return { ok: true, message: kind === "face" ? "Photograph saved." : "Thumb impression saved." };
}

export async function deleteMedia(voterId: number, kind: string) {
  if (kind !== "face" && kind !== "thumb") return;
  await db.delete(voterMedia).where(and(eq(voterMedia.voterId, voterId), eq(voterMedia.kind, kind)));
  await syncBiometric(voterId);
  await log("update", "voter", voterId, `${kind === "face" ? "Photograph" : "Thumb impression"} removed.`);
  refresh();
}

/* ------------------------------- Voters ------------------------------- */

function parseVoter(fd: FormData) {
  const values: Record<string, string> = {};
  for (const k of VOTER_FIELDS) values[k] = str(fd, k);
  return validateVoterValues(values);
}

async function validateStation(values: Record<string, string>, errors: Record<string, string>) {
  if (!values.pollingStationId || errors.constituencyId) return;
  const [st] = await db
    .select({ constituencyId: pollingStations.constituencyId })
    .from(pollingStations)
    .where(eq(pollingStations.id, Number(values.pollingStationId)));
  if (!st || st.constituencyId !== Number(values.constituencyId))
    errors.pollingStationId = "Polling station must belong to the selected constituency";
}

function photoFrom(fd: FormData): File | null {
  const f = fd.get("photo");
  return f instanceof File && f.size > 0 ? f : null;
}

export async function createVoter(_prev: FormState, fd: FormData): Promise<FormState> {
  const { values, errors } = parseVoter(fd);
  await validateStation(values, errors);
  if (!errors.nationalId) {
    const [dup] = await db.select({ id: voters.id }).from(voters).where(eq(voters.nationalId, values.nationalId));
    if (dup) errors.nationalId = "A voter with this CNIC is already registered";
  }
  const photo = photoFrom(fd);
  if (photo) {
    const chk = await readImage(photo);
    if ("error" in chk) errors.photo = chk.error;
  }
  if (Object.keys(errors).length) return { errors, values, message: "Please correct the highlighted fields." };

  const [cons] = await db.select().from(constituencies).where(eq(constituencies.id, Number(values.constituencyId)));
  if (!cons) return { errors: { constituencyId: "Constituency not found" }, values };

  const nextId = await db
    .execute<{ nextId: number }>(sql`select nextval(pg_get_serial_sequence('voters','id'))::int as "nextId"`)
    .then((r) => r.rows[0].nextId);
  const voterNo = `${cons.code}-${String(nextId).padStart(6, "0")}`;

  await db.insert(voters).values({
    ...dbFields(values),
    id: nextId,
    voterNo,
    constituencyId: cons.id,
    pollingStationId: values.pollingStationId ? Number(values.pollingStationId) : null,
    memberSince: today(),
  });
  if (photo) await saveMedia(nextId, "face", photo);
  await log("create", "voter", nextId, `Registered voter ${values.firstName} ${values.lastName} (${voterNo}) in ${cons.name}.`);
  refresh();
  redirect(`/voters/${nextId}?created=1`);
}

export async function updateVoter(_prev: FormState, fd: FormData): Promise<FormState> {
  const id = Number(str(fd, "id"));
  const { values, errors } = parseVoter(fd);
  if (!Number.isInteger(id)) return { message: "Voter not found.", values };
  const [current] = await db.select().from(voters).where(eq(voters.id, id));
  if (!current) return { message: "Voter not found.", values };
  if (Number(values.constituencyId) !== current.constituencyId) {
    errors.constituencyId = "Use “Transfer constituency” to move a voter — it keeps a transfer record.";
  }
  await validateStation(values, errors);
  if (!errors.nationalId) {
    const [dup] = await db
      .select({ id: voters.id })
      .from(voters)
      .where(and(eq(voters.nationalId, values.nationalId), ne(voters.id, id)));
    if (dup) errors.nationalId = "Another voter already uses this CNIC";
  }
  const photo = photoFrom(fd);
  if (photo) {
    const chk = await readImage(photo);
    if ("error" in chk) errors.photo = chk.error;
  }
  if (Object.keys(errors).length) return { errors, values, message: "Please correct the highlighted fields." };

  const identityChanged =
    current.nationalId !== values.nationalId ||
    current.dateOfBirth !== values.dateOfBirth ||
    current.firstName !== values.firstName ||
    current.lastName !== values.lastName ||
    current.cnicExpiryDate !== values.cnicExpiryDate ||
    current.cnicIssueDate !== values.cnicIssueDate;
  const active = values.status === "active";

  await db
    .update(voters)
    .set({
      ...dbFields(values),
      pollingStationId: values.pollingStationId ? Number(values.pollingStationId) : null,
      hasVoted: active ? current.hasVoted : false,
      votedAt: active ? current.votedAt : null,
      ...(identityChanged ? { nadraStatus: "unverified", nadraVerifiedAt: null, nadraReference: "", nadraMode: "" } : {}),
      updatedAt: new Date(),
    })
    .where(eq(voters.id, id));
  if (photo) await saveMedia(id, "face", photo);
  await log(
    "update",
    "voter",
    id,
    `Updated record of ${values.firstName} ${values.lastName} (${current.voterNo}).${identityChanged ? " Identity details changed — NADRA verification reset." : ""}`,
  );
  refresh();
  redirect(`/voters/${id}?updated=1`);
}

export async function setVoterStatus(id: number, status: string) {
  if (!(STATUSES as readonly string[]).includes(status) || status === "deceased") return;
  const [v] = await db.select().from(voters).where(eq(voters.id, id));
  if (!v) return;
  await db
    .update(voters)
    .set({
      status,
      dateOfDeath: null,
      hasVoted: status === "active" ? v.hasVoted : false,
      votedAt: status === "active" ? v.votedAt : null,
      updatedAt: new Date(),
    })
    .where(eq(voters.id, id));
  await log("status", "voter", id, `Status of ${v.firstName} ${v.lastName} (${v.voterNo}) changed from ${v.status} to ${status}.`);
  refresh();
}

export async function markDeceased(id: number, fd: FormData) {
  const date = str(fd, "dateOfDeath");
  const [v] = await db.select().from(voters).where(eq(voters.id, id));
  if (!v) redirect("/voters");
  if (!isDate(date) || date > today() || date < v.dateOfBirth) redirect(`/voters/${id}?error=death-date`);
  await db
    .update(voters)
    .set({ status: "deceased", dateOfDeath: date, hasVoted: false, votedAt: null, updatedAt: new Date() })
    .where(eq(voters.id, id));
  await log("status", "voter", id, `${v.firstName} ${v.lastName} (${v.voterNo}) recorded as deceased on ${date}. Removed from the eligible roll.`);
  refresh();
  redirect(`/voters/${id}?deceased=1`);
}

export async function toggleVoted(id: number) {
  const [v] = await db.select().from(voters).where(eq(voters.id, id));
  if (!v || v.status !== "active") return;
  const next = !v.hasVoted;
  await db
    .update(voters)
    .set({ hasVoted: next, votedAt: next ? new Date() : null, updatedAt: new Date() })
    .where(eq(voters.id, id));
  await log("turnout", "voter", id, `${next ? "Marked" : "Unmarked"} ${v.firstName} ${v.lastName} (${v.voterNo}) as ${next ? "having voted" : "not voted"}.`);
  refresh();
}

export async function deleteVoter(id: number) {
  const [v] = await db.select().from(voters).where(eq(voters.id, id));
  if (!v) redirect("/voters");
  await db.delete(voters).where(eq(voters.id, id));
  await log("delete", "voter", id, `Deleted voter ${v.firstName} ${v.lastName} (${v.voterNo}).`);
  refresh();
  redirect("/voters?deleted=1");
}

/* ------------------------------ Transfers ------------------------------ */

export async function transferVoter(_prev: FormState, fd: FormData): Promise<FormState> {
  const id = Number(str(fd, "voterId"));
  const values = {
    toConstituencyId: str(fd, "toConstituencyId"),
    toStationId: str(fd, "toStationId"),
    reason: str(fd, "reason"),
    effectiveDate: str(fd, "effectiveDate") || today(),
    remarks: str(fd, "remarks"),
  };
  const errors: Record<string, string> = {};
  if (!Number.isInteger(id)) return { message: "Voter not found.", values };
  const [v] = await db.select().from(voters).where(eq(voters.id, id));
  if (!v) return { message: "Voter not found.", values };
  if (["removed", "deceased"].includes(v.status)) return { message: `A ${v.status} voter cannot be transferred.`, values };
  if (v.hasVoted) return { message: "This voter has already cast a ballot in the current cycle; the vote cannot be transferred now.", values };

  const toId = Number(values.toConstituencyId);
  if (!toId) errors.toConstituencyId = "Select the new constituency";
  else if (toId === v.constituencyId) errors.toConstituencyId = "Voter is already in this constituency";
  if (!(TRANSFER_REASONS as readonly string[]).includes(values.reason)) errors.reason = "Select a reason";
  if (!isDate(values.effectiveDate) || values.effectiveDate > today()) errors.effectiveDate = "Enter a valid effective date (not in the future)";

  const [target] = toId ? await db.select().from(constituencies).where(eq(constituencies.id, toId)) : [];
  if (toId && !target) errors.toConstituencyId = "Constituency not found";
  if (values.toStationId && target) {
    const [st] = await db.select().from(pollingStations).where(eq(pollingStations.id, Number(values.toStationId)));
    if (!st || st.constituencyId !== target.id) errors.toStationId = "Station does not belong to the new constituency";
  }
  if (Object.keys(errors).length) return { errors, values, message: "Please correct the highlighted fields." };

  const [from] = await db.select().from(constituencies).where(eq(constituencies.id, v.constituencyId));
  await db.transaction(async (tx) => {
    await tx.insert(voterTransfers).values({
      voterId: id,
      fromConstituencyId: v.constituencyId,
      toConstituencyId: target.id,
      fromStationId: v.pollingStationId,
      toStationId: values.toStationId ? Number(values.toStationId) : null,
      reason: values.reason,
      remarks: values.remarks,
      effectiveDate: values.effectiveDate,
    });
    await tx
      .update(voters)
      .set({
        constituencyId: target.id,
        pollingStationId: values.toStationId ? Number(values.toStationId) : null,
        memberSince: values.effectiveDate,
        updatedAt: new Date(),
      })
      .where(eq(voters.id, id));
  });
  await log(
    "transfer",
    "voter",
    id,
    `Vote of ${v.firstName} ${v.lastName} (${v.voterNo}) transferred from ${from?.code} ${from?.name} to ${target.code} ${target.name} (${values.reason}).`,
  );
  refresh();
  redirect(`/voters/${id}?transferred=1`);
}

/* ---------------------------- NADRA / biometrics ---------------------------- */

export async function verifyNadra(id: number) {
  const [v] = await db.select().from(voters).where(eq(voters.id, id));
  if (!v) redirect("/voters");
  const r = await verifyCnicWithNadra({
    cnic: v.nationalId,
    fullName: `${v.firstName} ${v.lastName}`,
    dateOfBirth: v.dateOfBirth,
    issueDate: v.cnicIssueDate,
    expiryDate: v.cnicExpiryDate,
  });
  if (r.status === "error") {
    await log("verify", "voter", id, `NADRA verification of ${v.voterNo} could not be completed: ${r.message}`);
    redirect(`/voters/${id}?nadra=error&msg=${encodeURIComponent(r.message)}`);
  }
  await db
    .update(voters)
    .set({
      nadraStatus: r.status,
      nadraVerifiedAt: new Date(),
      nadraReference: r.reference,
      nadraMode: r.mode,
      updatedAt: new Date(),
    })
    .where(eq(voters.id, id));
  await log("verify", "voter", id, `CNIC of ${v.voterNo} ${r.status === "verified" ? "verified" : "failed verification"} (${r.mode}): ${r.message}`);
  refresh();
  redirect(`/voters/${id}?nadra=${r.status}&msg=${encodeURIComponent(r.message)}`);
}

export async function runBiometricMatch(id: number) {
  const [v] = await db.select().from(voters).where(eq(voters.id, id));
  if (!v) redirect("/voters");
  if (!biometricLive()) redirect(`/voters/${id}?bio=unavailable`);
  const media = await db.select().from(voterMedia).where(eq(voterMedia.voterId, id));
  const b64 = (k: string) => media.find((m) => m.kind === k)?.data.toString("base64") ?? null;
  const r = await matchBiometrics({ cnic: v.nationalId, faceBase64: b64("face"), thumbBase64: b64("thumb") });
  if (r.result === "error") redirect(`/voters/${id}?bio=error&msg=${encodeURIComponent(r.message)}`);
  await db
    .update(voters)
    .set({ biometricStatus: r.result, biometricCheckedAt: new Date(), biometricMethod: "engine", updatedAt: new Date() })
    .where(eq(voters.id, id));
  await log("verify", "voter", id, `Biometric match for ${v.voterNo}: ${r.message}`);
  refresh();
  redirect(`/voters/${id}?bio=${r.result}`);
}

export async function setBiometricResult(id: number, result: "verified" | "mismatch") {
  const [v] = await db.select().from(voters).where(eq(voters.id, id));
  if (!v || (!v.hasFacePhoto && !v.hasThumb)) return;
  await db
    .update(voters)
    .set({ biometricStatus: result, biometricCheckedAt: new Date(), biometricMethod: "manual", updatedAt: new Date() })
    .where(eq(voters.id, id));
  await log("verify", "voter", id, `Biometrics of ${v.voterNo} marked “${result}” after manual officer review.`);
  refresh();
}

/* ----------------------------- Family members ----------------------------- */

export async function addFamilyMember(_prev: FormState, fd: FormData): Promise<FormState> {
  const voterId = Number(str(fd, "voterId"));
  const values = { name: str(fd, "name"), relation: str(fd, "relation"), cnic: str(fd, "cnic"), dateOfBirth: str(fd, "dateOfBirth") };
  const errors: Record<string, string> = {};
  if (!values.name) errors.name = "Name is required";
  if (!(FAMILY_RELATIONS as readonly string[]).includes(values.relation)) errors.relation = "Select a relation";
  let cnic = "";
  if (values.cnic) {
    const n = normaliseCnic(values.cnic);
    if (!n) errors.cnic = "Enter a 13-digit CNIC (leave blank for children with B-Form)";
    else cnic = n;
  }
  if (values.dateOfBirth && !isDate(values.dateOfBirth)) errors.dateOfBirth = "Invalid date";
  if (Object.keys(errors).length) return { errors, values, message: "Please correct the highlighted fields." };

  const [me] = Number.isInteger(voterId) ? await db.select().from(voters).where(eq(voters.id, voterId)) : [];
  if (!me) return { message: "Voter not found.", values };
  if (cnic && cnic === me.nationalId) return { errors: { cnic: "This is the voter’s own CNIC" }, values, message: "Please correct the highlighted fields." };

  let linkedVoterId: number | null = null;
  if (cnic) {
    const [match] = await db.select({ id: voters.id }).from(voters).where(eq(voters.nationalId, cnic));
    linkedVoterId = match?.id ?? null;
  }
  await db.insert(familyMembers).values({
    voterId,
    name: values.name,
    relation: values.relation,
    cnic,
    dateOfBirth: values.dateOfBirth || null,
    linkedVoterId,
  });
  await log("update", "voter", voterId, `Added family member ${values.name} (${values.relation}) to ${me.voterNo}${linkedVoterId ? " — linked to a registered voter" : ""}.`);
  refresh();
  return { ok: true, message: linkedVoterId ? "Family member added and linked to their voter record." : "Family member added." };
}

export async function removeFamilyMember(voterId: number, memberId: number) {
  await db.delete(familyMembers).where(and(eq(familyMembers.id, memberId), eq(familyMembers.voterId, voterId)));
  await log("update", "voter", voterId, "Removed a family member entry.");
  refresh();
}

/* --------------------------- Constituencies --------------------------- */

export async function createConstituency(_prev: FormState, fd: FormData): Promise<FormState> {
  const values = {
    code: str(fd, "code").toUpperCase(),
    name: str(fd, "name"),
    region: str(fd, "region"),
    type: str(fd, "type") || "National",
    seats: str(fd, "seats") || "1",
  };
  const errors: Record<string, string> = {};
  if (!/^[A-Z0-9-]{2,16}$/.test(values.code)) errors.code = "Use 2–16 letters, digits or dashes (e.g. NA-100)";
  if (!values.name) errors.name = "Name is required";
  if (!values.region) errors.region = "Province / region is required";
  if (!(CONSTITUENCY_TYPES as readonly string[]).includes(values.type)) errors.type = "Select a type";
  const seats = Number(values.seats);
  if (!Number.isInteger(seats) || seats < 1 || seats > 50) errors.seats = "Seats must be between 1 and 50";
  if (!errors.code) {
    const [dup] = await db.select({ id: constituencies.id }).from(constituencies).where(eq(constituencies.code, values.code));
    if (dup) errors.code = "This code is already in use";
  }
  if (Object.keys(errors).length) return { errors, values, message: "Please correct the highlighted fields." };

  const [row] = await db
    .insert(constituencies)
    .values({ code: values.code, name: values.name, region: values.region, type: values.type, seats })
    .returning();
  await log("create", "constituency", row.id, `Created constituency ${row.code} – ${row.name}.`);
  refresh();
  redirect(`/constituencies/${row.id}`);
}

export async function deleteConstituency(id: number) {
  const [{ n }] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(voters)
    .where(eq(voters.constituencyId, id));
  const [{ t }] = await db
    .select({ t: sql<number>`count(*)::int` })
    .from(voterTransfers)
    .where(sql`${voterTransfers.fromConstituencyId} = ${id} or ${voterTransfers.toConstituencyId} = ${id}`);
  if (n > 0 || t > 0) redirect(`/constituencies/${id}?error=has-voters`);
  const [c] = await db.select().from(constituencies).where(eq(constituencies.id, id));
  if (!c) redirect("/constituencies");
  await db.delete(constituencies).where(eq(constituencies.id, id));
  await log("delete", "constituency", id, `Deleted constituency ${c.code} – ${c.name}.`);
  refresh();
  redirect("/constituencies");
}

/* --------------------------- Polling stations -------------------------- */

export async function createStation(_prev: FormState, fd: FormData): Promise<FormState> {
  const constituencyId = Number(str(fd, "constituencyId"));
  const values = {
    name: str(fd, "name"),
    address: str(fd, "address"),
    capacity: str(fd, "capacity") || "1000",
  };
  const errors: Record<string, string> = {};
  if (!values.name) errors.name = "Name is required";
  const capacity = Number(values.capacity);
  if (!Number.isInteger(capacity) || capacity < 50 || capacity > 100000) errors.capacity = "Capacity must be 50–100,000";
  if (Object.keys(errors).length) return { errors, values, message: "Please correct the highlighted fields." };

  const [c] = Number.isInteger(constituencyId) ? await db.select().from(constituencies).where(eq(constituencies.id, constituencyId)) : [];
  if (!c) return { message: "Constituency not found.", values };
  const [{ n }] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(pollingStations)
    .where(eq(pollingStations.constituencyId, constituencyId));
  let seq = n + 1;
  let code = `${c.code}-PS${String(seq).padStart(2, "0")}`;
  while ((await db.select({ id: pollingStations.id }).from(pollingStations).where(eq(pollingStations.code, code))).length) {
    seq++;
    code = `${c.code}-PS${String(seq).padStart(2, "0")}`;
  }
  const [row] = await db
    .insert(pollingStations)
    .values({ constituencyId, code, name: values.name, address: values.address, capacity })
    .returning();
  await log("create", "station", row.id, `Added polling station ${row.code} – ${row.name} to ${c.name}.`);
  refresh();
  return { ok: true, message: `Polling station ${row.code} added.` };
}

export async function deleteStation(constituencyId: number, id: number) {
  const [s] = await db.select().from(pollingStations).where(eq(pollingStations.id, id));
  if (!s) return;
  await db.delete(pollingStations).where(eq(pollingStations.id, id));
  await log("delete", "station", id, `Removed polling station ${s.code} – ${s.name}. Assigned voters were unassigned.`);
  revalidatePath(`/constituencies/${constituencyId}`);
  refresh();
}

/* ------------------------------- Turnout ------------------------------- */

export async function resetTurnout() {
  await db.update(voters).set({ hasVoted: false, votedAt: null }).where(eq(voters.hasVoted, true));
  await log("turnout", "system", null, "Turnout counters were reset for all constituencies.");
  refresh();
}
