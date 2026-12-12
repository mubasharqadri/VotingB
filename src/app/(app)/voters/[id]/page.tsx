import Link from "next/link";
import { notFound } from "next/navigation";
import { and, desc, eq } from "drizzle-orm";
import type { ReactNode } from "react";
import ConfirmForm from "@/components/ConfirmForm";
import MediaCapture from "@/components/MediaCapture";
import { FamilyForm } from "@/components/VoterSubForms";
import { Alert, Avatar, BioBadge, Card, CnicBadge, NadraBadge, PageHeader, StatusBadge, VotedBadge, btnDanger, btnPrimary, btnSecondary, photoUrl } from "@/components/ui";
import { db } from "@/db";
import { auditLogs } from "@/db/schema";
import { deleteVoter, markDeceased, removeFamilyMember, runBiometricMatch, setBiometricResult, setVoterStatus, toggleVoted, verifyNadra } from "@/lib/actions";
import { STATUSES, STATUS_LABEL } from "@/lib/constants";
import { ageFromDob, fmtDate, fmtDateTime, initials } from "@/lib/format";
import { biometricLive, nadraLive } from "@/lib/nadra";
import { getVoter, getVoterFamily, getVoterTransfers } from "@/lib/queries";

export const metadata = { title: "Voter profile" };

function Row({ label, children }: { label: string; children?: ReactNode }) {
  return (
    <div className="grid grid-cols-5 gap-4 py-2.5">
      <dt className="col-span-2 text-sm text-slate-500">{label}</dt>
      <dd className="col-span-3 text-sm text-slate-900">{children || <span className="text-slate-400">—</span>}</dd>
    </div>
  );
}

export default async function VoterPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const id = Number((await params).id);
  const sp = await searchParams;
  if (!Number.isInteger(id)) notFound();
  const v = await getVoter(id);
  if (!v) notFound();
  const [history, family, transfers] = await Promise.all([
    db
      .select()
      .from(auditLogs)
      .where(and(eq(auditLogs.entity, "voter"), eq(auditLogs.entityId, id)))
      .orderBy(desc(auditLogs.createdAt), desc(auditLogs.id))
      .limit(8),
    getVoterFamily(id, v.familyNo),
    getVoterTransfers(id),
  ]);
  const age = ageFromDob(v.dateOfBirth);
  const face = photoUrl(v);
  const thumb = v.hasThumb ? `/api/voters/${v.id}/media/thumb?v=${v.updatedAt.getTime()}` : null;
  const canTransfer = !["removed", "deceased"].includes(v.status) && !v.hasVoted;
  const today = new Date().toISOString().slice(0, 10);

  return (
    <>
      <PageHeader
        title={`${v.firstName} ${v.lastName}`}
        subtitle={`Voter no. ${v.voterNo}`}
        breadcrumbs={[{ label: "Voter Registry", href: "/voters" }, { label: v.voterNo }]}
        actions={
          <>
            <Link href={`/voters/${v.id}/edit`} className={btnPrimary}>
              Edit record
            </Link>
            <a href={`/api/reports/voter-profile?id=${v.id}&format=pdf&orientation=portrait`} target="_blank" rel="noopener noreferrer" className={btnSecondary}>
              Profile PDF
            </a>
            <a href={`/api/reports/voter-profile?id=${v.id}&format=xlsx&orientation=portrait`} className={btnSecondary}>
              Profile Excel
            </a>
            {canTransfer && (
              <Link href={`/voters/${v.id}/transfer`} className={btnSecondary}>
                Transfer constituency
              </Link>
            )}
            <ConfirmForm action={deleteVoter.bind(null, v.id)} message={`Permanently delete ${v.firstName} ${v.lastName} from the registry? This cannot be undone.`}>
              <button type="submit" className={btnDanger}>
                Delete
              </button>
            </ConfirmForm>
          </>
        }
      />
      {sp.created && <Alert tone="success">Voter registered successfully. Capture the thumb impression and run NADRA verification below.</Alert>}
      {sp.updated && <Alert tone="success">Voter record updated.</Alert>}
      {sp.transferred && <Alert tone="success">Vote transferred to the new constituency.</Alert>}
      {sp.deceased && <Alert tone="info">Voter recorded as deceased and removed from the eligible roll.</Alert>}
      {sp.error === "death-date" && <Alert tone="error">Enter a valid date of death (after the date of birth and not in the future).</Alert>}
      {sp.nadra === "verified" && <Alert tone="success">{sp.msg ?? "CNIC verified."}</Alert>}
      {sp.nadra === "failed" && <Alert tone="error">{sp.msg ?? "CNIC verification failed."}</Alert>}
      {sp.nadra === "error" && <Alert tone="error">{sp.msg ?? "Verification could not be completed."}</Alert>}
      {sp.bio === "unavailable" && <Alert tone="info">No biometric matching engine is configured. Use manual officer review below, or set BIOMETRIC_API_URL / BIOMETRIC_API_KEY.</Alert>}
      {(sp.bio === "verified" || sp.bio === "mismatch") && <Alert tone={sp.bio === "verified" ? "success" : "error"}>Biometric engine result: {sp.bio}.</Alert>}
      {sp.bio === "error" && <Alert tone="error">{sp.msg ?? "Biometric engine error."}</Alert>}

      {/* Hero */}
      <Card className="mb-6">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
          <Avatar size="xl" src={face} text={initials(v.firstName, v.lastName)} />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-xl font-semibold text-slate-900">
                {v.firstName} {v.lastName}
              </h2>
              <StatusBadge status={v.status} />
              <NadraBadge status={v.nadraStatus} />
              <CnicBadge expiry={v.cnicExpiryDate} />
              {v.isDisabled && <span className="rounded-full bg-violet-50 px-2 py-0.5 text-xs font-medium text-violet-700 ring-1 ring-inset ring-violet-600/20">معذور · {v.disabilityType}</span>}
              {v.residence === "abroad" && <span className="rounded-full bg-sky-50 px-2 py-0.5 text-xs font-medium text-sky-700 ring-1 ring-inset ring-sky-600/20">Overseas · {v.abroadCity}, {v.abroadCountry}</span>}
            </div>
            {v.fatherName && <p className="mt-1 text-sm text-slate-500">S/D/W of {v.fatherName}</p>}
            <dl className="mt-4 grid grid-cols-2 gap-x-6 gap-y-3 text-sm sm:grid-cols-4">
              <div>
                <dt className="text-xs uppercase tracking-wide text-slate-500">CNIC</dt>
                <dd className="mt-0.5 font-mono text-slate-900">{v.nationalId}</dd>
              </div>
              <div>
                <dt className="text-xs uppercase tracking-wide text-slate-500">Age</dt>
                <dd className="mt-0.5 text-slate-900">{age} years</dd>
              </div>
              <div>
                <dt className="text-xs uppercase tracking-wide text-slate-500">Mobile</dt>
                <dd className="mt-0.5 text-slate-900">{v.phone || "—"}</dd>
              </div>
              <div>
                <dt className="text-xs uppercase tracking-wide text-slate-500">Member since</dt>
                <dd className="mt-0.5 text-slate-900">{fmtDate(v.memberSince)}</dd>
              </div>
            </dl>
          </div>
        </div>
      </Card>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
            <Card title="Identity & CNIC">
              <dl className="-my-2.5 divide-y divide-slate-100">
                <Row label="CNIC number"><span className="font-mono text-xs">{v.nationalId}</span></Row>
                <Row label="CNIC issued">{fmtDate(v.cnicIssueDate)}</Row>
                <Row label="CNIC expires">
                  {fmtDate(v.cnicExpiryDate)} <CnicBadge expiry={v.cnicExpiryDate} />
                </Row>
                <Row label="NTN">{v.ntn}</Row>
                <Row label="Date of birth">{fmtDate(v.dateOfBirth)}</Row>
                <Row label="Age">{age} years</Row>
                <Row label="Gender"><span className="capitalize">{v.gender}</span></Row>
                <Row label="Father / husband">{v.fatherName}</Row>
                <Row label="Email">{v.email}</Row>
                <Row label="Mobile">{v.phone}</Row>
              </dl>
            </Card>

            <Card title="Addresses & residence">
              <dl className="-my-2.5 divide-y divide-slate-100">
                <Row label="Permanent">
                  <span className="block">Street {v.permanentStreet.replace(/^Street\s*/i, "") || "—"}, House {v.permanentHouse || "—"}</span>
                  <span className="text-slate-500">{v.permanentAddress}</span>
                </Row>
                <Row label="Current">
                  <span className="block">Street {v.currentStreet.replace(/^Street\s*/i, "") || "—"}, House {v.currentHouse || "—"}</span>
                  <span className="text-slate-500">{v.currentAddress}</span>
                </Row>
                <Row label="Living in">{v.residence === "abroad" ? "Abroad (overseas)" : "Pakistan"}</Row>
                {v.residence === "abroad" && (
                  <>
                    <Row label="Country">{v.abroadCountry}</Row>
                    <Row label="City">{v.abroadCity}</Row>
                  </>
                )}
                <Row label="Education">{v.education}</Row>
                <Row label="Occupation">{v.occupation}</Row>
                <Row label="Business name">{v.businessName}</Row>
                <Row label="معذوری (Disability)">
                  {v.isDisabled ? (
                    <>
                      <span className="block">{v.disabilityType}</span>
                      <span className="text-slate-500">{v.disabilityNote}</span>
                    </>
                  ) : (
                    "No"
                  )}
                </Row>
              </dl>
            </Card>
          </div>

          <Card title="Family (CNIC family tree)" description={v.familyNo ? `Family no. ${v.familyNo}` : "No family number recorded"} flush>
            {family.members.length === 0 ? (
              <p className="px-5 py-6 text-sm text-slate-500">No family members recorded yet.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-slate-100">
                  <thead className="bg-slate-50/60">
                    <tr>
                      {["Name", "Relation", "CNIC", "Age", "Registry", ""].map((h) => (
                        <th key={h} className="px-5 py-2.5 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {family.members.map((m) => (
                      <tr key={m.id}>
                        <td className="px-5 py-2.5 text-sm font-medium text-slate-900">{m.name}</td>
                        <td className="px-5 py-2.5 text-sm text-slate-600">{m.relation}</td>
                        <td className="px-5 py-2.5 font-mono text-xs text-slate-600">{m.cnic || <span className="text-slate-400">B-Form / none</span>}</td>
                        <td className="px-5 py-2.5 text-sm text-slate-600">{m.dateOfBirth ? ageFromDob(m.dateOfBirth) : "—"}</td>
                        <td className="px-5 py-2.5 text-sm">
                          {m.linkedVoterId ? (
                            <Link href={`/voters/${m.linkedVoterId}`} className="text-indigo-700 hover:underline">
                              Voter {m.linkedVoterNo}
                            </Link>
                          ) : m.dateOfBirth && ageFromDob(m.dateOfBirth) < 18 ? (
                            <span className="text-xs text-slate-400">Under 18</span>
                          ) : (
                            <span className="text-xs text-amber-600">Not registered</span>
                          )}
                        </td>
                        <td className="px-5 py-2.5 text-right">
                          <ConfirmForm action={removeFamilyMember.bind(null, v.id, m.id)} message={`Remove ${m.name} from the family list?`}>
                            <button type="submit" className="text-xs font-medium text-rose-600 hover:text-rose-800">
                              Remove
                            </button>
                          </ConfirmForm>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            {family.voterMembers.length > 0 && (
              <div className="border-t border-slate-100 px-5 py-4">
                <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">Voter members in this household ({family.voterMembers.length})</p>
                <ul className="flex flex-wrap gap-2">
                  {family.voterMembers.map((m) => (
                    <li key={m.id}>
                      <Link href={`/voters/${m.id}`} className="flex items-center gap-2 rounded-full border border-slate-200 bg-white py-1 pl-1 pr-3 text-sm hover:border-indigo-300">
                        <Avatar size="sm" src={photoUrl(m)} text={initials(m.firstName, m.lastName)} />
                        <span className="text-slate-800">
                          {m.firstName} {m.lastName}
                        </span>
                        <span className="text-xs text-slate-400">{m.constituencyCode}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            <div className="border-t border-slate-100 bg-slate-50/50 p-5">
              <p className="mb-3 text-sm font-semibold text-slate-900">Add family member</p>
              <FamilyForm voterId={v.id} />
              <p className="mt-2 text-xs text-slate-500">If the CNIC matches a registered voter, the member is linked to that voter record automatically.</p>
            </div>
          </Card>

          <Card title="Constituency transfer history" description="Where this voter’s vote has been registered" flush>
            {transfers.length === 0 ? (
              <p className="px-5 py-6 text-sm text-slate-500">Never transferred. Voter has remained in {v.constituencyName} since registration.</p>
            ) : (
              <ul className="divide-y divide-slate-100">
                {transfers.map((t) => (
                  <li key={t.id} className="px-5 py-3">
                    <p className="text-sm text-slate-800">
                      <span className="font-medium">{t.fromCode}</span> {t.fromName} <span className="mx-1 text-slate-400">→</span>
                      <span className="font-medium">{t.toCode}</span> {t.toName}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-500">
                      {fmtDate(t.effectiveDate)} · {t.reason}
                      {t.remarks ? ` · ${t.remarks}` : ""}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card title="Record history" description="Most recent changes to this voter" flush>
            {history.length === 0 ? (
              <p className="px-5 py-6 text-sm text-slate-500">No recorded changes yet.</p>
            ) : (
              <ul className="divide-y divide-slate-100">
                {history.map((h) => (
                  <li key={h.id} className="px-5 py-3">
                    <p className="text-sm text-slate-700">{h.description}</p>
                    <p className="mt-0.5 text-xs text-slate-400">{fmtDateTime(h.createdAt)}</p>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>

        <div className="space-y-6">
          <Card title="Electoral assignment">
            <dl className="space-y-4 text-sm">
              <div>
                <dt className="text-xs uppercase tracking-wide text-slate-500">Constituency</dt>
                <dd className="mt-0.5">
                  <Link href={`/constituencies/${v.constituencyId}`} className="font-medium text-slate-900 hover:text-indigo-700">
                    {v.constituencyName}
                  </Link>
                  <span className="ml-2 text-xs text-slate-500">{v.constituencyCode}</span>
                </dd>
              </div>
              <div>
                <dt className="text-xs uppercase tracking-wide text-slate-500">Member of constituency since</dt>
                <dd className="mt-0.5 text-slate-900">{fmtDate(v.memberSince)}</dd>
              </div>
              <div>
                <dt className="text-xs uppercase tracking-wide text-slate-500">Polling station</dt>
                <dd className="mt-0.5">
                  {v.stationName ? (
                    <>
                      <p className="font-medium text-slate-900">{v.stationName}</p>
                      <p className="text-xs text-slate-500">
                        {v.stationCode} · {v.stationAddress}
                      </p>
                    </>
                  ) : (
                    <span className="text-amber-600">Unassigned</span>
                  )}
                </dd>
              </div>
              <div>
                <dt className="text-xs uppercase tracking-wide text-slate-500">Ballot</dt>
                <dd className="mt-0.5">
                  <VotedBadge voted={v.hasVoted} status={v.status} />
                  {v.hasVoted && <span className="ml-2 text-xs text-slate-500">{fmtDateTime(v.votedAt)}</span>}
                </dd>
              </div>
              {v.status === "deceased" && (
                <div>
                  <dt className="text-xs uppercase tracking-wide text-slate-500">Date of death</dt>
                  <dd className="mt-0.5 text-slate-900">{fmtDate(v.dateOfDeath)}</dd>
                </div>
              )}
            </dl>
          </Card>

          <Card title="NADRA CNIC verification">
            <div className="space-y-3 text-sm">
              <div className="flex items-center justify-between">
                <NadraBadge status={v.nadraStatus} />
                {v.nadraMode && (
                  <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-slate-500">{v.nadraMode}</span>
                )}
              </div>
              {v.nadraStatus !== "unverified" ? (
                <p className="text-xs text-slate-500">
                  Checked {fmtDateTime(v.nadraVerifiedAt)}
                  {v.nadraReference && (
                    <>
                      {" "}· Ref <span className="font-mono">{v.nadraReference}</span>
                    </>
                  )}
                </p>
              ) : (
                <p className="text-xs text-slate-500">This CNIC has not been verified yet.</p>
              )}
              <form action={verifyNadra.bind(null, v.id)}>
                <button type="submit" className={`${btnSecondary} w-full`}>
                  {v.nadraStatus === "unverified" ? "Verify with NADRA" : "Re-verify with NADRA"}
                </button>
              </form>
              {!nadraLive() && (
                <p className="text-[11px] leading-relaxed text-slate-400">Sandbox mode: checks CNIC format, expiry and age rules locally. Configure NADRA_API_URL and NADRA_API_KEY for live NADRA verification.</p>
              )}
            </div>
          </Card>

          <Card title="Biometrics" description="Face & thumb recognition">
            <div className="space-y-5">
              <div className="flex items-center justify-between">
                <BioBadge status={v.biometricStatus} />
                {v.biometricCheckedAt && (
                  <span className="text-xs text-slate-500">
                    {fmtDateTime(v.biometricCheckedAt)} · {v.biometricMethod === "manual" ? "officer review" : "engine"}
                  </span>
                )}
              </div>
              <MediaCapture voterId={v.id} kind="face" title="Face photograph" hint="Frontal, plain background, no headwear covering the face." src={face} />
              <MediaCapture voterId={v.id} kind="thumb" title="Thumb impression" hint="Scanner image or clear photo of the inked/optical thumb print." src={thumb} />
              {(v.hasFacePhoto || v.hasThumb) && (
                <div className="space-y-2 border-t border-slate-100 pt-4">
                  <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Match against NADRA record</p>
                  {biometricLive() && (
                    <form action={runBiometricMatch.bind(null, v.id)}>
                      <button type="submit" className={`${btnPrimary} w-full`}>
                        Run recognition engine
                      </button>
                    </form>
                  )}
                  <div className="flex gap-2">
                    <form action={setBiometricResult.bind(null, v.id, "verified")} className="flex-1">
                      <button type="submit" className="w-full rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-medium text-emerald-700 hover:bg-emerald-100">
                        Mark verified
                      </button>
                    </form>
                    <form action={setBiometricResult.bind(null, v.id, "mismatch")} className="flex-1">
                      <button type="submit" className="w-full rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-medium text-rose-700 hover:bg-rose-100">
                        Mark mismatch
                      </button>
                    </form>
                  </div>
                  {!biometricLive() && (
                    <p className="text-[11px] leading-relaxed text-slate-400">No recognition engine connected: an officer compares the captured images with the NADRA record and records the result manually. Set BIOMETRIC_API_URL / BIOMETRIC_API_KEY to enable automated matching.</p>
                  )}
                </div>
              )}
            </div>
          </Card>

          <Card title="Ballot & status actions">
            <div className="space-y-3">
              <form action={toggleVoted.bind(null, v.id)}>
                <button type="submit" disabled={v.status !== "active"} className={`${btnSecondary} w-full`}>
                  {v.hasVoted ? "Undo: mark as not voted" : "Mark as voted"}
                </button>
              </form>
              {v.status !== "active" && <p className="text-xs text-slate-500">Only active voters can be marked as voted.</p>}
              <div className="border-t border-slate-100 pt-3">
                <p className="mb-2 text-xs font-medium uppercase tracking-wide text-slate-500">Change status</p>
                <div className="flex flex-wrap gap-2">
                  {STATUSES.filter((s) => s !== v.status && s !== "deceased").map((s) => (
                    <form key={s} action={setVoterStatus.bind(null, v.id, s)}>
                      <button type="submit" className="rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50">
                        {STATUS_LABEL[s]}
                      </button>
                    </form>
                  ))}
                </div>
              </div>
              {v.status !== "deceased" && (
                <form action={markDeceased.bind(null, v.id)} className="border-t border-slate-100 pt-3">
                  <p className="mb-2 text-xs font-medium uppercase tracking-wide text-slate-500">Record death</p>
                  <div className="flex gap-2">
                    <input type="date" name="dateOfDeath" required min={v.dateOfBirth} max={today} className="block w-full rounded-lg border border-slate-300 px-2 py-1.5 text-sm" />
                    <button type="submit" className="shrink-0 rounded-lg border border-slate-300 bg-slate-800 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-900">
                      Mark deceased
                    </button>
                  </div>
                </form>
              )}
            </div>
          </Card>
        </div>
      </div>
    </>
  );
}
