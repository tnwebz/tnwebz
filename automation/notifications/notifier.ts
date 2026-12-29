import { execFileSync } from "node:child_process";
import type { AutopilotDatabase } from "../database/client.ts";
import type { AutopilotConfig, Severity } from "../types.ts";
import { redactSecrets } from "../utils/logger.ts";

export interface AlertInput {
  siteId: string;
  runId: string;
  alertKey: string;
  severity: Severity;
  title: string;
  body: string;
  cooldownHours?: number;
}

export function sendWindowsToastNotification(
  title: string,
  body: string,
  options: { enabled: boolean; dryRun?: boolean; forceTest?: boolean }
): { delivered: boolean; channel: string; reason: string } {
  if (!options.forceTest && (!options.enabled || options.dryRun)) {
    return {
      delivered: false,
      channel: "windows_toast",
      reason: options.dryRun
        ? "Skipped Windows notification during dry-run"
        : "Windows notifications disabled (AUTOPILOT_WINDOWS_NOTIFICATIONS=false)",
    };
  }

  const safeTitle = redactSecrets(title).replace(/'/g, "''").slice(0, 120);
  const safeBody = redactSecrets(body).replace(/'/g, "''").slice(0, 240);

  const psScript = `
try {
  [Windows.UI.Notifications.ToastNotificationManager, Windows.UI.Notifications, ContentType = WindowsRuntime] | Out-Null
  $template = [Windows.UI.Notifications.ToastNotificationManager]::GetTemplateContent([Windows.UI.Notifications.ToastTemplateType]::ToastText02)
  $textNodes = $template.GetElementsByTagName('text')
  $textNodes.Item(0).AppendChild($template.CreateTextNode('${safeTitle}')) | Out-Null
  $textNodes.Item(1).AppendChild($template.CreateTextNode('${safeBody}')) | Out-Null
  $toast = [Windows.UI.Notifications.ToastNotification]::new($template)
  [Windows.UI.Notifications.ToastNotificationManager]::CreateToastNotifier('TNWebz SEO Autopilot').Show($toast)
} catch {
  Add-Type -AssemblyName System.Windows.Forms -ErrorAction SilentlyContinue
  $n = New-Object System.Windows.Forms.NotifyIcon
  $n.Icon = [System.Drawing.SystemIcons]::Information
  $n.BalloonTipTitle = '${safeTitle}'
  $n.BalloonTipText = '${safeBody}'
  $n.Visible = $true
  $n.ShowBalloonTip(4000)
  Start-Sleep -Milliseconds 500
  $n.Dispose()
}
`;

  try {
    execFileSync("powershell", ["-NoProfile", "-WindowStyle", "Hidden", "-Command", psScript], {
      stdio: "ignore",
      timeout: 8000,
    });
    return { delivered: true, channel: "windows_toast", reason: "Delivered native Windows notification" };
  } catch (err) {
    return {
      delivered: false,
      channel: "windows_toast",
      reason: err instanceof Error ? err.message : String(err),
    };
  }
}

export function dispatchDashboardNotification(
  db: AutopilotDatabase,
  alert: AlertInput,
  nowMs = Date.now(),
  config?: Pick<AutopilotConfig, "windowsNotifications" | "dryRun">
): { sent: boolean; windowsDelivered: boolean; reason: string } {
  const cooldownHours = alert.cooldownHours ?? 24;
  const cutoff = new Date(nowMs - cooldownHours * 3600 * 1000).toISOString();

  const recent = db.db
    .prepare(
      "SELECT id FROM notification_log WHERE site_id = ? AND alert_key = ? AND sent_at >= ? LIMIT 1"
    )
    .get(alert.siteId, alert.alertKey, cutoff);

  if (recent) {
    return { sent: false, windowsDelivered: false, reason: `Suppressed by ${cooldownHours}h cooldown` };
  }

  const safeTitle = redactSecrets(alert.title);
  const safeBody = redactSecrets(alert.body);
  const nowIso = new Date(nowMs).toISOString();

  let windowsDelivered = false;
  if (config) {
    const winRes = sendWindowsToastNotification(safeTitle, safeBody, {
      enabled: config.windowsNotifications,
      dryRun: config.dryRun,
    });
    windowsDelivered = winRes.delivered;
  }

  db.transaction(() => {
    db.db
      .prepare(
        "INSERT INTO notifications (run_id, site_id, severity, title, body, acknowledged, created_at) VALUES (?, ?, ?, ?, ?, 0, ?)"
      )
      .run(alert.runId, alert.siteId, alert.severity, safeTitle, safeBody, nowIso);

    db.db
      .prepare(
        "INSERT INTO notification_log (site_id, alert_key, severity, channel, title, body, sent_at, delivered_windows) VALUES (?, ?, ?, 'dashboard', ?, ?, ?, ?)"
      )
      .run(alert.siteId, alert.alertKey, alert.severity, safeTitle, safeBody, nowIso, windowsDelivered ? 1 : 0);
  });

  return { sent: true, windowsDelivered, reason: "Recorded dashboard notification" };
}

export function recoverMissedWindowsNotifications(
  db: AutopilotDatabase,
  config: Pick<AutopilotConfig, "siteId" | "windowsNotifications" | "dryRun">
): { recoveredCount: number; delivered: boolean } {
  const missed = db.db
    .prepare(
      "SELECT id, severity, title FROM notification_log WHERE site_id = ? AND delivered_windows = 0 ORDER BY sent_at DESC LIMIT 10"
    )
    .all(config.siteId) as { id: number; severity: string; title: string }[];

  if (missed.length === 0) return { recoveredCount: 0, delivered: false };

  const res = sendWindowsToastNotification(
    `TNWebz Autopilot (${missed.length} notification${missed.length > 1 ? "s" : ""})`,
    missed[0].title,
    { enabled: config.windowsNotifications, dryRun: config.dryRun }
  );

  if (res.delivered) {
    const ids = missed.map((m) => m.id);
    db.db
      .prepare(`UPDATE notification_log SET delivered_windows = 1 WHERE id IN (${ids.map(() => "?").join(",")})`)
      .run(...ids);
  }

  return { recoveredCount: missed.length, delivered: res.delivered };
}
