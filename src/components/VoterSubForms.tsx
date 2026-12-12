"use client";

import Link from "next/link";
import { useActionState, useEffect, useRef, useState } from "react";
import { addFamilyMember, transferVoter, type FormState } from "@/lib/actions";
import { FAMILY_RELATIONS, TRANSFER_REASONS } from "@/lib/constants";
import { btnPrimary, btnSecondary, inputCls } from "@/components/ui";

const lbl = "mb-1 block text-sm font-medium text-slate-700";
const errCls = "mt-1 text-xs text-rose-600";

export function FamilyForm({ voterId }: { voterId: number }) {
  const [state, action, pending] = useActionState(addFamilyMember, {} as FormState);
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state.ok) ref.current?.reset();
  }, [state]);
  const e = (k: string) => state.errors?.[k];
  const keep = (k: string) => (state.ok ? "" : state.values?.[k] ?? "");
  return (
    <form ref={ref} action={action} noValidate className="grid grid-cols-1 gap-3 sm:grid-cols-6">
      <input type="hidden" name="voterId" value={voterId} />
      <div className="sm:col-span-2">
        <label className={lbl}>Full name</label>
        <input name="name" defaultValue={keep("name")} className={inputCls} />
        {e("name") && <p className={errCls}>{e("name")}</p>}
      </div>
      <div>
        <label className={lbl}>Relation</label>
        <select name="relation" defaultValue={keep("relation")} className={inputCls}>
          <option value="">Select…</option>
          {FAMILY_RELATIONS.map((r) => (
            <option key={r}>{r}</option>
          ))}
        </select>
        {e("relation") && <p className={errCls}>{e("relation")}</p>}
      </div>
      <div>
        <label className={lbl}>CNIC / B-Form</label>
        <input name="cnic" defaultValue={keep("cnic")} className={inputCls} placeholder="optional" />
        {e("cnic") && <p className={errCls}>{e("cnic")}</p>}
      </div>
      <div>
        <label className={lbl}>Date of birth</label>
        <input type="date" name="dateOfBirth" defaultValue={keep("dateOfBirth")} className={inputCls} />
        {e("dateOfBirth") && <p className={errCls}>{e("dateOfBirth")}</p>}
      </div>
      <div className="flex items-end">
        <button type="submit" disabled={pending} className={`${btnPrimary} w-full`}>
          {pending ? "Adding…" : "Add member"}
        </button>
      </div>
      {state.message && <p className={`text-sm sm:col-span-6 ${state.ok ? "text-emerald-700" : "text-rose-600"}`}>{state.message}</p>}
    </form>
  );
}

export function TransferForm({
  voterId,
  currentConstituencyId,
  constituencies,
  stations,
}: {
  voterId: number;
  currentConstituencyId: number;
  constituencies: { id: number; code: string; name: string }[];
  stations: { id: number; code: string; name: string; constituencyId: number }[];
}) {
  const [state, action, pending] = useActionState(transferVoter, {} as FormState);
  const [to, setTo] = useState(state.values?.toConstituencyId ?? "");
  const e = (k: string) => state.errors?.[k];
  const v = (k: string, d = "") => state.values?.[k] ?? d;
  const today = new Date().toISOString().slice(0, 10);
  return (
    <form action={action} noValidate className="space-y-5 rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
      <input type="hidden" name="voterId" value={voterId} />
      {state.message && <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">{state.message}</div>}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label className={lbl}>New constituency *</label>
          <select name="toConstituencyId" value={to} onChange={(ev) => setTo(ev.target.value)} className={inputCls}>
            <option value="">Select…</option>
            {constituencies
              .filter((c) => c.id !== currentConstituencyId)
              .map((c) => (
                <option key={c.id} value={c.id}>
                  {c.code} · {c.name}
                </option>
              ))}
          </select>
          {e("toConstituencyId") && <p className={errCls}>{e("toConstituencyId")}</p>}
        </div>
        <div>
          <label className={lbl}>Polling station in new constituency</label>
          <select name="toStationId" defaultValue={v("toStationId")} disabled={!to} className={inputCls}>
            <option value="">Assign later</option>
            {stations
              .filter((s) => String(s.constituencyId) === to)
              .map((s) => (
                <option key={s.id} value={s.id}>
                  {s.code} · {s.name}
                </option>
              ))}
          </select>
          {e("toStationId") && <p className={errCls}>{e("toStationId")}</p>}
        </div>
        <div>
          <label className={lbl}>Reason *</label>
          <select name="reason" defaultValue={v("reason")} className={inputCls}>
            <option value="">Select…</option>
            {TRANSFER_REASONS.map((r) => (
              <option key={r}>{r}</option>
            ))}
          </select>
          {e("reason") && <p className={errCls}>{e("reason")}</p>}
        </div>
        <div>
          <label className={lbl}>Effective date *</label>
          <input type="date" name="effectiveDate" max={today} defaultValue={v("effectiveDate", today)} className={inputCls} />
          {e("effectiveDate") && <p className={errCls}>{e("effectiveDate")}</p>}
        </div>
        <div className="sm:col-span-2">
          <label className={lbl}>Remarks</label>
          <textarea name="remarks" rows={3} defaultValue={v("remarks")} className={inputCls} placeholder="Supporting document reference, officer notes…" />
        </div>
      </div>
      <p className="rounded-lg bg-amber-50 px-4 py-3 text-xs text-amber-800">
        The voter’s vote moves to the new constituency from the effective date. “Member since” is reset, the voter number stays the same, and the transfer is recorded in the audit trail.
      </p>
      <div className="flex justify-end gap-3">
        <Link href={`/voters/${voterId}`} className={btnSecondary}>
          Cancel
        </Link>
        <button type="submit" disabled={pending} className={btnPrimary}>
          {pending ? "Transferring…" : "Transfer vote"}
        </button>
      </div>
    </form>
  );
}
