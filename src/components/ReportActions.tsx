"use client";

import Link from "next/link";
import { useState } from "react";
import type { Orientation } from "@/lib/report-format";
import { cx } from "@/lib/format";

const btn =
  "inline-flex items-center justify-center gap-1.5 rounded-lg border px-3 py-1.5 text-sm font-medium shadow-sm transition focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500";

/** Screen view / Excel / PDF actions with an A4 portrait–landscape switch. */
export default function ReportActions({
  id,
  query = "",
  defaultOrientation,
  showView,
}: {
  id: string;
  query?: string;
  defaultOrientation: Orientation;
  showView?: boolean;
}) {
  const [o, setO] = useState<Orientation>(defaultOrientation);
  const href = (extra: Record<string, string>) => {
    const p = new URLSearchParams(query);
    for (const [k, v] of Object.entries(extra)) p.set(k, v);
    return `/api/reports/${id}?${p.toString()}`;
  };

  return (
    <div className="flex flex-wrap items-center gap-2">
      <div role="group" aria-label="A4 page orientation" className="inline-flex overflow-hidden rounded-lg border border-slate-300 bg-white text-sm shadow-sm">
        {(["portrait", "landscape"] as const).map((v) => (
          <button
            key={v}
            type="button"
            aria-pressed={o === v}
            onClick={() => setO(v)}
            className={cx("px-3 py-1.5 font-medium capitalize", o === v ? "bg-indigo-600 text-white" : "text-slate-600 hover:bg-slate-50")}
          >
            {v === "portrait" ? "▯ Portrait" : "▭ Landscape"}
          </button>
        ))}
      </div>
      {showView && (
        <Link href={`/reports/${id}${query ? `?${query}` : ""}`} className={cx(btn, "border-slate-300 bg-white text-slate-700 hover:bg-slate-50")}>
          Screen view
        </Link>
      )}
      <a href={href({ format: "xlsx", orientation: o })} className={cx(btn, "border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100")}>
        Excel
      </a>
      <a href={href({ format: "pdf", orientation: o })} target="_blank" rel="noopener noreferrer" className={cx(btn, "border-rose-300 bg-rose-50 text-rose-800 hover:bg-rose-100")}>
        PDF
      </a>
    </div>
  );
}
