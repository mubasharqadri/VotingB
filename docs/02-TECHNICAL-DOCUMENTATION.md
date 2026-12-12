# VoteRoll — Technical Documentation

Version 1.0 · Audience: developers, DevOps, technical reviewers

---

## 1. Overview

VoteRoll is a server-rendered web application for managing a **voter registry organised by constituency**. It supports voter registration with Pakistani CNIC data, polling-station assignment, turnout tracking, family/household records, constituency vote transfer, overseas and disability flags, NADRA verification, face/thumb biometric capture, **13 reports and lists (plus single-record voter profile and per-constituency station printouts) in screen / Excel / A4 PDF form (portrait and landscape)**, **Excel upload and download of lists**, and a complete audit log with operator names.

### 1.1 Technology stack

| Layer         | Technology |
|---------------|------------|
| Framework     | Next.js 16 (App Router, React Server Components, Server Actions, Turbopack) |
| UI            | React 19, Tailwind CSS 4, hand-built SVG/CSS charts (no chart library) |
| Language      | TypeScript 5.9 (strict) |
| Database      | PostgreSQL 14+ |
| ORM          | Drizzle ORM 1.0 RC (`drizzle-orm/node-postgres`), `drizzle-kit` 1.0 RC for schema push (see §18) |
| DB driver     | `pg` 8 (connection pool) |
| Reports       | `jspdf` + `jspdf-autotable` (PDF), in-house Office Open XML writer on `fflate` (Excel) |
| Excel upload  | `read-excel-file` (Node entry) |

### 1.2 Architectural style

- **Server-first**: every page is a dynamic server component that queries PostgreSQL directly through Drizzle. There is no separate REST backend.
- **Mutations** are **Server Actions** (`src/lib/actions.ts`, `"use server"`). Forms post to actions; actions validate, write, record an audit entry, call `revalidatePath`, and `redirect` or return a `FormState`.
- **Client components** are used only where interactivity is needed: sidebar, forms with conditional fields, camera/file capture, confirm dialogs, print button.
- **Route handlers** (`/api/...`) are used for binary responses only: Excel/PDF reports, image serving, health check.

```
Browser ──HTTP──▶ Next.js server (RSC pages, Server Actions, Route Handlers)
                         │  Drizzle ORM / pg Pool
                         ▼
                    PostgreSQL  (voters, media bytea, audit, …)
                         ▲
        optional  NADRA gateway · Biometric engine (HTTPS/JSON)
```

---

## 2. Project structure

```
drizzle.config.ts                drizzle-kit config (reads DATABASE_URL from .env)
next.config.ts                   serverActions.bodySizeLimit = 6mb
scripts/check-deprecated.cjs     deprecation gate (see §18)
src/
  db/
    index.ts                     pg Pool + drizzle({ client: pool }) (reads DATABASE_URL)
    schema.ts                    all tables, indexes, types
  lib/
    actions.ts                   server actions (voters, family, transfer, verify, media, constituencies, stations, operator)
    import-actions.ts            Excel upload server action + per-list importers
    voter-validation.ts          shared voter validation/normalisation (web form + Excel upload)
    queries.ts                   all read queries (lists, dashboards, reports, exports)
    reports.ts                   report builder: one definition -> screen / Excel / PDF
    report-catalogue.ts          report list + Excel exchange lists (client-safe)
    report-format.ts             report types, cell formatting, print stamp, PDF-safe text
    xlsx.ts                      Excel (.xlsx) writer with A4 print setup
    pdf.ts                       A4 PDF writer (running header/footer, Page X of Y)
    operator.ts                  operator name cookie ("Printed by")
    seed.ts                      one-time sample-data seeding (idempotent)
    nadra.ts                     NADRA + biometric provider adapters, CNIC helpers
    constants.ts, format.ts      enums/labels, number/date/age helpers
  components/
    AppShell.tsx                 sidebar (close, scroll, operator) + header shell (client)
    ReportActions.tsx            orientation switch + Screen / Excel / PDF buttons (client)
    ImportForm.tsx               Excel upload form + result table (client)
    VoterForm.tsx, VoterFilters.tsx, VoterSubForms.tsx, ConstituencyForms.tsx,
    MediaCapture.tsx, ConfirmForm.tsx, charts.tsx, ui.tsx
  app/
    layout.tsx                   root layout, metadata
    globals.css                  Tailwind + print-block rule (see §17)
    (app)/layout.tsx             shell: AppShell; ensureSeed(); force-dynamic
    (app)/page.tsx               Dashboard
    (app)/voters/…               list, new, [id], [id]/edit, [id]/transfer
    (app)/constituencies/…       list, new, [id]
    (app)/transfers/page.tsx     transfer register
    (app)/reports/page.tsx       report catalogue (+ reset turnout)
    (app)/reports/[id]/page.tsx  report screen view
    (app)/data/page.tsx          Excel upload / download
    (app)/audit/page.tsx         audit log
    api/health/route.ts          liveness + DB check
    api/reports/[id]/route.ts    Excel / PDF generation
    api/voters/[id]/media/[kind]/route.ts   image streaming
```

---

## 3. Data model

All tables live in the `public` schema and are defined in `src/db/schema.ts`.

### 3.1 `constituencies`
| Column | Type | Notes |
|---|---|---|
| id | serial PK | |
| code | varchar(16) **unique** | e.g. `NA-46` |
| name, region | text | region = province |
| type | varchar(24) | `National` \| `Provincial` \| `Municipal` |
| seats | int | default 1 |
| created_at | timestamp | |

### 3.2 `polling_stations`
`id`, `constituency_id` → constituencies (**cascade delete**), `code` unique (`NA-46-PS01`), `name`, `address`, `capacity`, `created_at`. Index on `constituency_id`.

### 3.3 `voters`
| Group | Columns |
|---|---|
| Identity | `voter_no` (unique, `<constCode>-<6 digits>`, permanent), `national_id` (CNIC, **unique**, `12345-1234567-1`), `cnic_issue_date`, `cnic_expiry_date`, `ntn`, `first_name`, `last_name`, `father_name`, `gender` (`male/female/other`), `date_of_birth` |
| Contact | `phone` (mobile), `email` |
| Addresses | `permanent_street`, `permanent_house`, `permanent_address`, `current_street`, `current_house`, `current_address` |
| Residence | `residence` (`pakistan`/`abroad`), `abroad_country`, `abroad_city` |
| Background | `education`, `occupation`, `business_name` |
| Disability (معذوری) | `is_disabled` bool, `disability_type`, `disability_note` |
| Family / electoral | `family_no`, `constituency_id` → constituencies (**restrict**), `polling_station_id` → polling_stations (**set null**), `member_since` (date joined current constituency) |
| Lifecycle | `status` (`active/pending/suspended/removed/deceased`), `date_of_death`, `has_voted`, `voted_at` |
| Verification | `nadra_status` (`unverified/verified/failed`), `nadra_verified_at`, `nadra_reference`, `nadra_mode` (`live/sandbox`), `has_face_photo`, `has_thumb`, `biometric_status` (`not_enrolled/partial/enrolled/verified/mismatch`), `biometric_checked_at`, `biometric_method` (`manual/engine`) |
| Audit | `registered_at`, `updated_at` |

Indexes: `constituency_id`, `polling_station_id`, `status`, `last_name`, `family_no`.
`has_face_photo` / `has_thumb` are denormalised flags so list pages never touch the media table.

### 3.4 `voter_media`
`id`, `voter_id` → voters (cascade), `kind` (`face`/`thumb`), `mime`, `size`, `data` **bytea**, `created_at`; **unique(voter_id, kind)** (one image of each kind per voter; re-upload = upsert).

### 3.5 `family_members`
`id`, `voter_id` → voters (cascade), `name`, `relation`, `cnic` (blank for minors/B-Form), `date_of_birth`, `linked_voter_id` → voters (set null) — set automatically when the CNIC matches a registered voter.

### 3.6 `voter_transfers`
`id`, `voter_id` (cascade), `from_constituency_id`, `to_constituency_id` (restrict), `from_station_id`, `to_station_id`, `reason`, `remarks`, `effective_date`, `created_at`.

### 3.7 `audit_logs`
`id`, `action` (`create/update/delete/status/turnout/transfer/verify/import/seed`), `entity` (`voter/constituency/station/system`), `entity_id`, `description`, **`actor`** (operator name, §15), `created_at`. Append-only by convention (no update/delete code paths).

### 3.8 Relationships

```
constituencies 1─* polling_stations
constituencies 1─* voters            voters *─0..1 polling_stations
voters 1─* family_members (─0..1 linked voter)
voters 1─* voter_media (max 2)
voters 1─* voter_transfers (─ from/to constituencies)
```

### 3.9 Schema management

`npx drizzle-kit push` diffs `schema.ts` against the live database and applies the changes (no migration files). For regulated environments, switch to `drizzle-kit generate` + `migrate` to obtain reviewable SQL migrations.

---

## 4. Routes

| Route | Type | Purpose |
|---|---|---|
| `/` | page | Dashboard |
| `/voters` | page | Search / filter / paginate registry (15 per page); links to the report and Excel export |
| `/voters/new` | page | Register voter |
| `/voters/[id]` | page | Full profile, verification, biometrics, family, history, actions |
| `/voters/[id]/edit` | page | Edit voter (constituency locked) |
| `/voters/[id]/transfer` | page | Transfer vote to another constituency |
| `/constituencies`, `/constituencies/new`, `/constituencies/[id]` | page | Constituency cards, creation, stats + polling-station CRUD |
| `/transfers` | page | Transfer register (filter by constituency, 20 per page) |
| `/reports` | page | Report catalogue with orientation switch and Excel / PDF / screen buttons |
| `/reports/[id]` | page | Screen view of one report (first 500 rows); the voters report has the full filter form |
| `/data` | page | Excel upload / download for voters, constituencies, stations, family members |
| `/audit` | page | Audit log (25 per page, entity filter, operator column) |
| `GET /api/health` | handler | `{ok:true}` if `select 1` succeeds |
| `GET /api/reports/[id]` | handler | **Excel or PDF** of any report (§13). Params: `format=xlsx\|pdf`, `orientation=portrait\|landscape`, `template=1` (xlsx upload template), `download=1` (PDF as attachment) + registry filters for `voters` |
| `GET /api/voters/[id]/media/[kind]` | handler | Streams face/thumb image; `Cache-Control: private, max-age=3600`; URLs carry `?v=<updatedAt ms>` for cache-busting |

`(app)` is a route group; its layout is `force-dynamic` so the DB is never touched at build time.

### 4.1 Filter / query parameters (`/voters`, `/reports/voters`, `/api/reports/voters`)

`q`, `constituency`, `station` (id or `none`), `status`, `gender`, `voted` (`yes|no`), `residence` (`pakistan|abroad`), `disability` (`yes`), `nadra` (`verified|unverified|failed`), `biometric` (`enrolled|partial|not_enrolled|mismatch`), `sort` (`name|oldest|age|cnic`, default newest), `page`.

`q` matches (ILIKE) first/last/full name, father name, voter no., CNIC (also digits-only, ignoring dashes, ≥5 digits), family no., mobile, business name, NTN.

---

## 5. Server actions (`src/lib/actions.ts`)

| Action | Summary |
|---|---|
| `createVoter(prev, fd)` | Validate → duplicate-CNIC check → allocate id with `nextval` → build `voter_no` → insert → optional face photo → audit → redirect to profile |
| `updateVoter(prev, fd)` | Validate; **rejects constituency change**; resets NADRA status if identity fields (CNIC, names, DOB, issue/expiry) changed; clears vote flag when status ≠ active; optional photo replace |
| `setVoterStatus(id, status)` | Quick status change (not `deceased`); clears `date_of_death` |
| `markDeceased(id, fd)` | Requires valid date (≥ DOB, ≤ today) → status `deceased`, clears vote flag |
| `toggleVoted(id)` | Active voters only; sets/clears `has_voted`, `voted_at` |
| `deleteVoter(id)` | Hard delete (cascades media, family, transfers) + audit |
| `transferVoter(prev, fd)` | Blocks removed/deceased/already-voted; validates target and station; **transaction**: insert `voter_transfers` + update voter (constituency, station, `member_since`); audit `transfer` |
| `verifyNadra(id)` | Calls `verifyCnicWithNadra`; stores status/reference/mode; audit `verify`; redirects with result |
| `runBiometricMatch(id)` | If engine configured: base64 face/thumb → engine → `verified/mismatch`; otherwise redirects with “unavailable” |
| `setBiometricResult(id, result)` | Officer’s manual decision (`verified`/`mismatch`), `biometric_method='manual'` |
| `uploadMedia(voterId, fd)` / `deleteMedia(voterId, kind)` | Store/remove image, then `syncBiometric` |
| `addFamilyMember` / `removeFamilyMember` | Family tree; auto-link on CNIC match; own-CNIC rejected |
| `createConstituency` / `deleteConstituency` | Delete blocked if voters or transfers reference it |
| `createStation` / `deleteStation` | Auto-numbered code `<constCode>-PSnn`; delete un-assigns voters (FK set null) |
| `resetTurnout()` | Clears `has_voted` for all voters |
| `setOperator(fd)` | Stores the operator name cookie (“Printed by”, audit actor) |
| `importList(prev, fd)` (`import-actions.ts`) | Excel upload for voters / constituencies / stations / family members (§14) |

**Signature convention.** Actions used with `useActionState` take `(prevState, formData)` and receive identifiers (`id`, `voterId`, `constituencyId`, `listId`) as **hidden form fields** — they are never `.bind()`-ed. See §19 for why.

All actions call `revalidatePath("/", "layout")` after writes. Every state-changing action writes an `audit_logs` row.

### 5.1 Validation rules (server-side, authoritative)

- **CNIC**: 13 digits normalised to `XXXXX-XXXXXXX-X`, first digit 1–7; unique.
- **Age**: 18–120 from date of birth.
- **CNIC dates**: issue ≤ today, issue ≥ DOB, expiry > issue; both required.
- **Mobile**: Pakistani `03xx-xxxxxxx` (accepts `+92`, `0092`, `92`, spaces/dashes) normalised, or international `+` + 8–15 digits.
- **NTN**: `1234567-8` / `12345678` / CNIC format. **Email**: basic RFC-style pattern.
- **Addresses**: permanent street #, house #, area required; current required unless “same as permanent”.
- **Abroad** → country and city required (otherwise cleared). **Disabled** → type required (otherwise cleared).
- **Deceased** → date of death required.
- **Polling station** must belong to the voter’s constituency.
- **Images**: ≤ 2 MB; type determined by **magic bytes** (JPEG/PNG/WebP), not by the client-supplied MIME.
- **Transfer**: effective date valid and not in the future; reason from controlled list.

Client-side `noValidate` forms rely on this server validation and show per-field errors from `FormState.errors`.

---

## 6. Query layer (`src/lib/queries.ts`)

- `listVoters`, `exportVoters`, `getVoter` share a `voterSelect` built with `getTableColumns(voters)` + constituency/station joins.
- `buildWhere` composes dynamic `and()/or()/ilike()` predicates; `buildOrder` maps sort keys.
- `constituencySummaries` / `getConstituency` use `count() FILTER (WHERE …)` aggregates (one pass per constituency).
- `dashboardData` runs 8 queries in parallel (`Promise.all`): totals, gender, age buckets, status, recents, activity, 6-month trend, overseas top countries.
- `reportData` adds age×constituency matrix, gender/status matrix, education distribution, overseas by country with cities, transfer inflow/outflow.
- Age buckets are computed in SQL with `date_part('year', age(date_of_birth))`: 18-24, 25-34, 35-44, 45-54, 55-64, 65+.
- Transfers use Drizzle `alias()` to join `constituencies` twice (from/to).

**Definitions**
- *Eligible* = `status = 'active'`.
- *Turnout* = `has_voted` ÷ eligible.
- *Biometrics enrolled* = `biometric_status IN ('enrolled','verified')` ÷ registered.
- *CNIC expired alert* = active voters with `cnic_expiry_date < current_date`.

---

## 7. Integrations (`src/lib/nadra.ts`)

### 7.1 NADRA CNIC verification

`verifyCnicWithNadra(input)` →
```ts
{ status: "verified" | "failed" | "error", mode: "live" | "sandbox", reference: string, message: string }
```

**Live mode** (when `NADRA_API_URL` and `NADRA_API_KEY` are set): `POST` JSON
```json
{ "cnic": "35202-1234567-1", "fullName": "…", "dateOfBirth": "YYYY-MM-DD",
  "issueDate": "YYYY-MM-DD", "expiryDate": "YYYY-MM-DD" }
```
with `Authorization: Bearer <key>`, 15 s timeout. Expected response: `{ "verified": boolean, "reference"?: string, "message"?: string }`. HTTP/transport errors map to `status:"error"` (the stored status is **not** changed). *Adapt `callLive` to the contract of your actual NADRA/Verisys gateway.*

**Sandbox mode** (default): local checks only — CNIC format, issue/expiry present, expiry after issue, not expired, age ≥ 18. Results are labelled `sandbox` in UI and database. No NADRA record is queried.

### 7.2 Biometric matching

`matchBiometrics({cnic, faceBase64, thumbBase64})` posts to `BIOMETRIC_API_URL` (20 s timeout) and expects `{ "match": boolean, "score"?: number }`. Without a configured engine, matching is a **manual officer decision** (`setBiometricResult`). The application stores images but contains **no recognition algorithm itself**.

### 7.3 Media pipeline

1. Client (`MediaCapture`) obtains an image from camera (`getUserMedia`) or file input.
2. It is downscaled to ≤ 800 px and re-encoded JPEG (q 0.88) in a `<canvas>`.
3. Sent as `FormData` to the `uploadMedia` server action (body limit 6 MB).
4. Server validates size and magic bytes, upserts into `voter_media`, and `syncBiometric` recomputes `has_face_photo`, `has_thumb`, `biometric_status` (and clears any previous match result because the evidence changed).
5. Images are served by the media route handler, versioned by `updatedAt`.

---

## 8. Sample data seeding (`src/lib/seed.ts`)

`ensureSeed()` is invoked by the `(app)` layout and every query function. It memoises a promise, checks `count(*)` of `constituencies`, and — inside a transaction guarded by `pg_advisory_xact_lock(424242)` — inserts 8 constituencies, 28 stations, ~1,500 voters with family groups, ~3,700 family links, ~30 transfers and an audit entry. The PRNG is deterministic (mulberry32, fixed seed). It resets the `voters.id` sequence afterwards. Seeded NADRA references are prefixed `SEED-`.

---

## 9. Security

### 9.1 Implemented
- Parameterised queries everywhere (Drizzle) — no string-built SQL with user input.
- Server-side validation of all inputs; uniqueness enforced by DB constraints as well.
- Upload validation by magic bytes + size cap; `X-Content-Type-Options: nosniff` on images.
- Excel output writes every text value as an inline string, so values beginning with `=`, `+`, `-` or `@` are never evaluated as formulas (no formula injection). Uploaded workbooks are read as values only; formulas and macros are not executed.
- Audit trail for all changes; destructive actions require browser confirmation.
- React escapes all rendered output.

### 9.2 Known gaps (must be addressed before handling real voter data)
1. **No authentication / authorisation / RBAC.** Add an auth layer (e.g. Auth.js or an SSO/OIDC provider), roles (Admin, Registration Officer, Verifier, Viewer), and enforce them inside every server action and route handler — not only in the UI.
2. **No CSRF-specific tokens beyond Next.js Server Action origin checks** — configure `serverActions.allowedOrigins` when running behind a proxy with a different host.
3. **Biometric images are stored unencrypted** in PostgreSQL. Use disk encryption, column-level encryption (e.g. `pgcrypto`) or an external encrypted object store (S3 + KMS).
4. **Operator names are self-declared** (a cookie), not authenticated: the audit log and “Printed by” show the name typed in the menu, which anyone can change. The log is also not tamper-evident (no hash chaining). Real identity needs the login in item 1.
5. **No rate limiting** on actions or the media/export endpoints.
6. **Hard delete** of voters; consider soft-delete with retention policy for legal compliance.
7. Compliance: personal & biometric data are highly sensitive — apply the applicable data-protection law, define retention, and restrict export.

---

## 10. Performance & scalability

- List queries are paginated and indexed (constituency, station, status, last name, family no).
- Free-text search uses `ILIKE '%term%'` (sequential scan). For > 500k voters add `pg_trgm` GIN indexes on name/CNIC columns.
- Excel export is capped at 50,000 rows and PDF at 5,000 rows (PDF layout is CPU-bound: ~1,500 rows ≈ 1 s); both are built in memory. Stream or paginate for larger volumes. Excel upload is capped at 5,000 rows / 5 MB.
- Dashboard issues ~8 aggregate queries in parallel; for very large tables consider materialised views refreshed on a schedule.
- Media in `bytea` is simple and transactional; at scale move to object storage and keep only the key in the DB.
- The `pg` pool uses defaults (max 10). Tune with `new Pool({ max })` for high concurrency.

---

## 11. Development

```bash
npm ci
cp .env.example .env     # edit DATABASE_URL
npx drizzle-kit push
npm run dev              # http://localhost:3000
```

Quality gates used in this project:

```bash
npx next typegen
npm exec tsc -- --noEmit --pretty false
npm run build
```

### 11.1 Extending the application

| Task | Where |
|---|---|
| Add a voter field | `schema.ts` (column) → `npx drizzle-kit push` → `VOTER_FIELDS`, `validateVoterValues`, `dbFields` in `voter-validation.ts` → importer mapping in `import-actions.ts` → column in `reports.ts` (`VOTER_COLS`) → `VoterForm.tsx` → profile page |
| New status / option list | `constants.ts` (+ badge styles) and dashboard status list |
| New report | `REPORTS` entry in `report-catalogue.ts` + `case` in `buildReport` (`reports.ts`) — screen, Excel and PDF come for free |
| New filter | `VoterFilters` type + `buildWhere` + `VoterFilters.tsx` + `voters/page.tsx` param mapping + `filtersFromParams` in `reports.ts` |
| Change NADRA contract | `callLive()` in `nadra.ts` |
| Change election name | `ELECTION_NAME` in `constants.ts` |
| Localise (Urdu) | introduce an i18n layer; RTL requires `dir="rtl"` handling — currently only the label “معذوری” is Urdu |

### 11.2 Conventions
- Pages stay thin; business rules live in `actions.ts` / `queries.ts`.
- All writes → audit log entry → `revalidatePath`.
- No `any`; DB types inferred from the schema.

---

## 12. Known limitations / roadmap

- No login, roles or per-user audit (see §9.2).
- Sandbox NADRA and manual biometric review until credentials/engine are connected.
- Single election cycle (`ELECTION_NAME`); turnout is a boolean per voter, not per election.
- Excel upload exists for voters, constituencies, polling stations and family members; bulk transfer and bulk status change are not implemented. CSV is not supported (Excel `.xlsx` only).
- No scheduled jobs (e.g. CNIC-expiry notifications, SMS/e-mail).
- No automated test suite (unit/integration/E2E) — recommended: Vitest for `parseVoter`/`nadra`, Playwright for flows.
- Constituency boundaries/maps (GIS) are not modelled.

---

## 13. Reporting engine (screen · Excel · PDF)

**One definition, three outputs.** `buildReport(id, params, opts)` in `src/lib/reports.ts` returns a `ReportData`:

```ts
{ id, title, subtitle?, columns: Col[], rows: Cell[][], totals?: Cell[], notes?: string[],
  orientation: "portrait" | "landscape", totalRecords? }
// Col = { label, width, align?, type?: "text"|"int"|"pct", inPdf?, inExcel?, required?, info? }
```

- **Screen view** (`/reports/[id]`) renders `columns` flagged for PDF/screen (first 500 rows).
- **Excel** (`xlsx.ts`) renders all columns flagged for Excel (up to 50,000 rows).
- **PDF** (`pdf.ts`) renders the PDF/screen subset (up to 5,000 rows); column widths are proportional to `Col.width`.
- Percentages are stored as fractions (0.665) and formatted per output (`66.5%` / Excel `0.0%`).
- The catalogue (`report-catalogue.ts`) lists 13 reports: 7 analytical (`summary`, `turnout`, `age`, `gender`, `education`, `overseas`, `transfer-summary`) and 6 lists (`voters`, `constituencies`, `stations`, `family-members`, `transfers`, `audit`), plus the **hidden** report `voter-profile` (`hidden: true`, `?id=<voterId>`) opened from the voter profile page. `stations` also accepts `?constituency=<id>` for the per-constituency printout. Each has a default orientation; the user can override per download.
- To add a report: add a `case` in `buildReport`, an entry in `REPORTS`, and (optionally) an importer if it should be uploadable.

### 13.0 Single-record reports (photo block)
`ReportData.headline` (text lines) and `ReportData.image` (JPEG/PNG bytes) add a photo + headline block above the table on **page 1 only** (`pdf.ts`, 44 mm). WebP photos are not embedded (jsPDF supports JPEG/PNG); the block then shows “No photograph”. The profile photo is read straight from `voter_media`.

### 13.1 PDF layout (`pdf.ts`)
- A4 (`format: "a4"`), `orientation` portrait/landscape (595×842 pt / 842×595 pt), 10 mm side margins.
- **Every page, top:** organisation name, report title, criteria/subtitle, **“Printed by: <operator>”**, **“Print time: <date time zone>”**, rule line. Table header row repeats on every page.
- **Every page, bottom:** report id · page format · confidentiality note, and **“Page N of M”** (`M` known after layout — header/footer are drawn in a final pass with `setPage`).
- Totals row shown on the last page; notes (e.g. truncation) after the table.
- Fonts are the built-in Latin-1 Helvetica; `pdfSafe()` replaces unsupported characters (Urdu/Arabic, etc.) with `?` so nothing renders as garbage. Excel keeps full Unicode. To print Urdu in PDF, embed a Unicode font with RTL shaping.
- Opened inline by default (user prints from the PDF viewer); `download=1` forces a file download.

### 13.2 Excel layout (`xlsx.ts`)
A hand-written Office Open XML package (zip via `fflate`): `workbook.xml`, `styles.xml`, one sheet using inline strings.
- Title / criteria / “Printed by … | Print time … | A4 Portrait|Landscape” on rows 1–3; header row 5 (frozen, filterable); zebra-free bordered body; bold totals row.
- **Print setup embedded in the file:** `paperSize=9` (A4), `orientation`, `fitToWidth=1 / fitToHeight=0`, repeating header row (`_xlnm.Print_Titles`), print **header** (`Title` left, `Printed by / Print time` right) and **footer** (`Page &P of &N` centre).
- Number cells are numeric (`#,##0`, `0.0%`); everything else is text, so CNICs, mobile numbers and codes keep leading zeros and dashes.

### 13.3 Time stamp and operator
`printStamp()` formats `new Date()` in `APP_TIMEZONE` (default `Asia/Karachi`). “Printed by” is `getOperator()` (§15).

### 13.4 Limits
| Output | Rows |
|---|---|
| Screen | 500 (with notice) |
| PDF | 5,000 (notice in subtitle and notes) |
| Excel | 50,000 |

---

## 14. Excel upload (import) engine (`import-actions.ts`)

Exchange lists: **voters, constituencies, stations, family-members** (`EXCHANGE_LISTS`). Download of the current list and a blank **template** use the same `buildReport` columns, so a downloaded workbook can be edited and uploaded back.

**Flow** — `importList(prev, fd)` (`fd`: `listId`, `file`, `mode`):
1. Validate: `.xlsx` only, ≤ 5 MB, ≤ 5,000 data rows.
2. `readSheet(Buffer)` (`read-excel-file/node`) → rows of typed cells (strings, numbers, booleans, `Date`).
3. **Header detection:** within the first 25 rows, the row matching ≥ 3 importable column labels. Labels are normalised (lower-case, `*`/punctuation removed), so `CNIC *`, `cnic` and `C.N.I.C` all match; unknown/extra columns are ignored; missing required columns abort with a clear message.
4. **Cell normalisation:** dates → `YYYY-MM-DD` (accepts Excel dates, ISO text, `dd/mm/yyyy`); numeric cells → text (so a numeric mobile `3001234567` becomes `0300-1234567` and a 13-digit numeric CNIC is formatted); case-insensitive matching for gender, status, residence (`overseas` ⇒ `abroad`), education, disability type, constituency/station codes, family relation.
5. **Per-row validation** reuses the web-form rules (`validateVoterValues`) plus lookups (constituency code, station code in the same constituency), duplicate CNIC inside the file, existing CNIC, constituency-change protection.
6. **Mode:** `create` (existing record ⇒ row rejected) or `upsert` (existing ⇒ updated; voters matched by CNIC, constituencies/stations by code). Voter update never changes the constituency (use Transfer) and resets NADRA status if identity fields changed.
7. **Commit:** all valid rows are saved in **one transaction** per list (voter ids allocated with a single `generate_series(nextval)`; inserts in batches of 300). Invalid rows are **skipped and reported** (Excel row number + reason; first 200 shown). An unexpected error rolls back the whole upload.
8. One audit entry (`action=import`) summarises the upload; `revalidatePath` refreshes lists.

Result type: `{ ok, message, created, updated, failed, total, errors[] }`, rendered by `ImportForm`.

---

## 15. Operator identity (“Printed by”)

No login exists yet, so the operator is a **self-declared name** stored in the `voteroll_operator` cookie (`httpOnly`, `SameSite=Lax`, 1 year) via `setOperator` (min 2, max 60 characters, control characters stripped). `getOperator()` (`operator.ts`) returns it or `Registry Administrator`. It is used for:
- “Printed by” on screen, PDF and Excel;
- `audit_logs.actor` for every logged action (`log()` and the importer).

When real authentication is added, replace `getOperator()` with the session user and remove the cookie form — all call sites stay unchanged.

---

## 16. Application shell and side menu (`AppShell.tsx`)

- Fixed `h-dvh` sidebar (`w-64`) with three regions: header (logo + **Close menu** ✕), **scrollable navigation** (`overflow-y-auto`, `overscroll-contain`, thin scrollbar) with explicit **Scroll up / Scroll down** buttons (`scrollBy`, smooth), and a pinned footer with the operator box.
- **Open/close:** the ☰ button in the top bar toggles the menu on every screen size. On desktop the closed state slides the panel off-screen and the page content expands (`lg:pl-0`); the choice is remembered in `localStorage` through `useSyncExternalStore` (SSR-safe, no effect-driven state). On mobile it is an overlay drawer closed by ✕, the backdrop, link click or <kbd>Esc</kbd>.
- Accessibility: `aria-label`s, `aria-expanded`, `aria-controls`, `aria-current="page"`, focus rings.

---

## 17. Print policy (no screen printing)

Reports are printed **only from generated PDF (or Excel) files**. Browser screen printing is blocked: `globals.css` hides the whole page in `@media print` and shows an instruction to use the PDF button; there is no “Print” button and no `window.print()` call. Consequently what is printed always carries *Printed by*, *Print time* and *Page X of Y*.

---

## 18. Dependency and deprecation policy

Goal: no deprecated function, routine, configuration option or package at any step (development, build, install, runtime).

| Gate | Command | Expectation |
|---|---|---|
| Deprecated API usage in source (TypeScript `@deprecated` diagnostics 6385–6387, covers Next/React/Drizzle/Node/DOM typings) | `node scripts/check-deprecated.cjs` | “no deprecated API usage found” |
| Lint incl. React purity/hooks rules | `npm run lint` | 0 problems |
| Type check | `npm exec tsc -- --noEmit` | 0 errors |
| Production build | `npm run build` | no warnings |
| Known vulnerabilities | `npm audit` | 0 vulnerabilities |
| Deprecated packages | clean `npm ci`, grep `deprecated` | none |

Decisions taken to reach this state:
- `tsconfig.json`: removed `baseUrl` (deprecated in recent TypeScript); `paths` only.
- `drizzle-orm`/`drizzle-kit` upgraded to **1.0 RC** (stable 0.31 `drizzle-kit` depends on deprecated `@esbuild-kit/*`). Consequences: `drizzle.config.ts` instead of JSON; `drizzle({ client: pool })`.
- `npm audit fix` applied to the ESLint toolchain (cross-spawn, minimatch, typescript-eslint).
- React purity: no `Date.now()`/mutation during render (`CnicBadge`, `Donut`); persisted UI state via `useSyncExternalStore`.
- Excel/PDF libraries were chosen for being maintained and free of deprecated transitive dependencies (not `exceljs`, not npm `xlsx`).
- Re-run all gates after any dependency change. Because the RC line is pre-1.0-final, plan to move to the stable 1.0 release when published.

---

## 19. Known framework pitfalls

**Do not `.bind()` arguments into a server action that is passed to `useActionState`.** When such a form is submitted without client JavaScript (before hydration, JS disabled, or a crafted request), React’s `$$IS_SIGNATURE_EQUAL` check throws the still-pending bound-arguments promise forever and the Node process spins at 100 % CPU (observed with Next 16.4.6 / React 19.2.6, profiled in `app-page-turbo.runtime`). All forms therefore pass identifiers as hidden inputs (`id`, `voterId`, `constituencyId`, `listId`) and the actions read them from `FormData`. Plain `<form action={action.bind(null, id)}>` forms (no `useActionState`) are unaffected.
