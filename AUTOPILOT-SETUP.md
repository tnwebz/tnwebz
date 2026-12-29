# TNWebz SEO Autopilot — Setup & Operations Guide

## Overview
TNWebz SEO Autopilot (`automation/`) is a standalone Node.js + TypeScript automation engine (`node --no-warnings --experimental-strip-types`, Node `v22.23.3`) backed by built-in `node:sqlite`. It runs independently of Antigravity, VS Code, browser sessions, and the Next.js dev server.

By default, production activation is **disabled** (`AUTOPILOT_ENABLED=false`, `AUTOPILOT_AUTO_DEPLOY=false`) until Phase 12.3.

## Storage Locations
- **SQLite Database:** `%LOCALAPPDATA%\TNWebz\autopilot\autopilot.db` (outside Git and `public/`)
- **Logs:** `%LOCALAPPDATA%\TNWebz\autopilot\logs\`
- **Backups:** `%LOCALAPPDATA%\TNWebz\autopilot\backups\` (with `PRAGMA integrity_check` verification)
- **Execution Lock:** `%LOCALAPPDATA%\TNWebz\autopilot\autopilot.lock`
- **Reports:** `reports/autopilot/<YYYY-MM-DD>/<runId>/` (gitignored)

## Configuration (`.env.autopilot`)
Copy `.env.autopilot.example` to `.env.autopilot` (gitignored) and configure optional credentials:
- `AUTOPILOT_ENABLED=false` (set `true` only when ready for scheduled runs)
- `AUTOPILOT_MODE=monitor` (`monitor` | `assisted` | `safe_auto`)
- `AUTOPILOT_INTERVAL_HOURS=72`
- `AUTOPILOT_AUTO_REPAIR=false`
- `AUTOPILOT_AUTO_DEPLOY=false`
- `AUTOPILOT_INDEXNOW_SUBMIT=false`
- `GOOGLE_SERVICE_ACCOUNT_KEY_PATH` (JSON key path for GSC & GA4)
- `GSC_PROPERTY_URL` (e.g., `sc-domain:tnwebz.com` or `https://tnwebz.com/`)
- `GA4_PROPERTY_ID`
- `BING_API_KEY`
- `INDEXNOW_KEY`
- `PSI_API_KEY`

> Never place secrets in `NEXT_PUBLIC_*` variables or commit `.env.autopilot` / service account JSON files.

## NPM Commands
- `npm run autopilot:setup` — Initialize SQLite DB, run migrations, seed historical GSC baseline (`11` clicks, `150` impressions, `7.33%` CTR, `9.0` avg position), and verify integrity.
- `npm run autopilot:doctor` — Inspect Node version, SQLite integrity, paths, and integration status.
- `npm run autopilot:status` — Show latest run summary, open issue counts, and 72-hour due state.
- `npm run autopilot:dry-run` — Execute a full crawl, audit, and report cycle without external submissions or code edits (supports `-- --url http://127.0.0.1:3015` for local testing).
- `npm run autopilot:run` — Execute a standard autopilot cycle according to configured mode.
- `npm run autopilot:enable` / `npm run autopilot:disable` — Toggle scheduled execution in DB settings.
- `npm run autopilot:pause` / `npm run autopilot:resume` — Pause or resume scheduled execution.
- `npm run autopilot:backup` — Create and integrity-check a SQLite backup.
- `npm run autopilot:logs` — Print the latest execution log.
- `npm run autopilot:report` — Print the latest `summary.md` report.
- `npm run autopilot:test` — Run the `node --test` suite (`automation/tests/autopilot.test.ts`).

## Windows Task Scheduler (Current User)
PowerShell scripts in `automation/scheduler/` manage the `"TNWebz SEO Autopilot"` task without storing plaintext Windows passwords:
- **Install:** `powershell -ExecutionPolicy Bypass -File automation\scheduler\install-scheduler.ps1`
- **Status:** `powershell -ExecutionPolicy Bypass -File automation\scheduler\status-scheduler.ps1`
- **Pause / Resume:** `pause-scheduler.ps1` / `resume-scheduler.ps1`
- **Repair:** `repair-scheduler.ps1`
- **Remove:** `remove-scheduler.ps1`

The task runs `automation/cli.ts due-check` at logon and every 60 minutes with `StartWhenAvailable`, exiting immediately when 72 hours have not elapsed or when `enabled=false` / `paused=true`.
