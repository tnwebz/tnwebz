# TNWebz SEO Autopilot — Owner Manual

## 1. Operating Modes
- **`monitor` (Default):** Collects data, detects issues, evaluates AEO/GEO/local/keyword intelligence, and generates reports. Never edits files or deploys.
- **`assisted`:** Generates validated repair proposals, content drafts, and internal link suggestions for owner review in `/admin/seo` before any publication.
- **`safe_auto`:** Applies allowlisted deterministic fixes in an isolated Git worktree, runs `typecheck`/`build`/SEO audit, and deploys only when `AUTOPILOT_AUTO_DEPLOY=true` is explicitly enabled.

## 2. Private Admin Dashboard (`/admin/seo`)
1. Triple-click the red **Z** logo in the navbar and enter your admin password to unlock Admin Mode.
2. Click **SEO Autopilot** in the navbar (or visit `/admin/seo`).
3. Enter your server `AUTOPILOT_ADMIN_SECRET` (or `REVALIDATE_SECRET`) to load synchronized reports or queue predefined commands (`RUN_FULL_CYCLE`, `PAUSE_AUTOPILOT`, `RESUME_AUTOPILOT`, `EMERGENCY_STOP`).
4. `/admin/seo` is excluded from `sitemap.xml`, blocked in `robots.txt` (`Disallow: /admin/`), and marked `noindex, nofollow`.

## 3. Daily / 72-Hour Commands
- `npm run autopilot:setup` — Initialize DB, verify prerequisites, and check scheduler scripts.
- `npm run autopilot:doctor` — Verify Node.js, SQLite integrity, paths, and integration status.
- `npm run autopilot:status` — Inspect last run, open issues, and next due timestamp.
- `npm run autopilot:schedule` — Inspect all 6 hybrid task groups (`24h`, `48h`, `72h`, `7d`, `14d`, `28d`) and their IST schedules.
- `npm run autopilot:due-check` / `npm run autopilot:run-due` — Check or execute only overdue task groups (supports `-- --now <ISO_TIMESTAMP> --dry-run`).
- `npm run autopilot:dry-run` — Run full crawl, intelligence suite, and report generation without external writes.
- `npm run autopilot:run` — Execute a standard cycle.
- `npm run autopilot:sync` — Incrementally sync latest run summary to Firestore.
- `npm run autopilot:enable` / `autopilot:disable` — Enable or disable scheduled execution.
- `npm run autopilot:pause` / `autopilot:resume` — Temporarily pause or resume scheduled execution.
- `npm run autopilot:backup` — Create and integrity-check a SQLite backup.
- `npm run autopilot:logs` / `autopilot:report` — View latest logs or `summary.md`.
- `npm run autopilot:test` — Run all automated test suites.

## 4. Windows Task Scheduler
- **Install:** `powershell -ExecutionPolicy Bypass -File automation\scheduler\install-scheduler.ps1`
- **Status / Pause / Resume / Repair / Remove:** `status-scheduler.ps1`, `pause-scheduler.ps1`, `resume-scheduler.ps1`, `repair-scheduler.ps1`, `remove-scheduler.ps1`
- Runs `due-check` at user logon and every 30 minutes without storing plaintext Windows passwords; executes only overdue task groups (`24h` technical, `48h` search, `72h` hybrid AI, `7d` audit, `14d` competitor, `28d` strategic) and coalesces missed intervals into one catch-up run.

## 5. Backup & Rollback
- SQLite backups are stored in `%LOCALAPPDATA%\TNWebz\autopilot\backups\` and verified with `PRAGMA integrity_check`.
- Automated deployments record the previous good Git commit, verify production health (`/`, `/services/website-development`, `/pricing`, `/contact`, `/sitemap.xml`, `/robots.txt`), and limit automatic rollbacks to 2 per 24 hours to prevent rollback loops.
