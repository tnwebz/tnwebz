import type { DatabaseSync } from "node:sqlite";

export interface Migration {
  version: number;
  name: string;
  sql: string;
}

export const MIGRATIONS: Migration[] = [
  {
    version: 1,
    name: "initial_autopilot_schema",
    sql: `
      CREATE TABLE IF NOT EXISTS websites (
        site_id TEXT PRIMARY KEY,
        site_url TEXT NOT NULL,
        name TEXT NOT NULL,
        active INTEGER NOT NULL DEFAULT 1,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS automation_settings (
        site_id TEXT NOT NULL,
        key TEXT NOT NULL,
        value TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        PRIMARY KEY (site_id, key),
        FOREIGN KEY (site_id) REFERENCES websites(site_id) ON DELETE CASCADE
      );

      CREATE TABLE IF NOT EXISTS configuration_versions (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        site_id TEXT NOT NULL,
        config_hash TEXT NOT NULL,
        config_json TEXT NOT NULL,
        created_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS execution_runs (
        run_id TEXT PRIMARY KEY,
        site_id TEXT NOT NULL,
        trigger_source TEXT NOT NULL,
        mode TEXT NOT NULL,
        dry_run INTEGER NOT NULL DEFAULT 0,
        status TEXT NOT NULL,
        started_at TEXT NOT NULL,
        finished_at TEXT,
        pages_discovered INTEGER NOT NULL DEFAULT 0,
        pages_audited INTEGER NOT NULL DEFAULT 0,
        issues_found INTEGER NOT NULL DEFAULT 0,
        error_summary TEXT
      );
      CREATE INDEX IF NOT EXISTS idx_runs_site_started ON execution_runs(site_id, started_at DESC);

      CREATE TABLE IF NOT EXISTS job_status (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        run_id TEXT NOT NULL,
        site_id TEXT NOT NULL,
        job_name TEXT NOT NULL,
        status TEXT NOT NULL,
        attempt INTEGER NOT NULL DEFAULT 1,
        started_at TEXT,
        finished_at TEXT,
        duration_ms INTEGER,
        error_message TEXT,
        UNIQUE(run_id, job_name)
      );

      CREATE TABLE IF NOT EXISTS scheduled_jobs (
        site_id TEXT NOT NULL,
        job_name TEXT NOT NULL,
        interval_hours INTEGER NOT NULL DEFAULT 72,
        last_success_at TEXT,
        next_due_at TEXT,
        paused INTEGER NOT NULL DEFAULT 0,
        PRIMARY KEY (site_id, job_name)
      );

      CREATE TABLE IF NOT EXISTS page_inventory (
        site_id TEXT NOT NULL,
        url TEXT NOT NULL,
        path TEXT NOT NULL,
        in_sitemap INTEGER NOT NULL DEFAULT 0,
        priority_group TEXT NOT NULL DEFAULT 'P4',
        last_status INTEGER,
        first_seen_at TEXT NOT NULL,
        last_seen_at TEXT NOT NULL,
        removed_at TEXT,
        PRIMARY KEY (site_id, url)
      );

      CREATE TABLE IF NOT EXISTS page_snapshots (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        run_id TEXT NOT NULL,
        site_id TEXT NOT NULL,
        url TEXT NOT NULL,
        status INTEGER NOT NULL,
        response_time_ms INTEGER NOT NULL,
        canonical_url TEXT,
        title TEXT,
        meta_description TEXT,
        h1_count INTEGER NOT NULL DEFAULT 0,
        content_length INTEGER NOT NULL DEFAULT 0,
        content_fingerprint TEXT NOT NULL,
        metadata_fingerprint TEXT NOT NULL,
        links_fingerprint TEXT NOT NULL,
        schema_fingerprint TEXT NOT NULL,
        indexable INTEGER NOT NULL DEFAULT 1,
        click_depth INTEGER,
        captured_at TEXT NOT NULL,
        UNIQUE(run_id, url)
      );
      CREATE INDEX IF NOT EXISTS idx_snapshots_site_url ON page_snapshots(site_id, url, captured_at DESC);

      CREATE TABLE IF NOT EXISTS website_changes (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        run_id TEXT NOT NULL,
        site_id TEXT NOT NULL,
        url TEXT NOT NULL,
        change_type TEXT NOT NULL,
        details TEXT,
        detected_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS seo_issues (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        site_id TEXT NOT NULL,
        rule_id TEXT NOT NULL,
        url TEXT NOT NULL,
        severity TEXT NOT NULL,
        title TEXT NOT NULL,
        description TEXT NOT NULL,
        evidence TEXT,
        status TEXT NOT NULL,
        confirmation_count INTEGER NOT NULL DEFAULT 1,
        first_detected_at TEXT NOT NULL,
        last_detected_at TEXT NOT NULL,
        resolved_at TEXT,
        UNIQUE(site_id, rule_id, url)
      );
      CREATE INDEX IF NOT EXISTS idx_issues_site_status ON seo_issues(site_id, status, severity);

      CREATE TABLE IF NOT EXISTS seo_repairs (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        run_id TEXT NOT NULL,
        site_id TEXT NOT NULL,
        rule_id TEXT NOT NULL,
        url TEXT NOT NULL,
        target_file TEXT NOT NULL,
        risk_classification TEXT NOT NULL,
        status TEXT NOT NULL,
        patch_preview TEXT,
        rollback_instructions TEXT,
        created_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS indexing_history (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        run_id TEXT NOT NULL,
        site_id TEXT NOT NULL,
        url TEXT NOT NULL,
        priority_group TEXT NOT NULL,
        verdict TEXT NOT NULL,
        coverage_state TEXT,
        google_canonical TEXT,
        user_canonical TEXT,
        last_crawl_time TEXT,
        checked_at TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_indexing_site_url ON indexing_history(site_id, url, checked_at DESC);

      CREATE TABLE IF NOT EXISTS search_performance (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        run_id TEXT NOT NULL,
        site_id TEXT NOT NULL,
        source TEXT NOT NULL,
        window_label TEXT NOT NULL,
        date_start TEXT NOT NULL,
        date_end TEXT NOT NULL,
        clicks INTEGER,
        impressions INTEGER,
        ctr REAL,
        avg_position REAL,
        is_baseline INTEGER NOT NULL DEFAULT 0,
        recorded_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS keyword_history (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        run_id TEXT NOT NULL,
        site_id TEXT NOT NULL,
        source TEXT NOT NULL,
        window_label TEXT NOT NULL,
        query TEXT NOT NULL,
        page_url TEXT,
        clicks INTEGER,
        impressions INTEGER,
        ctr REAL,
        position REAL,
        recorded_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS page_performance (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        run_id TEXT NOT NULL,
        site_id TEXT NOT NULL,
        url TEXT NOT NULL,
        strategy TEXT NOT NULL,
        source TEXT NOT NULL,
        lcp_ms REAL,
        cls REAL,
        tbt_ms REAL,
        fcp_ms REAL,
        speed_index_ms REAL,
        accessibility_score REAL,
        js_transfer_kb REAL,
        recorded_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS analytics_metrics (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        run_id TEXT NOT NULL,
        site_id TEXT NOT NULL,
        window_label TEXT NOT NULL,
        active_users INTEGER,
        sessions INTEGER,
        organic_sessions INTEGER,
        engagement_rate REAL,
        avg_engagement_sec REAL,
        recorded_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS conversion_metrics (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        run_id TEXT NOT NULL,
        site_id TEXT NOT NULL,
        window_label TEXT NOT NULL,
        event_name TEXT NOT NULL,
        event_count INTEGER NOT NULL DEFAULT 0,
        recorded_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS structured_data_checks (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        run_id TEXT NOT NULL,
        site_id TEXT NOT NULL,
        url TEXT NOT NULL,
        schema_types TEXT NOT NULL,
        node_count INTEGER NOT NULL DEFAULT 0,
        valid INTEGER NOT NULL DEFAULT 1,
        faq_mismatch INTEGER NOT NULL DEFAULT 0,
        checked_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS internal_links (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        run_id TEXT NOT NULL,
        site_id TEXT NOT NULL,
        source_url TEXT NOT NULL,
        target_url TEXT NOT NULL,
        is_broken INTEGER NOT NULL DEFAULT 0
      );

      CREATE TABLE IF NOT EXISTS external_links (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        run_id TEXT NOT NULL,
        site_id TEXT NOT NULL,
        source_url TEXT NOT NULL,
        target_url TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS indexnow_submissions (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        run_id TEXT NOT NULL,
        site_id TEXT NOT NULL,
        url TEXT NOT NULL,
        content_fingerprint TEXT NOT NULL,
        dry_run INTEGER NOT NULL DEFAULT 1,
        http_status INTEGER,
        status TEXT NOT NULL,
        submitted_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS api_usage (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        run_id TEXT NOT NULL,
        site_id TEXT NOT NULL,
        provider TEXT NOT NULL,
        endpoint TEXT NOT NULL,
        status_code INTEGER,
        recorded_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS automation_logs (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        run_id TEXT NOT NULL,
        site_id TEXT NOT NULL,
        level TEXT NOT NULL,
        message TEXT NOT NULL,
        created_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS notifications (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        run_id TEXT NOT NULL,
        site_id TEXT NOT NULL,
        severity TEXT NOT NULL,
        title TEXT NOT NULL,
        body TEXT NOT NULL,
        acknowledged INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL
      );
    `,
  },
  {
    version: 2,
    name: "phase_12_2_intelligence_schema",
    sql: `
      CREATE TABLE IF NOT EXISTS keyword_opportunities (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        run_id TEXT NOT NULL,
        site_id TEXT NOT NULL,
        query TEXT NOT NULL,
        landing_page TEXT,
        clicks INTEGER NOT NULL DEFAULT 0,
        impressions INTEGER NOT NULL DEFAULT 0,
        ctr REAL NOT NULL DEFAULT 0,
        position REAL NOT NULL DEFAULT 0,
        position_delta REAL,
        ctr_delta REAL,
        category TEXT NOT NULL,
        opportunity_score INTEGER NOT NULL DEFAULT 0,
        confidence TEXT NOT NULL,
        score_breakdown_json TEXT,
        is_geographic INTEGER NOT NULL DEFAULT 0,
        detected_location TEXT,
        recorded_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS query_clusters (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        site_id TEXT NOT NULL,
        cluster_name TEXT NOT NULL,
        primary_url TEXT NOT NULL,
        queries_json TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        UNIQUE(site_id, cluster_name)
      );

      CREATE TABLE IF NOT EXISTS cannibalization_findings (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        run_id TEXT NOT NULL,
        site_id TEXT NOT NULL,
        query_or_topic TEXT NOT NULL,
        competing_urls_json TEXT NOT NULL,
        overlap_type TEXT NOT NULL,
        severity TEXT NOT NULL,
        similarity_score REAL NOT NULL DEFAULT 0,
        legitimate_multi INTEGER NOT NULL DEFAULT 0,
        recommendation TEXT NOT NULL,
        detected_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS location_performance (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        run_id TEXT NOT NULL,
        site_id TEXT NOT NULL,
        url TEXT NOT NULL,
        slug TEXT NOT NULL,
        city_name TEXT NOT NULL,
        is_priority_market INTEGER NOT NULL DEFAULT 0,
        impressions INTEGER,
        clicks INTEGER,
        avg_position REAL,
        indexing_status TEXT NOT NULL,
        content_completeness_score INTEGER NOT NULL DEFAULT 0,
        has_service_links INTEGER NOT NULL DEFAULT 0,
        has_portfolio_evidence INTEGER NOT NULL DEFAULT 0,
        has_faq_coverage INTEGER NOT NULL DEFAULT 0,
        has_unsupported_address_claim INTEGER NOT NULL DEFAULT 0,
        recommendation TEXT,
        recorded_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS competitor_snapshots (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        run_id TEXT NOT NULL,
        site_id TEXT NOT NULL,
        competitor_name TEXT NOT NULL,
        competitor_url TEXT NOT NULL,
        category TEXT NOT NULL,
        status_code INTEGER,
        title TEXT,
        topics_json TEXT,
        gaps_json TEXT,
        captured_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS aeo_questions (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        run_id TEXT NOT NULL,
        site_id TEXT NOT NULL,
        question TEXT NOT NULL,
        category TEXT NOT NULL,
        target_url TEXT NOT NULL,
        has_direct_answer INTEGER NOT NULL DEFAULT 0,
        has_question_heading INTEGER NOT NULL DEFAULT 0,
        has_schema_match INTEGER NOT NULL DEFAULT 0,
        issue_type TEXT NOT NULL,
        suggestion TEXT,
        checked_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS geo_observations (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        run_id TEXT NOT NULL,
        site_id TEXT NOT NULL,
        question TEXT NOT NULL,
        provider TEXT NOT NULL,
        model_or_surface TEXT NOT NULL,
        search_grounded INTEGER NOT NULL DEFAULT 0,
        tnwebz_mentioned INTEGER NOT NULL DEFAULT 0,
        tnwebz_cited INTEGER NOT NULL DEFAULT 0,
        cited_url TEXT,
        other_brands_json TEXT,
        inaccurate_info TEXT,
        limitations TEXT,
        status TEXT NOT NULL,
        observed_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS brand_mentions (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        run_id TEXT NOT NULL,
        site_id TEXT NOT NULL,
        surface TEXT NOT NULL,
        url TEXT NOT NULL,
        issue_type TEXT NOT NULL,
        severity TEXT NOT NULL,
        details TEXT NOT NULL,
        checked_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS content_gaps (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        run_id TEXT NOT NULL,
        site_id TEXT NOT NULL,
        topic TEXT NOT NULL,
        source TEXT NOT NULL,
        target_url TEXT,
        priority TEXT NOT NULL,
        details TEXT NOT NULL,
        detected_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS article_briefs (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        run_id TEXT NOT NULL,
        site_id TEXT NOT NULL,
        title TEXT NOT NULL,
        slug TEXT NOT NULL,
        opportunity_type TEXT NOT NULL,
        search_intent TEXT NOT NULL,
        outline_json TEXT NOT NULL,
        direct_answer TEXT NOT NULL,
        internal_links_json TEXT NOT NULL,
        required_sources_json TEXT NOT NULL,
        missing_factual_info_json TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'draft',
        created_at TEXT NOT NULL,
        UNIQUE(site_id, slug)
      );

      CREATE TABLE IF NOT EXISTS content_proposals (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        run_id TEXT NOT NULL,
        site_id TEXT NOT NULL,
        target_url TEXT NOT NULL,
        reason TEXT NOT NULL,
        evidence TEXT NOT NULL,
        current_content TEXT,
        proposed_replacement TEXT,
        expected_benefit TEXT,
        risk_classification TEXT NOT NULL,
        confidence TEXT NOT NULL,
        original_fingerprint TEXT NOT NULL,
        rollback_info TEXT,
        status TEXT NOT NULL,
        reject_reason TEXT,
        created_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS internal_link_proposals (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        run_id TEXT NOT NULL,
        site_id TEXT NOT NULL,
        source_url TEXT NOT NULL,
        target_url TEXT NOT NULL,
        anchor_text TEXT NOT NULL,
        relevance_score REAL NOT NULL DEFAULT 0,
        reason TEXT NOT NULL,
        safe_auto_eligible INTEGER NOT NULL DEFAULT 0,
        applied INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS optimization_history (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        site_id TEXT NOT NULL,
        url TEXT NOT NULL,
        change_category TEXT NOT NULL,
        changed_at TEXT NOT NULL,
        prev_fingerprint TEXT NOT NULL,
        new_fingerprint TEXT NOT NULL,
        prev_metrics_json TEXT,
        followup_metrics_json TEXT,
        eval_window_days INTEGER NOT NULL DEFAULT 7,
        outcome TEXT NOT NULL DEFAULT 'INSUFFICIENT_DATA',
        rollback_recommended INTEGER NOT NULL DEFAULT 0,
        rollback_ref TEXT
      );
      CREATE INDEX IF NOT EXISTS idx_opt_hist_site_url ON optimization_history(site_id, url, changed_at DESC);

      CREATE TABLE IF NOT EXISTS ai_usage (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        run_id TEXT NOT NULL,
        site_id TEXT NOT NULL,
        provider TEXT NOT NULL,
        model TEXT NOT NULL,
        request_hash TEXT NOT NULL,
        tokens_in INTEGER NOT NULL DEFAULT 0,
        tokens_out INTEGER NOT NULL DEFAULT 0,
        estimated_cost_usd REAL NOT NULL DEFAULT 0,
        cached INTEGER NOT NULL DEFAULT 0,
        recorded_at TEXT NOT NULL
      );
    `,
  },
  {
    version: 3,
    name: "phase_12_3_sync_deploy_notifications_schema",
    sql: `
      CREATE TABLE IF NOT EXISTS sync_state (
        site_id TEXT PRIMARY KEY,
        last_synced_run_id TEXT,
        last_synced_at TEXT,
        pending_count INTEGER NOT NULL DEFAULT 0,
        status TEXT NOT NULL DEFAULT 'UNCONFIGURED'
      );

      CREATE TABLE IF NOT EXISTS command_queue (
        command_id TEXT PRIMARY KEY,
        site_id TEXT NOT NULL,
        command_type TEXT NOT NULL,
        payload_json TEXT,
        status TEXT NOT NULL,
        issued_at TEXT NOT NULL,
        expires_at TEXT NOT NULL,
        executed_at TEXT,
        receipt_json TEXT
      );

      CREATE TABLE IF NOT EXISTS deployment_history (
        deployment_id TEXT PRIMARY KEY,
        run_id TEXT NOT NULL,
        site_id TEXT NOT NULL,
        prev_commit TEXT NOT NULL,
        new_commit TEXT,
        changed_files_json TEXT NOT NULL,
        status TEXT NOT NULL,
        verification_passed INTEGER NOT NULL DEFAULT 0,
        rollback_triggered INTEGER NOT NULL DEFAULT 0,
        rollback_target TEXT,
        created_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS notification_log (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        site_id TEXT NOT NULL,
        alert_key TEXT NOT NULL,
        severity TEXT NOT NULL,
        channel TEXT NOT NULL,
        title TEXT NOT NULL,
        body TEXT NOT NULL,
        sent_at TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_notif_site_key ON notification_log(site_id, alert_key, sent_at DESC);
    `,
  },
  {
    version: 4,
    name: "phase_12_4_ai_cache_schema",
    sql: `
      CREATE TABLE IF NOT EXISTS ai_cache (
        cache_key TEXT PRIMARY KEY,
        site_id TEXT NOT NULL,
        content_fingerprint TEXT NOT NULL,
        provider TEXT NOT NULL,
        model TEXT NOT NULL,
        response_json TEXT NOT NULL,
        created_at TEXT NOT NULL,
        expires_at TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_ai_cache_expires ON ai_cache(expires_at);
    `,
  },
  {
    version: 5,
    name: "phase_12_5_hybrid_scheduling",
    sql: `
      ALTER TABLE scheduled_jobs ADD COLUMN last_attempt_at TEXT;
      ALTER TABLE scheduled_jobs ADD COLUMN failure_count INTEGER NOT NULL DEFAULT 0;
      ALTER TABLE scheduled_jobs ADD COLUMN last_status TEXT NOT NULL DEFAULT 'PENDING';
      ALTER TABLE scheduled_jobs ADD COLUMN last_duration_ms INTEGER;
      ALTER TABLE scheduled_jobs ADD COLUMN last_error TEXT;
      ALTER TABLE scheduled_jobs ADD COLUMN missed_count INTEGER NOT NULL DEFAULT 0;
      ALTER TABLE scheduled_jobs ADD COLUMN retry_after_at TEXT;
    `,
  },
  {
    version: 6,
    name: "phase_12_6_git_push_and_windows_notifications",
    sql: `
      CREATE TABLE IF NOT EXISTS git_push_history (
        push_id TEXT PRIMARY KEY,
        run_id TEXT NOT NULL,
        site_id TEXT NOT NULL,
        branch TEXT NOT NULL,
        prev_head TEXT NOT NULL,
        new_commit TEXT,
        commit_message TEXT,
        changed_files_json TEXT NOT NULL,
        status TEXT NOT NULL,
        verification_status TEXT NOT NULL DEFAULT 'PENDING',
        rollback_instructions TEXT,
        created_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS pending_approvals (
        approval_id TEXT PRIMARY KEY,
        run_id TEXT NOT NULL,
        site_id TEXT NOT NULL,
        target_url TEXT NOT NULL,
        change_category TEXT NOT NULL,
        reason TEXT NOT NULL,
        risk_level TEXT NOT NULL,
        patch_preview TEXT,
        status TEXT NOT NULL DEFAULT 'PENDING',
        created_at TEXT NOT NULL,
        reviewed_at TEXT
      );

      ALTER TABLE notification_log ADD COLUMN delivered_windows INTEGER NOT NULL DEFAULT 0;
    `,
  },
];

export function runMigrations(db: DatabaseSync): number {
  db.exec(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      version INTEGER PRIMARY KEY,
      name TEXT NOT NULL,
      applied_at TEXT NOT NULL
    );
  `);

  const applied = new Set<number>(
    (db.prepare("SELECT version FROM schema_migrations").all() as { version: number }[]).map(
      (r) => r.version
    )
  );

  let count = 0;
  for (const m of MIGRATIONS) {
    if (applied.has(m.version)) continue;
    db.exec("BEGIN");
    try {
      db.exec(m.sql);
      db.prepare("INSERT INTO schema_migrations (version, name, applied_at) VALUES (?, ?, ?)").run(
        m.version,
        m.name,
        new Date().toISOString()
      );
      db.exec("COMMIT");
      count++;
    } catch (err) {
      db.exec("ROLLBACK");
      throw err;
    }
  }
  return count;
}
