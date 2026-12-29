import { appendFileSync, mkdirSync, readdirSync, statSync, unlinkSync } from "node:fs";
import { join } from "node:path";

const SECRET_PATTERNS = [
  /(Bearer\s+)[A-Za-z0-9._-]+/gi,
  /(AIza[0-9A-Za-z_-]{20,})/g,
  /(-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]*?-----END [A-Z ]*PRIVATE KEY-----)/g,
  /((?:api[_-]?key|secret|token|password|client_secret)["':=\s]+)[^\s"',}]+/gi,
];

export function redactSecrets(input: string): string {
  let out = input;
  out = out.replace(SECRET_PATTERNS[0], "$1[REDACTED]");
  out = out.replace(SECRET_PATTERNS[1], "[REDACTED_GOOGLE_KEY]");
  out = out.replace(SECRET_PATTERNS[2], "[REDACTED_PRIVATE_KEY]");
  out = out.replace(SECRET_PATTERNS[3], "$1[REDACTED]");
  return out;
}

export class AutopilotLogger {
  private readonly logFile: string;
  private readonly lines: string[] = [];

  constructor(logsDir: string, runId: string) {
    mkdirSync(logsDir, { recursive: true });
    this.logFile = join(logsDir, `${runId}.log`);
  }

  private write(level: "INFO" | "WARN" | "ERROR", message: string, meta?: unknown) {
    const safeMsg = redactSecrets(message);
    const safeMeta = meta !== undefined ? " " + redactSecrets(JSON.stringify(meta)) : "";
    const line = `[${new Date().toISOString()}] [${level}] ${safeMsg}${safeMeta}`;
    this.lines.push(line);
    appendFileSync(this.logFile, line + "\n", "utf-8");
  }

  info(message: string, meta?: unknown) {
    this.write("INFO", message, meta);
  }

  warn(message: string, meta?: unknown) {
    this.write("WARN", message, meta);
  }

  error(message: string, meta?: unknown) {
    this.write("ERROR", message, meta);
  }

  getLines(): string[] {
    return [...this.lines];
  }

  getLogFilePath(): string {
    return this.logFile;
  }

  static rotateLogs(logsDir: string, retentionDays: number): number {
    if (!logsDir) return 0;
    try {
      const cutoff = Date.now() - retentionDays * 86400 * 1000;
      let removed = 0;
      for (const file of readdirSync(logsDir)) {
        if (!file.endsWith(".log")) continue;
        const full = join(logsDir, file);
        const st = statSync(full);
        if (st.mtimeMs < cutoff) {
          unlinkSync(full);
          removed++;
        }
      }
      return removed;
    } catch {
      return 0;
    }
  }
}
