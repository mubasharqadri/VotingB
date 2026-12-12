# VoteRoll — Constituency Voter Registry

Voter registration and management organised by constituency: CNIC records, NADRA verification, face/thumb capture, family tree, vote transfer between constituencies, overseas and disability flags, turnout tracking, **13 reports plus voter-profile and station printouts in screen / Excel / A4 PDF (portrait & landscape)**, **Excel upload & download of lists**, and an audit log with operator names.

**Stack:** Next.js 16 · React 19 · PostgreSQL · Drizzle ORM · Tailwind CSS 4

## Quick start

```bash
npm ci
cp .env.example .env          # set DATABASE_URL (drizzle.config.ts reads the same file)
npx drizzle-kit push          # create tables
npm run build && npm start    # http://localhost:3000
```

Sample data is created automatically on first load.

## Quality gates (must all pass — no deprecated APIs or packages)

```bash
node scripts/check-deprecated.cjs   # no use of @deprecated APIs
npm run lint                         # 0 problems
npm exec tsc -- --noEmit             # 0 errors
npm run build                        # no warnings
npm audit                            # 0 vulnerabilities
```

## Documentation

| File | Contents |
|---|---|
| [docs/01-INSTALLATION.md](docs/01-INSTALLATION.md) | Web (Linux server + Nginx + HTTPS), Windows, Linux, Docker, configuration, backup, troubleshooting, dependency policy |
| [docs/02-TECHNICAL-DOCUMENTATION.md](docs/02-TECHNICAL-DOCUMENTATION.md) | Architecture, data model, routes, actions, validation, integrations, reporting engine, Excel import, side menu, print policy, deprecation policy, security, roadmap |
| [docs/03-USER-GUIDE-OPTIONS-AND-REPORTS.md](docs/03-USER-GUIDE-OPTIONS-AND-REPORTS.md) | Every screen, option, filter, report (screen/Excel/PDF), Excel upload & download |

> The current release has no login (the “operator” name is self-declared). Restrict network access before using real data.
