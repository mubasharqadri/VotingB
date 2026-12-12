# VoteRoll — User Guide: Options & Reports

For registry administrators, registration officers and verification officers.

> **Sample data:** a fresh installation contains illustrative sample data (8 constituencies, ~1,500 voters). Replace it with real data before use.

---

## 1. Navigating the system

### 1.1 The side menu

| Menu | What you do there |
|---|---|
| **Dashboard** | Live overview of registration, turnout, verification, alerts |
| **Voter Registry** | Search, filter, register, edit, verify and export voters |
| **Constituencies** | Manage constituencies and their polling stations |
| **Vote Transfers** | Register of voters moved between constituencies |
| **Reports** | 13 reports and lists — screen view, Excel and A4 PDF (portrait / landscape) |
| **Excel Upload/Download** | Download lists, fill templates, upload voters, constituencies, stations, family members |
| **Audit Log** | Who changed what, and when |

**Using the menu**

- **Close / open:** press **✕ Close menu** at the top of the menu, or the **☰** button in the top bar (works on every screen size). When the menu is closed the page uses the full width; press **☰** to bring it back. Your choice is remembered on that computer.
- **Scroll:** the menu list scrolls on its own (mouse wheel, touch, or scroll bar) so every option stays reachable on small screens; the **▲ ▼ Scroll** buttons at the bottom of the list move it up and down.
- **Phones and tablets:** the menu opens as a panel over the page; close it with ✕, by tapping outside it, by choosing an option, or with the **Esc** key.
- **Operator (Printed by):** the box at the bottom of the menu shows the name that is printed on reports and recorded in the audit log. Press **Change**, type your name, **Save**.

---

## 2. Dashboard

### 2.1 Key figures (top two rows)

| Card | Meaning |
|---|---|
| **Registered voters** | All voter records (any status). Shows registrations this month. |
| **Eligible (active)** | Voters with status *Active* and % of the roll. |
| **Overall turnout** | Ballots recorded ÷ eligible voters. |
| **Awaiting verification** | Voters whose status is *Pending verification*, and active voters with no polling station. |
| **NADRA verified** | % of voters whose CNIC passed verification. |
| **Biometrics enrolled** | % with both face photo and thumb impression (or verified). Also shows photos on file. |
| **Overseas voters** | Voters currently living abroad, with % of the roll. |
| **معذوری · Disability** | Voters with a disability (need assisted polling). |

### 2.2 Panels

- **Constituency breakdown** – registered, eligible and turnout bar for every constituency (green when turnout ≥ 65%). Click a name to open the constituency.
- **Voter status** – Active, Pending, Suspended, Removed, Deceased with counts and shares.
- **Gender distribution** – donut chart (female / male / other).
- **Age profile** – columns for 18-24, 25-34, 35-44, 45-54, 55-64, 65+.
- **Registration trend** – new registrations for the last 6 months.
- **Overseas voters by country** – top 6 countries; link to the filtered registry.
- **Registry alerts** – clickable counts: active voters with **expired CNIC**, **pending NADRA verification**, **deceased** voters, **transfers recorded**.
- **Recent registrations** and **Latest activity** (from the audit log).
- Buttons: **Export Excel** (entire registry) and **+ Register voter**.

---

## 3. Voter Registry

### 3.1 Searching and filtering

**Search box** finds by: name, father/husband name, **CNIC** (with or without dashes), voter number, family number, mobile number, business name, NTN.

| Filter | Options |
|---|---|
| Constituency | any constituency |
| Polling station | any station, or *Unassigned* |
| Status | Active, Pending verification, Suspended, Removed, Deceased |
| Gender | Male, Female, Other |
| Ballot | Has voted / Not yet voted |
| Residence | In Pakistan / Overseas |
| معذوری | Disability only |
| NADRA | Verified / Not verified / Failed |
| Biometrics | Enrolled-verified / Partial / Not enrolled / Mismatch |
| Sort by | Newest, Oldest, Name A–Z, Age (oldest first), CNIC expiry (soonest) |

Press **Apply filters**; **Reset** clears all. Results show 15 per page.

**Columns:** photo, name, gender, age, date of birth, *Overseas* and *معذور* tags · CNIC and voter no. · constituency · polling station · status · verification badges (NADRA, biometric, CNIC expired/expires soon) · ballot (Voted / Not yet / Not eligible).

**Report (screen / PDF)** opens the registry list report with exactly the current filters (screen view, A4 PDF, Excel). **Export Excel** downloads the filtered list as an Excel workbook (up to 50,000 rows) — see §6 and §8.

### 3.2 Registering a voter (+ Register voter)

The form has these sections (red * = required):

1. **Identity & CNIC** – first name*, last name*, father/husband name, **CNIC number*** (13 digits), **CNIC issue date***, **CNIC expiry date***, **date of birth*** (age is calculated automatically; minimum 18), gender*, **NTN**, family number, **photograph** (JPEG/PNG/WebP up to 2 MB).
2. **Contact & residence** – **mobile number** (0300-1234567 or international +…), email, **currently living: In Pakistan / Abroad**. If *Abroad*: **country*** and **city*** appear.
3. **Permanent address** – **Street #***, **House #***, area/city/district*.
4. **Current address** – tick *Same as permanent address*, or enter Street #, House #, area/city.
5. **Education & business** – education level, occupation, **business name**.
6. **معذوری – Disability** – tick if the voter has a disability; then choose the type* (Visual, Hearing, Physical/mobility, Speech, Intellectual, Multiple, Other) and note assistance required.
7. **Electoral assignment** – constituency*, polling station (only stations of that constituency), registration status*. If *Deceased* is chosen, **date of death*** is requested.

On saving, a unique **voter number** (e.g. `NA-46-001531`) is generated and you land on the profile. The system rejects: duplicate CNIC, age under 18, expiry date not after issue date, invalid mobile/email/NTN, stations from another constituency.

### 3.3 Voter profile

**Header:** photo, name, status, NADRA badge, CNIC expired/expires-soon badge, معذور badge, overseas badge (city, country), father name, CNIC, age, mobile, **member-since** date.

**Buttons:** *Edit record*, *Transfer constituency*, *Delete* (asks for confirmation).

**Cards**
- **Identity & CNIC** – CNIC number, issue and expiry dates, NTN, date of birth, age, gender, father/husband, email, mobile.
- **Addresses & residence** – permanent and current (Street #, House #, area), living in Pakistan/abroad (country, city), education, occupation, business name, disability type and assistance.
- **Family (CNIC family tree)** – table of family members (name, relation, CNIC, age, registry link or *Not registered* / *Under 18*); **voter members of this household** (other voters with the same family number, with photos); form **Add family member** (a matching CNIC links automatically to that voter).
- **Constituency transfer history** – every previous constituency with date, reason and remarks.
- **Record history** – latest audit entries for this voter.
- **Electoral assignment** – constituency, **member of constituency since**, polling station and address, ballot status, date of death (if deceased).
- **NADRA CNIC verification** – status, mode (*sandbox*/*live*), time and reference; **Verify / Re-verify with NADRA**.
- **Biometrics (face & thumb recognition)** – status; **Face photograph** and **Thumb impression** with *Use camera*, *Upload file*, *Replace*, *Remove*; **Mark verified / Mark mismatch** (officer decision) and **Run recognition engine** (when connected).
- **Ballot & status actions** – *Mark as voted / Undo*, change status (Active, Pending, Suspended, Removed), **Record death** (date + *Mark deceased*).

### 3.4 Editing a voter

Same form as registration. Notes:
- **Constituency is read-only**; use **Transfer →** to move the voter (keeps a transfer record).
- Changing CNIC, name, date of birth or CNIC dates **resets NADRA verification** to *Not verified*.
- Setting a non-active status clears the voter’s “voted” mark.

### 3.5 Statuses

| Status | Meaning | Can vote? |
|---|---|---|
| Active | Verified, eligible voter | Yes |
| Pending verification | Newly registered / awaiting checks | No |
| Suspended | Temporarily blocked (e.g. dispute) | No |
| Removed | Struck off the roll | No |
| Deceased | Death recorded with date | No |

### 3.6 NADRA CNIC verification

Press **Verify with NADRA** on the profile.
- **Verified** (green) / **Failed** (red) / **Error** (service unreachable – status unchanged).
- Badge *sandbox*: the system only checked CNIC format, dates (not expired, expiry after issue) and age 18+ — **no NADRA database was queried**. Badge *live*: result came from the connected NADRA gateway.
- Reference number and time are stored.

### 3.7 Face & thumb recognition workflow

1. Open the profile → **Biometrics** card.
2. **Face photograph:** *Use camera* → allow browser permission → *Capture*; or *Upload file*.
3. **Thumb impression:** capture/upload a scanner image or clear photo of the thumb print.
4. Status becomes **Partially enrolled** (one image) then **Enrolled** (both).
5. Compare with the NADRA record and press **Mark verified** or **Mark mismatch** — or **Run recognition engine** when an engine is connected.
6. Replacing an image resets the previous result to *Enrolled/Partial*.

The face photo is used as the voter’s avatar on the profile, in the registry list and in the household chips.

### 3.8 Transferring a vote (constituency change)

1. Profile → **Transfer constituency**.
2. Choose **new constituency***, optional **polling station** there, **reason*** (Relocation/change of residence, Marriage, Employment/business, Correction of registry error, Constituency re-delimitation, Other), **effective date***, remarks.
3. Press **Transfer vote**. The voter’s *member-since* date becomes the effective date, the voter number stays the same, and the move is added to the history, the **Vote Transfers** register, the audit log and the transfer in/out report.

Not allowed for **Removed** or **Deceased** voters, or voters who **already voted** in the current cycle.

### 3.9 Recording a death

On the profile → **Record death** → enter date of death → **Mark deceased**. The voter is removed from the eligible roll and any “voted” mark is cleared. To correct a mistake choose another status (e.g. Active) — the date of death is cleared.

### 3.10 Overseas voters

Set **Currently living: Abroad** and enter **country and city**. Filter *Residence → Overseas* in the registry; see counts on the dashboard and *Overseas voters* report.

### 3.11 Disability (معذوری)

Tick the disability box, choose the type and note assistance. Use the **معذوری** filter for planning accessible polling stations; counts appear on the dashboard and constituency page.

---

## 4. Constituencies

### 4.1 Constituency list
Cards with code, name, province/region, type (National / Provincial / Municipal), voters, stations, seats and turnout. **+ New constituency** opens a form (code*, name*, province*, type, seats).

### 4.2 Constituency page
- Buttons: **View voters** (filtered registry), **+ Register voter** (preselected), **Delete** (only if the constituency has no voters or transfers).
- Figures: registered, eligible, turnout, suspended/removed/deceased, **overseas voters**, **disability voters**, **transfers in / out**.
- **Polling stations** table: name, code, address, voters assigned, **capacity usage bar** (red if over capacity), voted count; click a station to see its voters; **Remove** un-assigns its voters.
- **Add polling station**: name, address, capacity — the code `<constituency>-PSnn` is generated automatically.
- **Demographics**: gender donut.

---

## 5. Vote Transfers register

Lists every transfer: effective date, voter (link), from constituency, to constituency, reason and remarks. Filter by a constituency (matches either *from* or *to*). 20 per page.

---

## 6. Reports

Open **Reports** in the menu. Every report is available in **three forms**:

| Form | Button | Use |
|---|---|---|
| **Screen view** | *Screen view* | Read on screen (first 500 rows) |
| **Excel** | *Excel* | Edit/analyse; ready to print from Excel with the same header, footer and page numbers |
| **PDF** | *PDF* | The official printable form — opens in a new tab; print from the PDF viewer |

### 6.1 Choosing the paper layout
Next to each report there is an **A4 page orientation** switch: **▯ Portrait** or **▭ Landscape**. Pick it **before** pressing *Excel* or *PDF*. Each report starts with a sensible default (wide lists default to landscape, summaries to portrait) and you can change it for any download. The switch is also on the screen view of each report.

### 6.2 What is printed on every page
- **Top of every page:** organisation name, **report title**, the criteria used (for filtered reports), **Printed by** (the operator name) and **Print time** (date, time and time zone). The column headings repeat on every page.
- **Bottom of every page:** report code, page layout, and **Page N of Total** — for example *Page 3 of 53*.
- The same Printed-by / Print-time header and *Page N of Total* footer are built into the Excel file’s print setup (File → Print): A4, chosen orientation, fit to one page wide, column headings repeated.

### 6.3 No screen printing
Printing the report from the browser window (Ctrl+P / the browser print command) is **disabled** — the browser shows a message instead. Always open the **PDF** (or the Excel file) and print from there, so that *Printed by*, *Print time* and *Page N of Total* are always on the paper.

### 6.4 Report catalogue

**Analytical reports**

| Report | Content / how to read it | Default layout |
|---|---|---|
| **Registry summary** | One-page key figures: registered, eligible, pending, turnout, NADRA verified, biometrics, overseas, disability, alerts | Portrait |
| **Turnout by constituency** | Registered, eligible, pending, polling stations, voted and turnout % per constituency + totals | Portrait |
| **Age distribution** | Voters per constituency × age group (18-24 … 65+) + totals | Portrait |
| **Gender & registry integrity** | Female / male / other, female %, suspended, removed, deceased per constituency | Portrait |
| **Education profile** | Voters per education level with share | Portrait |
| **Overseas voters** | Country, number of voters, cities | Portrait |
| **Vote transfers by constituency** | Votes transferred in, out and net per constituency | Portrait |

**Lists and registers**

| Report | Content | Default layout |
|---|---|---|
| **Voter registry list** | Voters with CNIC, contact, constituency, station, status, NADRA, ballot; **supports all registry filters** (search, constituency, station, status, gender, ballot, residence, disability, NADRA, biometrics, sort) | Landscape |
| **Constituency list** | Code, name, province, type, seats, voters, stations, turnout | Portrait |
| **Polling station list** | Station, constituency, address, capacity, assigned voters, ballots, utilisation | Landscape |
| **Family members list** | CNIC family tree entries and the registered voter each is linked to | Landscape |
| **Vote transfer register** | Every transfer: date, voter, from, to, reason | Landscape |
| **Audit log** | Latest 5,000 changes with operator and time | Landscape |

### 6.5 Single-record printouts
Because browser printing is disabled, individual records are printed as PDF too:

| Where | Buttons | Output |
|---|---|---|
| **Voter profile** page | **Profile PDF** / **Profile Excel** | A4 portrait record of one voter: **photograph**, name, voter no., CNIC and status block, then every section (identity, contact, addresses, background, disability, electoral assignment, NADRA and biometric status, family, household voter members, transfer history). Printed by, Print time and Page N of Total are included |
| **Constituency** page | **Voter report**, **Stations PDF**, **Stations Excel** | The voter registry report filtered to that constituency, and the polling-station list of that constituency (with capacity, assigned voters, ballots, utilisation) |

### 6.6 Size limits
| Form | Rows included |
|---|---|
| Screen view | first 500 (a notice shows the total) |
| PDF | up to 5,000 |
| Excel | up to 50,000 |

When a list is larger than the PDF limit, the PDF says so on the page — narrow the criteria (for example one constituency at a time) or use the Excel file for the complete list.

### 6.7 Characters in PDF
PDF uses a Latin character set. Names or addresses typed in **Urdu/Arabic script appear as “?” in the PDF**; they are kept correctly in Excel and on screen. (The label معذوری appears as “Disability” in PDF/Excel column titles.)

### 6.8 Ready-made lists with the voter registry report
Open **Reports → Voter registry list → Screen view**, set the filters, then press *Excel* or *PDF*. Examples:

| List | Filters |
|---|---|
| Voters with expired / expiring CNIC | Status = Active, Sort = *CNIC expiry (soonest)* |
| CNICs awaiting NADRA verification | NADRA = Not verified |
| NADRA failures to investigate | NADRA = Failed |
| Overseas voters of a constituency | Constituency + Residence = Overseas |
| Voters needing assisted polling | معذوری = Disability only (+ Polling station) |
| Voters without a polling station | Polling station = Unassigned, Status = Active |
| Voters who have not voted (turnout drive) | Status = Active, Ballot = Not yet voted |
| Biometric mismatches | Biometrics = Mismatch |
| Deceased voters | Status = Deceased |
| Household list | search the family number (e.g. `FAM-000123`) |

### 6.9 Reset turnout counters
At the bottom of the Reports page: administrative action (asks for confirmation) that clears all “voted” marks before a new election cycle.

---

## 7. Audit Log

Chronological record of changes: **time, action, entity, operator, description**. The *Operator* column shows the name that was set in the side menu when the change was made. Action types: *create, update, delete, status, turnout, transfer, verify, import, seed*. Filter by **All / Voters / Constituencies / Stations / System**; voter entries link to the profile. 25 entries per page. Examples: registration, edits (and “NADRA verification reset”), transfers, deaths, NADRA/biometric results, family changes, photo capture, turnout marks and resets, Excel uploads.

---

## 8. Excel upload & download (Data Exchange)

Open **Excel Upload / Download** in the menu. Four lists can be both **downloaded** and **uploaded**:

| List | What an upload does |
|---|---|
| **Voters** | Registers new voters; optionally updates existing ones (matched by **CNIC**) |
| **Constituencies** | Creates constituencies; optionally updates existing ones (matched by **Code**) |
| **Polling stations** | Creates stations inside existing constituencies; blank *Station Code* = numbered automatically |
| **Family members** | Adds family-tree entries to existing voters (matched by **Voter CNIC**) |

### 8.1 Download
- **Download current list (Excel)** — all records, with print setup (A4 landscape, header, page numbers).
- **Download upload template (Excel)** — headings only (columns marked **\*** are required) plus one sample row. **Delete the sample row** before uploading.

### 8.2 Upload — step by step
1. Download the *template* (new records) or the *current list* (to edit existing records).
2. Fill or change the rows. **Do not rename or remove the column headings**; extra columns are ignored.
3. Save as **Excel Workbook (.xlsx)** — `.xls` and `.csv` are not accepted.
4. On the page choose the file and one option:
   - **Reject the row (add new only)** — a row whose record already exists is rejected;
   - **Update it (add new and update)** — an existing record is updated.
5. Press **Upload**. The result shows *created · updated · rejected* and a table listing every rejected **Excel row number** with the reason.

**Rules**
- Valid rows are saved; rejected rows are **not** saved — correct them in the same file and upload again (use *Update* mode so rows already saved are not rejected).
- Up to **5,000 rows** and **5 MB** per upload. If something unexpected fails, nothing is saved.
- Dates can be real Excel dates, `2026-05-21`, or `21/05/2026`. CNIC with or without dashes. Mobile `0300-1234567`, `3001234567` or `+92 300 1234567`. Text values such as *Male*, *Pakistan*, *bachelor's* are accepted in any letter case.
- Updating a voter never changes the **constituency** — use **Transfer constituency** on the profile. Changing CNIC, name, date of birth or CNIC dates resets NADRA verification.
- Every upload is recorded in the **Audit Log** with your operator name.

### 8.3 Voter columns
Required (**\***): Constituency Code, First Name, Last Name, Gender, Date of Birth, CNIC, CNIC Issue Date, CNIC Expiry Date, Permanent Street #, Permanent House #, Permanent Address.
Optional: Father/Husband Name, NTN, Mobile, Email, Current Street #/House #/Address (leave all three blank = same as permanent), Residence (*pakistan* or *abroad/overseas*), Country Abroad and City Abroad (required if abroad), Education, Occupation, Business Name, Disability (Yes/No), Disability Type (required if Yes), Disability Note, Family No, Polling Station Code (must belong to the constituency), Status (default *pending*), Date of Death (required if *deceased*).

A downloaded voter file also contains *information-only* columns — Voter No, Age, NADRA Status, Biometric Status, Voted, Member Since, Registered At — which are ignored when uploading.

### 8.4 Other lists
| List | Required columns | Optional |
|---|---|---|
| Constituencies | Code, Name, Province / Region | Type (National / Provincial / Municipal, default National), Seats (1–50, default 1) |
| Polling stations | Constituency Code, Station Name | Station Code, Address, Capacity (50–100,000, default 1,000) |
| Family members | Voter CNIC, Member Name, Relation | Member CNIC (links automatically to a registered voter), Member Date of Birth |

Allowed *Relation*: Father, Mother, Husband, Wife, Son, Daughter, Brother, Sister, Grandfather, Grandmother, Other.

> Exports contain personal data. Share and store them securely.

---

## 9. Typical workflows

**New registration:** Register voter → open profile → capture face and thumb → *Verify with NADRA* → set status to **Active** → assign polling station.

**Person moved house to another constituency:** Profile → Transfer constituency → pick new constituency/station → reason + date → confirm.

**Voter died:** Profile → Record death → date → Mark deceased.

**Polling day:** open the voter (search by CNIC) → **Mark as voted**; watch turnout on the Dashboard/Reports.

**Bulk registration:** Excel Upload / Download → Voters → *Download upload template* → fill rows → save as .xlsx → *Upload* → fix any rejected rows → upload again with *Update*.

**Official printout:** Reports → choose the report → choose **Portrait** or **Landscape** → **PDF** → print from the PDF viewer (header shows Printed by, Print time; footer shows Page N of Total).

**Before a new election:** Reports → *Reset turnout counters*; review the *Registry alerts* (expired CNICs, unverified, deceased) and clean the roll.

---

## 10. Good-practice and limits

- Work over HTTPS; camera capture needs it.
- Set your name in the side menu (**Operator**) before printing — it appears as *Printed by* on every report and in the audit log. It is a typed name, not a login.
- Print reports from the PDF (or Excel) only; browser screen printing is disabled.
- Images: max 2 MB each; JPEG/PNG/WebP.
- NADRA “sandbox” is **not** an official verification. Use it for workflow testing only until live credentials are configured.
- Face/thumb results are **manual** until a recognition engine is connected.
- The current release has **no individual user accounts**; restrict access at network level and protect exports.

---

## 11. Glossary

| Term | Meaning |
|---|---|
| CNIC | Computerised National Identity Card number (13 digits) |
| NADRA | National Database and Registration Authority |
| NTN | National Tax Number |
| Constituency | Electoral area (National / Provincial / Municipal) |
| Polling station | Place where voters of a constituency cast votes |
| Member since | Date the voter joined the current constituency |
| معذوری | Disability (voter needing special assistance) |
| Overseas voter | Voter currently living outside Pakistan |
| Eligible voter | Voter with status *Active* |
| Turnout | Ballots recorded ÷ eligible voters |
| Operator | The name shown as *Printed by* on reports and recorded in the audit log |
| Template | An Excel file with the correct column headings used to upload new records |
| Orientation | A4 paper layout of a report: portrait (upright) or landscape (sideways) |
