# VoteRoll — Installation Guide

**Product:** VoteRoll — Constituency Voter Registry
**Stack:** Next.js 16 (App Router) · React 19 · PostgreSQL · Drizzle ORM · Tailwind CSS 4

This guide covers three installation targets:

1. [Production web server (Linux VPS + Nginx + HTTPS)](#1-web-production-deployment)
2. [Windows (workstation or Windows Server)](#2-windows-installation)
3. [Linux (Ubuntu/Debian — local or server)](#3-linux-installation)

A [Docker option](#4-docker-option), a [configuration reference](#5-configuration-reference), [upgrade & backup](#6-upgrade-and-backup) and [troubleshooting](#7-troubleshooting) follow.

---

## 0. Requirements (all platforms)

| Component  | Minimum                                   | Recommended            |
|------------|-------------------------------------------|------------------------|
| Node.js    | 20.9 LTS                                  | 22 LTS                 |
| npm        | 10                                        | bundled with Node      |
| PostgreSQL | 14                                        | 15 or 16               |
| RAM        | 2 GB                                      | 4 GB+                  |
| Disk       | 2 GB (+ space for photos/thumb images)    | SSD, 20 GB+            |
| Browser    | Current Chrome, Edge, Firefox, Safari     | Chrome/Edge (camera)   |

> **Reports (Excel & PDF)** are generated on the server — no Office, LibreOffice or PDF software needs to be installed on the server. Users open the PDF in the browser and print from the PDF viewer.

> **Camera capture** (face/thumb) uses the browser `getUserMedia` API. It only works on **HTTPS** or on `http://localhost`. A production server therefore **must** use HTTPS.

> **Security notice — read before going live.** The current release has **no user login**. Anyone who can reach the URL can view and change records. Until authentication is added, run the application only on a private network/VPN, or protect it with HTTP Basic Auth / IP allow-listing at the reverse proxy (an Nginx example is given below).

---

## 1. Web (production) deployment

Target: Ubuntu 22.04/24.04 server with a domain name (e.g. `voters.example.org`).

### 1.1 Prepare the server

```bash
sudo apt update && sudo apt -y upgrade
sudo apt -y install curl git build-essential nginx postgresql postgresql-contrib ufw
```

Install Node.js 22 LTS:

```bash
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
sudo apt -y install nodejs
node -v   # v22.x
```

Firewall:

```bash
sudo ufw allow OpenSSH
sudo ufw allow 'Nginx Full'
sudo ufw enable
```

### 1.2 Create the database

```bash
sudo -u postgres psql <<'SQL'
CREATE USER voteroll WITH PASSWORD 'CHANGE_ME_STRONG_PASSWORD';
CREATE DATABASE voteroll OWNER voteroll;
SQL
```

### 1.3 Deploy the application

```bash
sudo useradd -m -s /bin/bash voteroll || true
sudo mkdir -p /opt/voteroll && sudo chown voteroll:voteroll /opt/voteroll
sudo -u voteroll -i
cd /opt/voteroll
# Copy the project here (git clone <your-repo> . , or upload/unzip the source)
npm ci
```

Create `/opt/voteroll/.env`:

```env
DATABASE_URL=postgresql://voteroll:CHANGE_ME_STRONG_PASSWORD@127.0.0.1:5432/voteroll
NODE_ENV=production
# Optional integrations (see section 5)
# NADRA_API_URL=
# NADRA_API_KEY=
# BIOMETRIC_API_URL=
# BIOMETRIC_API_KEY=
```

`drizzle.config.ts` reads `DATABASE_URL` from the same `.env` file, so there is **only one place** to configure the database.

Create the tables and build:

```bash
npx drizzle-kit push        # creates all tables from src/db/schema.ts
npm run build
```

> On the **first page load** the app seeds sample data (8 constituencies, ~1,500 voters) if the `constituencies` table is empty. To start with an **empty production registry**, see [§6.3](#63-starting-with-an-empty-registry).

### 1.4 Run as a service (systemd)

Create `/etc/systemd/system/voteroll.service` (as root):

```ini
[Unit]
Description=VoteRoll voter registry
After=network.target postgresql.service

[Service]
Type=simple
User=voteroll
WorkingDirectory=/opt/voteroll
Environment=NODE_ENV=production
Environment=PORT=3000
ExecStart=/usr/bin/npm start -- -H 127.0.0.1 -p 3000
Restart=always
RestartSec=5

[Install]
WantedBy=multi-user.target
```

```bash
sudo systemctl daemon-reload
sudo systemctl enable --now voteroll
sudo systemctl status voteroll
curl http://127.0.0.1:3000/api/health      # {"ok":true}
```

### 1.5 Nginx reverse proxy + HTTPS

Create `/etc/nginx/sites-available/voteroll`:

```nginx
server {
    listen 80;
    server_name voters.example.org;

    client_max_body_size 8m;          # photo / thumb uploads (server limit is 6 MB)

    # Interim protection until app login exists (remove when auth is added):
    # auth_basic "Restricted";
    # auth_basic_user_file /etc/nginx/.htpasswd;
    # allow 203.0.113.0/24;  deny all;     # or IP allow-list

    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
    }
}
```

```bash
sudo ln -s /etc/nginx/sites-available/voteroll /etc/nginx/sites-enabled/
sudo nginx -t && sudo systemctl reload nginx

# Free TLS certificate
sudo apt -y install certbot python3-certbot-nginx
sudo certbot --nginx -d voters.example.org
```

To create the optional Basic Auth user: `sudo apt -y install apache2-utils && sudo htpasswd -c /etc/nginx/.htpasswd admin`.

Open `https://voters.example.org` — the dashboard should appear.

### 1.6 Managed platforms

The app is a standard Node.js server (`npm run build` → `npm start`) and works on any platform that offers Node 20.9+ and a PostgreSQL database (Render, Railway, Fly.io, AWS Elastic Beanstalk/ECS, Azure App Service, etc.):

1. Provision a managed PostgreSQL and copy its connection string into `DATABASE_URL`.
2. Run `npx drizzle-kit push` once (with `DATABASE_URL` set) from a shell or a release command.
3. Build command: `npm ci && npm run build` · Start command: `npm start`.
4. Set the platform’s body-size limit to ≥ 8 MB.

---

## 2. Windows installation

Tested for Windows 10/11 and Windows Server 2019+.

### 2.1 Install prerequisites

1. **Node.js 22 LTS** — download the Windows installer from <https://nodejs.org>, accept the defaults (include *npm*).
   Verify in *PowerShell*:
   ```powershell
   node -v
   npm -v
   ```
2. **PostgreSQL 15/16** — download from <https://www.postgresql.org/download/windows/> (EnterpriseDB installer).
   - Keep the default port **5432**.
   - Remember the password you set for the `postgres` superuser.
   - Keep *pgAdmin 4* and *Command Line Tools* ticked.
3. **Git** (optional) — <https://git-scm.com/download/win>.

### 2.2 Create the database

Open **SQL Shell (psql)** from the Start menu (press Enter for defaults, then enter the postgres password), and run:

```sql
CREATE USER voteroll WITH PASSWORD 'ChangeMe123!';
CREATE DATABASE voteroll OWNER voteroll;
\q
```

*(Alternative: use pgAdmin → Login/Group Roles → Create, then Databases → Create.)*

### 2.3 Install the application

Open **PowerShell**:

```powershell
cd C:\
mkdir voteroll
cd voteroll
# Copy/extract the project files here, or:  git clone <your-repo> .
npm ci
```

Create the file `C:\voteroll\.env` (Notepad; save as *All files*, name exactly `.env`):

```env
DATABASE_URL=postgresql://voteroll:ChangeMe123!@127.0.0.1:5432/voteroll
```

> If your password contains special characters (`@ : / # ?`), URL-encode them (e.g. `@` → `%40`).

Drizzle reads the same `.env` file (`drizzle.config.ts`) — nothing else to configure:

```powershell
npx drizzle-kit push
npm run build
npm start
```

Open <http://localhost:3000>. The first load creates the sample data (takes a few seconds).

### 2.4 Development mode (optional)

```powershell
npm run dev
```

### 2.5 Run automatically as a Windows service

**Option A — PM2**

```powershell
npm install -g pm2 pm2-windows-startup
pm2 start npm --name voteroll -- start
pm2 save
pm2-startup install
```

**Option B — NSSM (Non-Sucking Service Manager)**

1. Download NSSM from <https://nssm.cc> and extract it.
2. In an **Administrator** PowerShell:
   ```powershell
   nssm install VoteRoll "C:\Program Files\nodejs\npm.cmd" "start"
   nssm set VoteRoll AppDirectory C:\voteroll
   nssm set VoteRoll AppEnvironmentExtra NODE_ENV=production PORT=3000
   nssm set VoteRoll Start SERVICE_AUTO_START
   nssm start VoteRoll
   ```

### 2.6 Windows firewall / LAN access

To let other computers on the office network open the app:

```powershell
New-NetFirewallRule -DisplayName "VoteRoll 3000" -Direction Inbound -Protocol TCP -LocalPort 3000 -Action Allow
```

Users browse to `http://<server-ip>:3000`. Note that **camera capture requires HTTPS** when not on `localhost`; for multi-user Windows Server deployments place IIS (with the URL Rewrite + ARR modules) or Nginx for Windows in front and install a TLS certificate.

---

## 3. Linux installation

Ubuntu/Debian shown; for RHEL/Rocky/Fedora replace `apt` with `dnf` and install `postgresql-server` (then `postgresql-setup --initdb`).

```bash
# 1. Prerequisites
sudo apt update
sudo apt -y install curl git build-essential postgresql postgresql-contrib
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
sudo apt -y install nodejs

# 2. Database
sudo -u postgres psql -c "CREATE USER voteroll WITH PASSWORD 'ChangeMe123';"
sudo -u postgres psql -c "CREATE DATABASE voteroll OWNER voteroll;"

# 3. Application
mkdir -p ~/voteroll && cd ~/voteroll
# copy the project here (or: git clone <your-repo> .)
npm ci

cat > .env <<'EOF'
DATABASE_URL=postgresql://voteroll:ChangeMe123@127.0.0.1:5432/voteroll
EOF

npx drizzle-kit push
npm run build
npm start          # http://localhost:3000
```

For a permanent service, use the systemd unit and Nginx configuration from [§1.4–1.5](#14-run-as-a-service-systemd).

Development mode: `npm run dev`.

---

## 4. Docker option

`Dockerfile`:

```dockerfile
FROM node:22-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
# DATABASE_URL must exist at build time (no connection is made during build)
ARG DATABASE_URL=postgresql://voteroll:voteroll@db:5432/voteroll
ENV DATABASE_URL=$DATABASE_URL
RUN npm run build
ENV NODE_ENV=production
EXPOSE 3000
CMD ["sh", "-c", "npx drizzle-kit push --force && npm start"]
```

`docker-compose.yml`:

```yaml
services:
  db:
    image: postgres:16
    environment:
      POSTGRES_USER: voteroll
      POSTGRES_PASSWORD: voteroll
      POSTGRES_DB: voteroll
    volumes: [pgdata:/var/lib/postgresql/data]
  app:
    build: .
    depends_on: [db]
    environment:
      DATABASE_URL: postgresql://voteroll:voteroll@db:5432/voteroll
    ports: ["3000:3000"]
volumes:
  pgdata:
```

Then run `docker compose up -d --build`. `DATABASE_URL` is supplied through the compose environment; `drizzle.config.ts` picks it up when the container creates the tables.

---

## 5. Configuration reference

| Variable             | Required | Purpose |
|----------------------|----------|---------|
| `DATABASE_URL`       | Yes      | PostgreSQL connection string used by the app (`src/db/index.ts`). |
| `NADRA_API_URL`      | No       | Endpoint of your NADRA verification gateway. With `NADRA_API_KEY` it switches CNIC verification from *sandbox* to *live*. |
| `NADRA_API_KEY`      | No       | Bearer token for the NADRA gateway. |
| `BIOMETRIC_API_URL`  | No       | Face/thumb recognition engine endpoint. Enables the “Run recognition engine” button. |
| `BIOMETRIC_API_KEY`  | No       | Bearer token for the biometric engine. |
| `PORT`               | No       | HTTP port (default 3000). |
| `APP_TIMEZONE`       | No       | IANA time zone used for the **Print time** on reports (default `Asia/Karachi`, e.g. `Asia/Dubai`, `Europe/London`). |

Files:

| File                    | Notes |
|-------------------------|-------|
| `.env`                  | Runtime secrets. Never commit. |
| `drizzle.config.ts`     | Used **only** by `drizzle-kit` (schema push). Reads `DATABASE_URL` from `.env`. |
| `next.config.ts`        | Sets the server-action body limit to 6 MB (photo/thumb upload). |

---

## 6. Upgrade and backup

### 6.1 Backup (do this daily)

```bash
# Linux
pg_dump -U voteroll -h 127.0.0.1 -Fc voteroll > voteroll_$(date +%F).dump
```
```powershell
# Windows
& "C:\Program Files\PostgreSQL\16\bin\pg_dump.exe" -U voteroll -h 127.0.0.1 -Fc -f voteroll_backup.dump voteroll
```

Photographs and thumb impressions are stored **inside PostgreSQL** (`voter_media`), so a database backup is a complete backup. Protect backup files — they contain personal and biometric data.

Restore: `pg_restore -U voteroll -h 127.0.0.1 -d voteroll --clean --if-exists voteroll_YYYY-MM-DD.dump`

### 6.2 Upgrading the application

```bash
cd /opt/voteroll
# 1. backup first (6.1)
# 2. replace source files (git pull / upload)
npm ci
npx drizzle-kit push      # review the proposed changes — drop --force on upgrades
npm run build
sudo systemctl restart voteroll     # or: pm2 restart voteroll
```

### 6.3 Starting with an empty registry

The automatic sample-data seed runs when `constituencies` is empty. To launch with real data only:

1. Remove the call to `ensureSeed()` in `src/app/(app)/layout.tsx` and `src/lib/queries.ts` (or make `runSeed()` in `src/lib/seed.ts` return immediately), rebuild.
2. Create constituencies and polling stations in the UI, then register voters.

To wipe the sample data of an already-seeded installation:

```sql
TRUNCATE voter_media, family_members, voter_transfers, voters,
         polling_stations, constituencies, audit_logs RESTART IDENTITY CASCADE;
```
(and apply step 1 so it is not re-seeded).

---

## 7. Troubleshooting

| Symptom | Cause / fix |
|---------|-------------|
| `DATABASE_URL is required` on start/build | `.env` missing or not in the project root. |
| `ECONNREFUSED 127.0.0.1:5432` | PostgreSQL not running or wrong port (`systemctl status postgresql` / Windows *Services* → postgresql-x64-16). |
| `password authentication failed` | Wrong credentials; URL-encode special characters in the password. |
| `relation "voters" does not exist` | Schema not created — run `npx drizzle-kit push`. |
| `drizzle-kit push` connects to the wrong DB | It uses `DATABASE_URL` from `.env` (or the process environment) — check that value. |
| `Another next build process is already running` | A previous build is active; wait, or delete `.next/lock`. |
| Port 3000 in use | `PORT=3100 npm start` (Windows: `$env:PORT=3100; npm start`). |
| “Camera unavailable or permission denied” | Page not served over HTTPS/localhost, or browser permission blocked. Use *Upload file* as a fallback. |
| Photo upload fails with “Body exceeded” | Reverse-proxy limit too low — set `client_max_body_size 8m;` (Nginx). |
| Excel upload says “Only Excel .xlsx workbooks are supported” | Save the file as *Excel Workbook (.xlsx)* — `.xls` and `.csv` are not accepted. |
| PDF shows `?` instead of some characters | The PDF fonts are Latin-1; Urdu/Arabic text is replaced with `?` in PDF (Excel keeps full Unicode). |
| “Print time” shows the wrong zone | Set `APP_TIMEZONE` (IANA name) and restart the service. |
| Blank page after upgrade | Clear `.next` and rebuild: `rm -rf .next && npm run build`. |
| Health check | `GET /api/health` returns `{"ok":true}` when the DB is reachable. |

---

## 8. Post-install checklist

- [ ] HTTPS enabled and certificate auto-renewal verified
- [ ] Access restricted (VPN / IP allow-list / Basic Auth) until in-app login exists
- [ ] Strong database password; DB not exposed to the internet
- [ ] Daily encrypted off-site backups, restore tested
- [ ] `/api/health` monitored
- [ ] Sample data removed (if going live) and real constituencies/stations created
- [ ] NADRA / biometric credentials configured (if licensed) and tested

---

## 9. Dependency and deprecation policy

The project is kept free of deprecated APIs and deprecated packages. Verify at any time (from the project root):

```bash
node scripts/check-deprecated.cjs     # fails if source code uses any API tagged @deprecated
npm run lint                           # ESLint incl. React purity rules — must be clean
npm audit                              # must report 0 vulnerabilities
npm ci 2>&1 | grep -i deprecated       # must print nothing (no deprecated packages installed)
npm exec tsc -- --noEmit               # type check
npm run build                          # no warnings
```

Notes:

- Drizzle ORM and drizzle-kit are on the **1.0 release-candidate** line because the stable 0.31 `drizzle-kit` pulls in deprecated `@esbuild-kit/*` packages. The RC needs `drizzle.config.ts` (a JSON config is not supported) and the `drizzle({ client: pool })` form — both already applied.
- `tsconfig.json` does not use the deprecated `baseUrl`; the `@/*` alias is declared with `paths` only.
- Excel and PDF generation use maintained, dependency-light libraries (`fflate`, `jspdf`, `jspdf-autotable`, `read-excel-file`). Libraries with deprecated transitive dependencies (e.g. `exceljs`, the npm `xlsx` package) were deliberately **not** used.
- Re-run the checks after every `npm install`/upgrade and before each release.
