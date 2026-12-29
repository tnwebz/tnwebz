import { copyFileSync, mkdirSync, readdirSync, statSync, unlinkSync } from "node:fs";
import { dirname, join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { runMigrations } from "./migrations.ts";

export class AutopilotDatabase {
  readonly db: DatabaseSync;
  readonly dbPath: string;

  constructor(dbPath: string) {
    this.dbPath = dbPath;
    if (dbPath !== ":memory:") {
      mkdirSync(dirname(dbPath), { recursive: true });
    }
    this.db = new DatabaseSync(dbPath);
    this.db.exec("PRAGMA journal_mode = WAL;");
    this.db.exec("PRAGMA busy_timeout = 5000;");
    this.db.exec("PRAGMA foreign_keys = ON;");
    runMigrations(this.db);
  }

  transaction<T>(fn: () => T): T {
    this.db.exec("BEGIN");
    try {
      const result = fn();
      this.db.exec("COMMIT");
      return result;
    } catch (err) {
      this.db.exec("ROLLBACK");
      throw err;
    }
  }

  ensureWebsite(siteId: string, siteUrl: string, name: string): void {
    const now = new Date().toISOString();
    this.db
      .prepare(
        `INSERT INTO websites (site_id, site_url, name, active, created_at, updated_at)
         VALUES (?, ?, ?, 1, ?, ?)
         ON CONFLICT(site_id) DO UPDATE SET site_url = excluded.site_url, updated_at = excluded.updated_at`
      )
      .run(siteId, siteUrl, name, now, now);
  }

  seedHistoricalBaseline(siteId: string): void {
    const existing = this.db
      .prepare("SELECT COUNT(*) as c FROM search_performance WHERE site_id = ? AND is_baseline = 1")
      .get(siteId) as { c: number };
    if (existing.c > 0) return;

    this.db
      .prepare(
        `INSERT INTO search_performance
         (run_id, site_id, source, window_label, date_start, date_end, clicks, impressions, ctr, avg_position, is_baseline, recorded_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)`
      )
      .run(
        "historical-owner-baseline",
        siteId,
        "google_search_console_historical_owner_supplied",
        "historical_90d_baseline",
        "2026-08-31",
        "2026-11-29",
        11,
        150,
        7.33,
        9.0,
        "2026-11-29T00:00:00.000Z"
      );
  }

  reclassifyPreDeploymentBaseline(siteId: string): void {
    this.db
      .prepare(
        `UPDATE search_performance
         SET run_id = 'pre-deployment-baseline',
             source = 'google_search_console_api_pre_deployment_baseline',
             window_label = 'pre_deployment_28d_baseline'
         WHERE site_id = ?
           AND window_label = 'post_deployment_28d_baseline'
           AND date_end <= '2026-12-26'`
      )
      .run(siteId);
  }

  recordPreDeploymentBaseline(
    siteId: string,
    dateStart: string,
    dateEnd: string,
    clicks: number,
    impressions: number,
    ctr: number,
    avgPosition: number
  ): void {
    this.reclassifyPreDeploymentBaseline(siteId);
    const existing = this.db
      .prepare(
        "SELECT COUNT(*) as c FROM search_performance WHERE site_id = ? AND window_label = 'pre_deployment_28d_baseline' AND is_baseline = 1"
      )
      .get(siteId) as { c: number };
    if (existing.c > 0) return;

    this.db
      .prepare(
        `INSERT INTO search_performance
         (run_id, site_id, source, window_label, date_start, date_end, clicks, impressions, ctr, avg_position, is_baseline, recorded_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)`
      )
      .run(
        "pre-deployment-baseline",
        siteId,
        "google_search_console_api_pre_deployment_baseline",
        "pre_deployment_28d_baseline",
        dateStart,
        dateEnd,
        clicks,
        impressions,
        ctr,
        avgPosition,
        new Date().toISOString()
      );
  }

  recordPostDeploymentBaseline(
    siteId: string,
    dateStart: string,
    dateEnd: string,
    clicks: number,
    impressions: number,
    ctr: number,
    avgPosition: number
  ): void {
    if (dateEnd <= "2026-12-26") {
      this.recordPreDeploymentBaseline(
        siteId,
        dateStart,
        dateEnd,
        clicks,
        impressions,
        ctr,
        avgPosition
      );
      return;
    }
    const existing = this.db
      .prepare(
        "SELECT COUNT(*) as c FROM search_performance WHERE site_id = ? AND window_label = 'post_deployment_28d_baseline' AND is_baseline = 1"
      )
      .get(siteId) as { c: number };
    if (existing.c > 0) return;

    this.db
      .prepare(
        `INSERT INTO search_performance
         (run_id, site_id, source, window_label, date_start, date_end, clicks, impressions, ctr, avg_position, is_baseline, recorded_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)`
      )
      .run(
        "post-deployment-baseline",
        siteId,
        "google_search_console_api_aggregate",
        "post_deployment_28d_baseline",
        dateStart,
        dateEnd,
        clicks,
        impressions,
        ctr,
        avgPosition,
        new Date().toISOString()
      );
  }

  checkIntegrity(): boolean {
    const row = this.db.prepare("PRAGMA integrity_check;").get() as { integrity_check: string };
    return row?.integrity_check === "ok";
  }

  backup(backupsDir: string, retentionCount = 10): { backupPath: string; integrityOk: boolean } {
    if (this.dbPath === ":memory:") {
      throw new Error("Cannot file-backup an in-memory SQLite database.");
    }
    mkdirSync(backupsDir, { recursive: true });
    this.db.exec("PRAGMA wal_checkpoint(TRUNCATE);");
    const stamp = new Date().toISOString().replace(/[:.]/g, "-");
    const backupPath = join(backupsDir, `autopilot-${stamp}.db`);
    copyFileSync(this.dbPath, backupPath);

    // Verify backup integrity
    const verifyDb = new DatabaseSync(backupPath);
    let integrityOk = false;
    try {
      const res = verifyDb.prepare("PRAGMA integrity_check;").get() as { integrity_check: string };
      integrityOk = res?.integrity_check === "ok";
    } finally {
      verifyDb.close();
    }

    // Rotate old backups
    const files = readdirSync(backupsDir)
      .filter((f) => f.startsWith("autopilot-") && f.endsWith(".db"))
      .map((f) => ({ name: f, full: join(backupsDir, f), mtime: statSync(join(backupsDir, f)).mtimeMs }))
      .sort((a, b) => b.mtime - a.mtime);

    for (const old of files.slice(retentionCount)) {
      unlinkSync(old.full);
    }

    return { backupPath, integrityOk };
  }

  pruneOldHistory(retentionDays: number): void {
    const cutoff = new Date(Date.now() - retentionDays * 86400 * 1000).toISOString();
    this.db.prepare("DELETE FROM automation_logs WHERE created_at < ?").run(cutoff);
    this.db.prepare("DELETE FROM api_usage WHERE recorded_at < ?").run(cutoff);
    this.db.prepare("DELETE FROM ai_cache WHERE expires_at < ?").run(new Date().toISOString());
  }

  getDbSizeBytes(): number {
    if (this.dbPath === ":memory:") return 0;
    try {
      return statSync(this.dbPath).size;
    } catch {
      return 0;
    }
  }

  close(): void {
    this.db.close();
  }
}
