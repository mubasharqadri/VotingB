import type { Orientation } from "./report-format";

export type ReportInfo = {
  id: string;
  title: string;
  description: string;
  group: "analytics" | "lists";
  orientation: Orientation;
  /** Supports registry filters (q, constituency, status …). */
  filters?: boolean;
  /** Not shown in the catalogue (opened from another screen, e.g. the voter profile). */
  hidden?: boolean;
};

export const REPORTS: ReportInfo[] = [
  { id: "summary", group: "analytics", orientation: "portrait", title: "Registry summary", description: "One-page key figures: registration, eligibility, turnout, verification, overseas, disability, alerts." },
  { id: "turnout", group: "analytics", orientation: "portrait", title: "Turnout by constituency", description: "Registered, eligible, pending, stations, ballots and turnout % per constituency, with totals." },
  { id: "age", group: "analytics", orientation: "portrait", title: "Age distribution", description: "Registered voters per constituency and age group (18-24 … 65+)." },
  { id: "gender", group: "analytics", orientation: "portrait", title: "Gender & registry integrity", description: "Female / male / other counts, female %, suspended, removed and deceased voters." },
  { id: "education", group: "analytics", orientation: "portrait", title: "Education profile", description: "Voters per education level with share of the registry." },
  { id: "overseas", group: "analytics", orientation: "portrait", title: "Overseas voters", description: "Voters living abroad by country, with cities of residence." },
  { id: "transfer-summary", group: "analytics", orientation: "portrait", title: "Vote transfers by constituency", description: "Votes transferred in, out and net movement per constituency." },
  { id: "voters", group: "lists", orientation: "landscape", filters: true, title: "Voter registry list", description: "Voters with CNIC, contact, address, constituency, verification and ballot status. Supports all registry filters." },
  { id: "constituencies", group: "lists", orientation: "portrait", title: "Constituency list", description: "Constituencies with seats, voters, stations and turnout." },
  { id: "stations", group: "lists", orientation: "landscape", title: "Polling station list", description: "Polling stations with capacity, assigned voters, ballots and utilisation." },
  { id: "family-members", group: "lists", orientation: "landscape", title: "Family members list", description: "CNIC family tree entries with links to registered voters." },
  { id: "transfers", group: "lists", orientation: "landscape", title: "Vote transfer register", description: "Every transfer between constituencies with reason and effective date." },
  { id: "audit", group: "lists", orientation: "landscape", title: "Audit log", description: "Latest 5,000 recorded changes with operator and time." },
  { id: "voter-profile", group: "lists", orientation: "portrait", hidden: true, title: "Voter profile", description: "Complete record of one voter (opened from the voter profile)." },
];

export const visibleReports = () => REPORTS.filter((r) => !r.hidden);
export const getReportInfo = (id: string) => REPORTS.find((r) => r.id === id);

/** Lists that can be both downloaded and uploaded in Excel format. */
export const EXCHANGE_LISTS = [
  { id: "voters", title: "Voters", help: "Register new voters or update existing ones (matched by CNIC). Constituency changes must use “Transfer constituency”." },
  { id: "constituencies", title: "Constituencies", help: "Create constituencies or update existing ones (matched by code)." },
  { id: "stations", title: "Polling stations", help: "Create polling stations inside existing constituencies. Leave Station Code blank to auto-number." },
  { id: "family-members", title: "Family members", help: "Add CNIC family tree entries to existing voters (matched by Voter CNIC)." },
] as const;

export type ExchangeId = (typeof EXCHANGE_LISTS)[number]["id"];
