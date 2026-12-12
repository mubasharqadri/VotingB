"use client";

import Link from "next/link";
import { useActionState, useState, type ReactNode } from "react";
import type { FormState } from "@/lib/actions";
import { COUNTRIES, DISABILITY_TYPES, EDUCATION_LEVELS, GENDERS, STATUSES, STATUS_LABEL } from "@/lib/constants";
import { btnPrimary, btnSecondary, inputCls } from "@/components/ui";

type Initial = Partial<Record<string, string>>;

function Field({
  label,
  error,
  hint,
  children,
  required,
  className,
}: {
  label: ReactNode;
  error?: string;
  hint?: string;
  children: ReactNode;
  required?: boolean;
  className?: string;
}) {
  return (
    <div className={className}>
      <label className="mb-1 block text-sm font-medium text-slate-700">
        {label}
        {required && <span className="text-rose-500"> *</span>}
      </label>
      {children}
      {error ? <p className="mt-1 text-xs text-rose-600">{error}</p> : hint ? <p className="mt-1 text-xs text-slate-400">{hint}</p> : null}
    </div>
  );
}

function Section({ title, subtitle, children }: { title: string; subtitle?: string; children: ReactNode }) {
  return (
    <fieldset className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
      <legend className="-ml-1 px-1 text-sm font-semibold text-slate-900">{title}</legend>
      {subtitle && <p className="-mt-1 mb-3 text-xs text-slate-500">{subtitle}</p>}
      <div className="mt-2 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">{children}</div>
    </fieldset>
  );
}

export default function VoterForm({
  action,
  constituencies,
  stations,
  initial = {},
  submitLabel,
  cancelHref,
  lockConstituency,
  transferHref,
  voterId,
}: {
  action: (prev: FormState, fd: FormData) => Promise<FormState>;
  constituencies: { id: number; code: string; name: string }[];
  stations: { id: number; code: string; name: string; constituencyId: number }[];
  initial?: Initial;
  submitLabel: string;
  cancelHref: string;
  lockConstituency?: boolean;
  transferHref?: string;
  /** Present when editing an existing voter. */
  voterId?: number;
}) {
  const [state, formAction, pending] = useActionState(action, {} as FormState);
  const v = (k: string) => state.values?.[k] ?? initial[k] ?? "";
  const e = (k: string) => state.errors?.[k];
  const [cid, setCid] = useState(initial.constituencyId ?? "");
  const [sid, setSid] = useState(initial.pollingStationId ?? "");
  const [residence, setResidence] = useState(initial.residence || "pakistan");
  const [disabled, setDisabled] = useState(initial.isDisabled === "on");
  const [status, setStatus] = useState(initial.status || "pending");
  const [same, setSame] = useState(initial.sameAddress === "on");
  const available = stations.filter((s) => String(s.constituencyId) === cid);
  const err = (k: string) => (e(k) ? `${inputCls} border-rose-400 focus:border-rose-500 focus:ring-rose-500/20` : inputCls);
  const cons = constituencies.find((c) => String(c.id) === cid);

  return (
    <form action={formAction} className="space-y-6" noValidate encType="multipart/form-data">
      {voterId !== undefined && <input type="hidden" name="id" value={voterId} />}
      {state.message && !state.ok && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">{state.message}</div>
      )}

      <Section title="Identity & CNIC" subtitle="As printed on the Computerised National Identity Card.">
        <Field label="First name" required error={e("firstName")}>
          <input name="firstName" defaultValue={v("firstName")} className={err("firstName")} autoComplete="off" />
        </Field>
        <Field label="Last name / surname" required error={e("lastName")}>
          <input name="lastName" defaultValue={v("lastName")} className={err("lastName")} autoComplete="off" />
        </Field>
        <Field label="Father / husband name" error={e("fatherName")}>
          <input name="fatherName" defaultValue={v("fatherName")} className={err("fatherName")} autoComplete="off" />
        </Field>
        <Field label="CNIC number" required error={e("nationalId")} hint="13 digits: 12345-1234567-1">
          <input name="nationalId" defaultValue={v("nationalId")} className={err("nationalId")} placeholder="35202-1234567-1" inputMode="numeric" autoComplete="off" />
        </Field>
        <Field label="CNIC issue date" required error={e("cnicIssueDate")}>
          <input type="date" name="cnicIssueDate" defaultValue={v("cnicIssueDate")} className={err("cnicIssueDate")} />
        </Field>
        <Field label="CNIC expiry date" required error={e("cnicExpiryDate")}>
          <input type="date" name="cnicExpiryDate" defaultValue={v("cnicExpiryDate")} className={err("cnicExpiryDate")} />
        </Field>
        <Field label="Date of birth" required error={e("dateOfBirth")} hint="Age is calculated automatically. Minimum 18.">
          <input type="date" name="dateOfBirth" defaultValue={v("dateOfBirth")} className={err("dateOfBirth")} />
        </Field>
        <Field label="Gender" required error={e("gender")}>
          <select name="gender" defaultValue={v("gender")} className={err("gender")}>
            <option value="">Select…</option>
            {GENDERS.map((g) => (
              <option key={g} value={g}>
                {g[0].toUpperCase() + g.slice(1)}
              </option>
            ))}
          </select>
        </Field>
        <Field label="NTN" error={e("ntn")} hint="National Tax Number (optional)">
          <input name="ntn" defaultValue={v("ntn")} className={err("ntn")} placeholder="1234567-8" autoComplete="off" />
        </Field>
        <Field label="Family number" error={e("familyNo")} hint="NADRA family tree / household reference (optional)" className="sm:col-span-2 lg:col-span-1">
          <input name="familyNo" defaultValue={v("familyNo")} className={err("familyNo")} placeholder="FAM-000123" autoComplete="off" />
        </Field>
        <Field label="Photograph" error={e("photo")} hint="JPEG/PNG/WebP, max 2 MB. Capture with camera later from the profile." className="sm:col-span-2">
          <input type="file" name="photo" accept="image/jpeg,image/png,image/webp" className="block w-full text-sm text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-indigo-50 file:px-3 file:py-2 file:text-sm file:font-medium file:text-indigo-700 hover:file:bg-indigo-100" />
        </Field>
      </Section>

      <Section title="Contact & residence">
        <Field label="Mobile number" error={e("phone")} hint="0300-1234567 or international +9715…">
          <input name="phone" defaultValue={v("phone")} className={err("phone")} placeholder="0300-1234567" inputMode="tel" />
        </Field>
        <Field label="Email" error={e("email")}>
          <input type="email" name="email" defaultValue={v("email")} className={err("email")} />
        </Field>
        <Field label="Currently living" required error={e("residence")}>
          <select name="residence" value={residence} onChange={(ev) => setResidence(ev.target.value)} className={err("residence")}>
            <option value="pakistan">In Pakistan</option>
            <option value="abroad">Abroad (overseas)</option>
          </select>
        </Field>
        {residence === "abroad" && (
          <>
            <Field label="Country" required error={e("abroadCountry")}>
              <input name="abroadCountry" list="countries" defaultValue={v("abroadCountry")} className={err("abroadCountry")} autoComplete="off" />
              <datalist id="countries">
                {COUNTRIES.map((c) => (
                  <option key={c} value={c} />
                ))}
              </datalist>
            </Field>
            <Field label="City abroad" required error={e("abroadCity")}>
              <input name="abroadCity" defaultValue={v("abroadCity")} className={err("abroadCity")} autoComplete="off" />
            </Field>
          </>
        )}
      </Section>

      <Section title="Permanent address" subtitle="Address as per CNIC.">
        <Field label="Street #" required error={e("permanentStreet")}>
          <input name="permanentStreet" defaultValue={v("permanentStreet")} className={err("permanentStreet")} placeholder="Street 12" />
        </Field>
        <Field label="House #" required error={e("permanentHouse")}>
          <input name="permanentHouse" defaultValue={v("permanentHouse")} className={err("permanentHouse")} placeholder="45-B" />
        </Field>
        <Field label="Area / city / district" required error={e("permanentAddress")}>
          <input name="permanentAddress" defaultValue={v("permanentAddress")} className={err("permanentAddress")} placeholder="Model Town, Lahore" />
        </Field>
      </Section>

      <Section title="Current address">
        <div className="sm:col-span-2 lg:col-span-3">
          <label className="inline-flex items-center gap-2 text-sm text-slate-700">
            <input type="checkbox" name="sameAddress" checked={same} onChange={(ev) => setSame(ev.target.checked)} className="h-4 w-4 rounded border-slate-300 text-indigo-600" />
            Same as permanent address
          </label>
        </div>
        {!same && (
          <>
            <Field label="Street #" required error={e("currentStreet")}>
              <input name="currentStreet" defaultValue={v("currentStreet")} className={err("currentStreet")} />
            </Field>
            <Field label="House #" required error={e("currentHouse")}>
              <input name="currentHouse" defaultValue={v("currentHouse")} className={err("currentHouse")} />
            </Field>
            <Field label="Area / city / district" required error={e("currentAddress")}>
              <input name="currentAddress" defaultValue={v("currentAddress")} className={err("currentAddress")} />
            </Field>
          </>
        )}
      </Section>

      <Section title="Education & business">
        <Field label="Education" error={e("education")}>
          <select name="education" defaultValue={v("education")} className={err("education")}>
            <option value="">Not stated</option>
            {EDUCATION_LEVELS.map((l) => (
              <option key={l}>{l}</option>
            ))}
          </select>
        </Field>
        <Field label="Occupation">
          <input name="occupation" defaultValue={v("occupation")} className={inputCls} placeholder="e.g. Teacher, Shopkeeper" />
        </Field>
        <Field label="Business name">
          <input name="businessName" defaultValue={v("businessName")} className={inputCls} placeholder="If self-employed / business owner" />
        </Field>
      </Section>

      <Section title="معذوری — Disability / special assistance" subtitle="Used to plan accessible polling arrangements.">
        <div className="sm:col-span-2 lg:col-span-3">
          <label className="inline-flex items-center gap-2 text-sm text-slate-700">
            <input type="checkbox" name="isDisabled" checked={disabled} onChange={(ev) => setDisabled(ev.target.checked)} className="h-4 w-4 rounded border-slate-300 text-indigo-600" />
            Voter is <span className="font-medium">معذور</span> (has a disability)
          </label>
        </div>
        {disabled && (
          <>
            <Field label="Type of disability" required error={e("disabilityType")}>
              <select name="disabilityType" defaultValue={v("disabilityType")} className={err("disabilityType")}>
                <option value="">Select…</option>
                {DISABILITY_TYPES.map((t) => (
                  <option key={t}>{t}</option>
                ))}
              </select>
            </Field>
            <Field label="Assistance required" className="sm:col-span-2">
              <input name="disabilityNote" defaultValue={v("disabilityNote")} className={inputCls} placeholder="e.g. wheelchair access, escort, Braille ballot guide" />
            </Field>
          </>
        )}
      </Section>

      <Section title="Electoral assignment">
        <Field label="Constituency" required error={e("constituencyId")} hint={lockConstituency ? undefined : undefined}>
          {lockConstituency ? (
            <>
              <input type="hidden" name="constituencyId" value={cid} />
              <div className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-700">
                <span>{cons ? `${cons.code} · ${cons.name}` : "—"}</span>
                {transferHref && (
                  <Link href={transferHref} className="text-xs font-medium text-indigo-600 hover:text-indigo-800">
                    Transfer →
                  </Link>
                )}
              </div>
            </>
          ) : (
            <select
              name="constituencyId"
              value={cid}
              onChange={(ev) => {
                setCid(ev.target.value);
                setSid("");
              }}
              className={err("constituencyId")}
            >
              <option value="">Select…</option>
              {constituencies.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.code} · {c.name}
                </option>
              ))}
            </select>
          )}
        </Field>
        <Field label="Polling station" error={e("pollingStationId")} hint={cid ? undefined : "Choose a constituency first."}>
          <select name="pollingStationId" value={sid} onChange={(ev) => setSid(ev.target.value)} className={err("pollingStationId")} disabled={!cid}>
            <option value="">Unassigned</option>
            {available.map((s) => (
              <option key={s.id} value={s.id}>
                {s.code} · {s.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Registration status" required error={e("status")}>
          <select name="status" value={status} onChange={(ev) => setStatus(ev.target.value)} className={err("status")}>
            {STATUSES.map((s) => (
              <option key={s} value={s}>
                {STATUS_LABEL[s]}
              </option>
            ))}
          </select>
        </Field>
        {status === "deceased" && (
          <Field label="Date of death" required error={e("dateOfDeath")}>
            <input type="date" name="dateOfDeath" defaultValue={v("dateOfDeath")} className={err("dateOfDeath")} />
          </Field>
        )}
      </Section>

      <div className="flex items-center justify-end gap-3">
        <Link href={cancelHref} className={btnSecondary}>
          Cancel
        </Link>
        <button type="submit" disabled={pending} className={btnPrimary}>
          {pending ? "Saving…" : submitLabel}
        </button>
      </div>
    </form>
  );
}
