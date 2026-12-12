import Link from "next/link";
import type { ReactNode } from "react";
import { BIO_LABEL, BIO_STYLE, NADRA_LABEL, NADRA_STYLE, STATUS_LABEL, STATUS_STYLE } from "@/lib/constants";
import { cx, fmtNumber, pctNum } from "@/lib/format";

export function PageHeader({
  title,
  subtitle,
  actions,
  breadcrumbs,
}: {
  title: string;
  subtitle?: string;
  actions?: ReactNode;
  breadcrumbs?: { label: string; href?: string }[];
}) {
  return (
    <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div>
        {breadcrumbs && (
          <nav className="mb-1.5 flex items-center gap-1.5 text-xs text-slate-500">
            {breadcrumbs.map((b, i) => (
              <span key={i} className="flex items-center gap-1.5">
                {b.href ? (
                  <Link href={b.href} className="hover:text-indigo-700">
                    {b.label}
                  </Link>
                ) : (
                  <span className="text-slate-700">{b.label}</span>
                )}
                {i < breadcrumbs.length - 1 && <span>/</span>}
              </span>
            ))}
          </nav>
        )}
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-slate-500">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function Card({
  title,
  description,
  action,
  children,
  className,
  flush,
}: {
  title?: string;
  description?: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
  flush?: boolean;
}) {
  return (
    <section className={cx("rounded-xl border border-slate-200 bg-white shadow-sm", className)}>
      {(title || action) && (
        <header className="flex items-start justify-between gap-3 border-b border-slate-100 px-5 py-4">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">{title}</h2>
            {description && <p className="mt-0.5 text-xs text-slate-500">{description}</p>}
          </div>
          {action}
        </header>
      )}
      <div className={flush ? "" : "p-5"}>{children}</div>
    </section>
  );
}

export function StatCard({
  label,
  value,
  hint,
  tone = "indigo",
  icon,
}: {
  label: string;
  value: string | number;
  hint?: string;
  tone?: "indigo" | "emerald" | "amber" | "sky" | "rose";
  icon?: ReactNode;
}) {
  const tones = {
    indigo: "bg-indigo-50 text-indigo-600",
    emerald: "bg-emerald-50 text-emerald-600",
    amber: "bg-amber-50 text-amber-600",
    sky: "bg-sky-50 text-sky-600",
    rose: "bg-rose-50 text-rose-600",
  };
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex items-start justify-between">
        <p className="text-xs font-medium uppercase tracking-wide text-slate-500">{label}</p>
        {icon && <span className={cx("grid h-9 w-9 place-items-center rounded-lg", tones[tone])}>{icon}</span>}
      </div>
      <p className="mt-2 text-3xl font-semibold tabular-nums tracking-tight text-slate-900">
        {typeof value === "number" ? fmtNumber(value) : value}
      </p>
      {hint && <p className="mt-1 text-xs text-slate-500">{hint}</p>}
    </div>
  );
}

export function StatusBadge({ status }: { status: string }) {
  return (
    <span
      className={cx(
        "inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset",
        STATUS_STYLE[status] ?? "bg-slate-50 text-slate-600 ring-slate-500/20",
      )}
    >
      {STATUS_LABEL[status] ?? status}
    </span>
  );
}

export function VotedBadge({ voted, status }: { voted: boolean; status: string }) {
  if (status !== "active")
    return <span className="text-xs text-slate-400">Not eligible</span>;
  return voted ? (
    <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700">
      <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" /> Voted
    </span>
  ) : (
    <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-500">
      <span className="h-1.5 w-1.5 rounded-full bg-slate-300" /> Not yet
    </span>
  );
}

export function ProgressBar({
  value,
  max,
  color = "bg-indigo-600",
  className,
}: {
  value: number;
  max: number;
  color?: string;
  className?: string;
}) {
  return (
    <div className={cx("h-2 w-full overflow-hidden rounded-full bg-slate-100", className)}>
      <div className={cx("h-full rounded-full", color)} style={{ width: `${pctNum(value, max)}%` }} />
    </div>
  );
}

export function Avatar({
  text,
  size = "md",
  src,
}: {
  text: string;
  size?: "sm" | "md" | "lg" | "xl";
  src?: string | null;
}) {
  const s = { sm: "h-8 w-8 text-xs", md: "h-9 w-9 text-sm", lg: "h-16 w-16 text-xl", xl: "h-28 w-28 text-3xl" }[size];
  if (src)
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img src={src} alt="" className={cx("shrink-0 rounded-full object-cover ring-2 ring-white shadow-sm", s)} />
    );
  return (
    <span className={cx("grid shrink-0 place-items-center rounded-full bg-indigo-100 font-semibold text-indigo-700", s)}>
      {text}
    </span>
  );
}

export function photoUrl(v: { id: number; hasFacePhoto: boolean; updatedAt: Date }): string | null {
  return v.hasFacePhoto ? `/api/voters/${v.id}/media/face?v=${v.updatedAt.getTime()}` : null;
}

export function NadraBadge({ status }: { status: string }) {
  return (
    <span className={cx("inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset", NADRA_STYLE[status] ?? NADRA_STYLE.unverified)}>
      {status === "verified" && (
        <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round">
          <path d="m5 12 4.5 4.5L19 7" />
        </svg>
      )}
      {NADRA_LABEL[status] ?? status}
    </span>
  );
}

export function BioBadge({ status }: { status: string }) {
  return (
    <span className={cx("inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset", BIO_STYLE[status] ?? BIO_STYLE.not_enrolled)}>
      {BIO_LABEL[status] ?? status}
    </span>
  );
}

export function CnicBadge({ expiry }: { expiry: string | null }) {
  if (!expiry) return null;
  const now = new Date();
  const today = now.toISOString().slice(0, 10);
  const horizon = new Date(now);
  horizon.setDate(horizon.getDate() + 90);
  const soon = horizon.toISOString().slice(0, 10);
  if (expiry < today)
    return <span className="rounded-full bg-rose-50 px-2 py-0.5 text-xs font-medium text-rose-700 ring-1 ring-inset ring-rose-600/20">CNIC expired</span>;
  if (expiry <= soon)
    return <span className="rounded-full bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-700 ring-1 ring-inset ring-amber-600/20">Expires soon</span>;
  return null;
}

export function EmptyState({ title, text, action }: { title: string; text?: string; action?: ReactNode }) {
  return (
    <div className="px-6 py-14 text-center">
      <div className="mx-auto mb-3 grid h-12 w-12 place-items-center rounded-full bg-slate-100 text-slate-400">
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
          <circle cx="11" cy="11" r="7" />
          <path d="m20 20-3.5-3.5" />
        </svg>
      </div>
      <p className="text-sm font-medium text-slate-900">{title}</p>
      {text && <p className="mt-1 text-sm text-slate-500">{text}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function Pagination({
  page,
  pages,
  total,
  pageSize,
  hrefFor,
}: {
  page: number;
  pages: number;
  total: number;
  pageSize: number;
  hrefFor: (p: number) => string;
}) {
  const from = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const to = Math.min(total, page * pageSize);
  const nums: (number | "…")[] = [];
  for (let p = 1; p <= pages; p++) {
    if (p === 1 || p === pages || Math.abs(p - page) <= 1) nums.push(p);
    else if (nums[nums.length - 1] !== "…") nums.push("…");
  }
  const btn = "inline-flex h-8 min-w-8 items-center justify-center rounded-md border px-2 text-sm";
  return (
    <div className="flex flex-col items-center justify-between gap-3 border-t border-slate-100 px-5 py-3 sm:flex-row">
      <p className="text-xs text-slate-500">
        Showing <span className="font-medium text-slate-700">{fmtNumber(from)}</span>–
        <span className="font-medium text-slate-700">{fmtNumber(to)}</span> of{" "}
        <span className="font-medium text-slate-700">{fmtNumber(total)}</span>
      </p>
      <div className="flex items-center gap-1">
        {page > 1 ? (
          <Link href={hrefFor(page - 1)} className={cx(btn, "border-slate-200 text-slate-700 hover:bg-slate-50")}>
            ‹ Prev
          </Link>
        ) : (
          <span className={cx(btn, "border-slate-100 text-slate-300")}>‹ Prev</span>
        )}
        {nums.map((n, i) =>
          n === "…" ? (
            <span key={`e${i}`} className="px-1 text-slate-400">
              …
            </span>
          ) : (
            <Link
              key={n}
              href={hrefFor(n)}
              className={cx(
                btn,
                n === page
                  ? "border-indigo-600 bg-indigo-600 text-white"
                  : "border-slate-200 text-slate-700 hover:bg-slate-50",
              )}
            >
              {n}
            </Link>
          ),
        )}
        {page < pages ? (
          <Link href={hrefFor(page + 1)} className={cx(btn, "border-slate-200 text-slate-700 hover:bg-slate-50")}>
            Next ›
          </Link>
        ) : (
          <span className={cx(btn, "border-slate-100 text-slate-300")}>Next ›</span>
        )}
      </div>
    </div>
  );
}

export function Alert({ tone, children }: { tone: "success" | "error" | "info"; children: ReactNode }) {
  const t = {
    success: "border-emerald-200 bg-emerald-50 text-emerald-800",
    error: "border-rose-200 bg-rose-50 text-rose-800",
    info: "border-sky-200 bg-sky-50 text-sky-800",
  }[tone];
  return <div className={cx("mb-5 rounded-lg border px-4 py-3 text-sm", t)}>{children}</div>;
}

export const btnPrimary =
  "inline-flex items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white shadow-sm transition hover:bg-indigo-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2 disabled:opacity-60";
export const btnSecondary =
  "inline-flex items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 shadow-sm transition hover:bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2 disabled:opacity-60";
export const btnDanger =
  "inline-flex items-center justify-center gap-2 rounded-lg border border-rose-200 bg-white px-4 py-2 text-sm font-medium text-rose-700 shadow-sm transition hover:bg-rose-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-500 focus-visible:ring-offset-2";
export const inputCls =
  "block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 shadow-sm placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20";
export const thCls = "px-5 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-500";
export const tdCls = "px-5 py-3 text-sm text-slate-700";
