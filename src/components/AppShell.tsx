"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { setOperator } from "@/lib/actions";
import { cx } from "@/lib/format";

const STORAGE_KEY = "voteroll.sidebar";

const icons: Record<string, ReactNode> = {
  dashboard: <path d="M3 13h8V3H3v10Zm0 8h8v-6H3v6Zm10 0h8V11h-8v10Zm0-18v6h8V3h-8Z" />,
  voters: (
    <>
      <circle cx="9" cy="8" r="3.5" />
      <path d="M2.5 20c.6-3.6 3.2-5.5 6.5-5.5s5.9 1.9 6.5 5.5M16 4.8a3.5 3.5 0 0 1 0 6.4M18.5 14.8c1.7.7 2.7 2.3 3 5.2" />
    </>
  ),
  map: <path d="M9 4 3 6.5v13.5l6-2.5 6 2.5 6-2.5V4l-6 2.5L9 4Zm0 0v13.5m6-11v13.5" />,
  transfer: <path d="M7 7h13m0 0-4-4m4 4-4 4M17 17H4m0 0 4-4m-4 4 4 4" />,
  reports: <path d="M4 20V10m6 10V4m6 16v-7m5 7H3" />,
  data: <path d="M12 3v12m0 0-4-4m4 4 4-4M4 17v3h16v-3" />,
  audit: (
    <>
      <path d="M7 3h8l4 4v14H7V3Z" />
      <path d="M15 3v4h4M10 12h6M10 16h6" />
    </>
  ),
};

const nav = [
  { href: "/", label: "Dashboard", icon: "dashboard" },
  { href: "/voters", label: "Voter Registry", icon: "voters" },
  { href: "/constituencies", label: "Constituencies", icon: "map" },
  { href: "/transfers", label: "Vote Transfers", icon: "transfer" },
  { href: "/reports", label: "Reports", icon: "reports" },
  { href: "/data", label: "Excel Upload/Download", icon: "data" },
  { href: "/audit", label: "Audit Log", icon: "audit" },
];

// Desktop menu open/closed state persisted in localStorage (external store → no effect-driven setState)
const listeners = new Set<() => void>();
const subscribe = (cb: () => void) => {
  listeners.add(cb);
  window.addEventListener("storage", cb);
  return () => {
    listeners.delete(cb);
    window.removeEventListener("storage", cb);
  };
};
const getSnapshot = () => localStorage.getItem(STORAGE_KEY) !== "closed";
const getServerSnapshot = () => true;

const isDesktop = () => typeof window !== "undefined" && window.matchMedia("(min-width: 1024px)").matches;

export default function AppShell({ operator, election, children }: { operator: string; election: string; children: ReactNode }) {
  const pathname = usePathname();
  const open = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot); // desktop panel
  const [mobile, setMobile] = useState(false); // mobile drawer
  const [editing, setEditing] = useState(false);
  const navRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMobile(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const setDesktop = (v: boolean) => {
    localStorage.setItem(STORAGE_KEY, v ? "open" : "closed");
    listeners.forEach((l) => l());
  };
  const toggle = () => (isDesktop() ? setDesktop(!open) : setMobile((m) => !m));
  const close = () => (isDesktop() ? setDesktop(false) : setMobile(false));
  const scrollNav = (dy: number) => navRef.current?.scrollBy({ top: dy, behavior: "smooth" });

  return (
    <div className="min-h-dvh">
      {mobile && <div className="fixed inset-0 z-30 bg-slate-950/50 lg:hidden" onClick={() => setMobile(false)} aria-hidden="true" />}

      <aside
        id="app-sidebar"
        aria-label="Main navigation"
        className={cx(
          "fixed inset-y-0 left-0 z-40 flex h-dvh w-64 flex-col bg-slate-900 shadow-xl transition-transform duration-200",
          mobile ? "translate-x-0" : "-translate-x-full",
          open ? "lg:translate-x-0" : "lg:-translate-x-full",
        )}
      >
        <div className="flex shrink-0 items-center justify-between gap-3 px-4 py-4">
          <div className="flex items-center gap-3">
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-indigo-500 text-white shadow-lg shadow-indigo-900/40">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M3 17h18M5 17l1.5-6h11L19 17M9 11V6l3-2 3 2v5" />
                <path d="m10.5 8.5 1 1 2-2" />
              </svg>
            </span>
            <div>
              <p className="text-sm font-semibold leading-tight text-white">VoteRoll</p>
              <p className="text-[11px] leading-tight text-slate-400">Constituency Voter Registry</p>
            </div>
          </div>
          <button
            type="button"
            onClick={close}
            aria-label="Close menu"
            title="Close menu"
            className="grid h-8 w-8 place-items-center rounded-lg text-slate-400 hover:bg-white/10 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M6 6l12 12M18 6 6 18" />
            </svg>
          </button>
        </div>

        <nav ref={navRef} className="min-h-0 flex-1 space-y-1 overflow-y-auto overscroll-contain px-3 py-2 [scrollbar-color:#475569_transparent] [scrollbar-width:thin]">
          <p className="px-3 pb-1 pt-2 text-[10px] font-semibold uppercase tracking-widest text-slate-500">Workspace</p>
          {nav.map((item) => {
            const active = item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobile(false)}
                aria-current={active ? "page" : undefined}
                className={cx(
                  "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition",
                  active ? "bg-white/10 text-white" : "text-slate-400 hover:bg-white/5 hover:text-white",
                )}
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="shrink-0">
                  {icons[item.icon]}
                </svg>
                <span className="truncate" title={item.label}>{item.label}</span>
                {active && <span className="ml-auto h-1.5 w-1.5 shrink-0 rounded-full bg-indigo-400" />}
              </Link>
            );
          })}
        </nav>

        <div className="flex shrink-0 items-center justify-between border-t border-white/10 px-4 py-1.5">
          <span className="text-[10px] uppercase tracking-widest text-slate-500">Scroll</span>
          <div className="flex gap-1">
            <button type="button" onClick={() => scrollNav(-140)} aria-label="Scroll menu up" title="Scroll up" className="grid h-6 w-6 place-items-center rounded text-slate-400 hover:bg-white/10 hover:text-white">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="m6 15 6-6 6 6" /></svg>
            </button>
            <button type="button" onClick={() => scrollNav(140)} aria-label="Scroll menu down" title="Scroll down" className="grid h-6 w-6 place-items-center rounded text-slate-400 hover:bg-white/10 hover:text-white">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="m6 9 6 6 6-6" /></svg>
            </button>
          </div>
        </div>

        <div className="m-3 shrink-0 rounded-xl bg-white/5 p-3">
          <p className="text-[10px] font-semibold uppercase tracking-widest text-slate-500">Operator (Printed by)</p>
          {editing ? (
            <form
              action={async (fd) => {
                await setOperator(fd);
                setEditing(false);
              }}
              className="mt-1.5 flex gap-1.5"
            >
              <input
                name="operator"
                defaultValue={operator}
                minLength={2}
                maxLength={60}
                required
                aria-label="Operator name"
                className="min-w-0 flex-1 rounded-md border border-slate-600 bg-slate-800 px-2 py-1 text-xs text-white placeholder:text-slate-500 focus:border-indigo-400 focus:outline-none"
              />
              <button type="submit" className="rounded-md bg-indigo-500 px-2 py-1 text-xs font-medium text-white hover:bg-indigo-400">Save</button>
            </form>
          ) : (
            <div className="mt-1 flex items-center justify-between gap-2">
              <span className="truncate text-sm font-medium text-white" title={operator}>{operator}</span>
              <button type="button" onClick={() => setEditing(true)} className="shrink-0 text-xs text-indigo-300 hover:text-white">Change</button>
            </div>
          )}
          <p className="mt-1.5 text-[10px] leading-snug text-slate-500">Shown on reports and recorded in the audit log.</p>
        </div>
      </aside>

      <div className={cx("transition-[padding] duration-200", open ? "lg:pl-64" : "lg:pl-0")}>
        <header className="sticky top-0 z-20 flex items-center justify-between gap-3 border-b border-slate-200 bg-white/95 px-4 py-2.5 backdrop-blur sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={toggle}
              aria-label="Toggle menu"
              aria-controls="app-sidebar"
              aria-expanded={mobile || open}
              title="Show / hide menu"
              className="grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                <path d="M4 6h16M4 12h16M4 18h16" />
              </svg>
            </button>
            <div className="hidden min-w-0 items-center gap-2 text-sm text-slate-500 sm:flex">
              <span className="h-2 w-2 shrink-0 rounded-full bg-emerald-500" />
              <span className="truncate">
                Registry online <span className="text-slate-300">|</span> Active cycle: <span className="font-medium text-slate-700">{election}</span>
              </span>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-3">
            <div className="hidden text-right sm:block">
              <p className="max-w-48 truncate text-sm font-medium leading-tight text-slate-800">{operator}</p>
              <p className="text-xs leading-tight text-slate-500">Operator</p>
            </div>
            <span className="grid h-9 w-9 place-items-center rounded-full bg-slate-900 text-xs font-semibold text-white" aria-hidden="true">
              {operator.split(/\s+/).map((w) => w[0]).slice(0, 2).join("").toUpperCase()}
            </span>
          </div>
        </header>
        <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8">{children}</main>
      </div>
    </div>
  );
}
