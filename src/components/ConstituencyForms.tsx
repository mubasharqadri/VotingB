"use client";

import Link from "next/link";
import { useActionState, useEffect, useRef } from "react";
import { createConstituency, createStation, type FormState } from "@/lib/actions";
import { CONSTITUENCY_TYPES } from "@/lib/constants";
import { btnPrimary, btnSecondary, inputCls } from "@/components/ui";

const lbl = "mb-1 block text-sm font-medium text-slate-700";
const errCls = "mt-1 text-xs text-rose-600";

export function ConstituencyForm() {
  const [state, action, pending] = useActionState(createConstituency, {} as FormState);
  const v = (k: string, d = "") => state.values?.[k] ?? d;
  const e = (k: string) => state.errors?.[k];
  return (
    <form action={action} noValidate className="space-y-6 rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
      {state.message && <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">{state.message}</div>}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label className={lbl}>Constituency code *</label>
          <input name="code" defaultValue={v("code")} placeholder="NA-06" className={inputCls} />
          {e("code") && <p className={errCls}>{e("code")}</p>}
        </div>
        <div>
          <label className={lbl}>Name *</label>
          <input name="name" defaultValue={v("name")} className={inputCls} />
          {e("name") && <p className={errCls}>{e("name")}</p>}
        </div>
        <div>
          <label className={lbl}>Region / Province *</label>
          <input name="region" defaultValue={v("region")} className={inputCls} />
          {e("region") && <p className={errCls}>{e("region")}</p>}
        </div>
        <div>
          <label className={lbl}>Type *</label>
          <select name="type" defaultValue={v("type", "National")} className={inputCls}>
            {CONSTITUENCY_TYPES.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
        </div>
        <div>
          <label className={lbl}>Seats</label>
          <input type="number" name="seats" min={1} defaultValue={v("seats", "1")} className={inputCls} />
          {e("seats") && <p className={errCls}>{e("seats")}</p>}
        </div>
      </div>
      <div className="flex justify-end gap-3">
        <Link href="/constituencies" className={btnSecondary}>
          Cancel
        </Link>
        <button type="submit" disabled={pending} className={btnPrimary}>
          {pending ? "Creating…" : "Create constituency"}
        </button>
      </div>
    </form>
  );
}

export function StationForm({ constituencyId }: { constituencyId: number }) {
  const [state, action, pending] = useActionState(createStation, {} as FormState);
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state.ok) ref.current?.reset();
  }, [state]);
  const e = (k: string) => state.errors?.[k];
  return (
    <form ref={ref} action={action} noValidate className="grid grid-cols-1 gap-3 sm:grid-cols-6">
      <input type="hidden" name="constituencyId" value={constituencyId} />
      <div className="sm:col-span-2">
        <label className={lbl}>Station name</label>
        <input name="name" defaultValue={state.ok ? "" : state.values?.name} className={inputCls} placeholder="e.g. Central Library" />
        {e("name") && <p className={errCls}>{e("name")}</p>}
      </div>
      <div className="sm:col-span-2">
        <label className={lbl}>Address</label>
        <input name="address" defaultValue={state.ok ? "" : state.values?.address} className={inputCls} />
      </div>
      <div>
        <label className={lbl}>Capacity</label>
        <input type="number" name="capacity" defaultValue={state.ok ? "1000" : (state.values?.capacity ?? "1000")} className={inputCls} />
        {e("capacity") && <p className={errCls}>{e("capacity")}</p>}
      </div>
      <div className="flex items-end">
        <button type="submit" disabled={pending} className={`${btnPrimary} w-full`}>
          {pending ? "Adding…" : "Add station"}
        </button>
      </div>
      {state.ok && state.message && <p className="text-sm text-emerald-700 sm:col-span-6">{state.message}</p>}
    </form>
  );
}
