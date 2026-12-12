"use client";

import { useActionState, useRef } from "react";
import { importList, type ImportResult } from "@/lib/import-actions";
import { btnPrimary, inputCls } from "@/components/ui";

export default function ImportForm({ listId, title }: { listId: string; title: string }) {
  const [state, action, pending] = useActionState(importList, {} as ImportResult);
  const fileRef = useRef<HTMLInputElement>(null);
  const hasResult = state.message !== undefined;

  return (
    <div>
      <form action={action} className="grid grid-cols-1 gap-3 sm:grid-cols-6">
        <input type="hidden" name="listId" value={listId} />
        <div className="sm:col-span-3">
          <label className="mb-1 block text-sm font-medium text-slate-700" htmlFor={`file-${listId}`}>
            Excel file (.xlsx)
          </label>
          <input
            ref={fileRef}
            id={`file-${listId}`}
            type="file"
            name="file"
            accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
            className="block w-full text-sm text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-indigo-50 file:px-3 file:py-2 file:text-sm file:font-medium file:text-indigo-700 hover:file:bg-indigo-100"
          />
        </div>
        <div className="sm:col-span-2">
          <label className="mb-1 block text-sm font-medium text-slate-700" htmlFor={`mode-${listId}`}>
            If the record already exists
          </label>
          <select id={`mode-${listId}`} name="mode" defaultValue="create" className={inputCls}>
            <option value="create">Reject the row (add new only)</option>
            <option value="upsert">Update it (add new and update)</option>
          </select>
        </div>
        <div className="flex items-end">
          <button type="submit" disabled={pending} className={`${btnPrimary} w-full`}>
            {pending ? "Uploading…" : "Upload"}
          </button>
        </div>
      </form>

      {hasResult && (
        <div className={`mt-4 rounded-lg border px-4 py-3 text-sm ${state.failed ? "border-amber-200 bg-amber-50 text-amber-900" : state.ok ? "border-emerald-200 bg-emerald-50 text-emerald-900" : "border-rose-200 bg-rose-50 text-rose-800"}`} role="status">
          <p className="font-medium">
            {title}: {state.message}
          </p>
          {state.errors && state.errors.length > 0 && (
            <div className="mt-3 max-h-64 overflow-auto rounded border border-amber-200 bg-white">
              <table className="min-w-full text-xs text-slate-700">
                <thead className="sticky top-0 bg-amber-100 text-left">
                  <tr>
                    <th className="px-3 py-1.5 font-semibold">Excel row</th>
                    <th className="px-3 py-1.5 font-semibold">Problem (row was not imported)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-amber-100">
                  {state.errors.map((e) => (
                    <tr key={e.row}>
                      <td className="px-3 py-1.5 tabular-nums">{e.row}</td>
                      <td className="px-3 py-1.5">{e.message}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {(state.failed ?? 0) > (state.errors?.length ?? 0) && <p className="mt-2 text-xs">Showing the first {state.errors?.length} problems.</p>}
        </div>
      )}
    </div>
  );
}
