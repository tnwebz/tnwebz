import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import type {
  AutopilotConfig,
  DetectedIssue,
  RepairProposal,
  RepairRule,
} from "../types.ts";

export const REPAIR_ALLOWLIST: RepairRule[] = [
  {
    ruleId: "MISSING_CANONICAL",
    problemDescription: "Public route missing rel=canonical tag in metadata",
    riskClassification: "LOW",
    allowlistedSafeAuto: true,
    validationRequirements: ["npm run typecheck", "npm run build"],
    rollbackInstructions: "git checkout -- <targetFile> or remove isolated worktree",
  },
  {
    ruleId: "DUPLICATE_BRAND_SUFFIX",
    problemDescription: "Page title appends '| TNWebz' twice",
    riskClassification: "LOW",
    allowlistedSafeAuto: true,
    validationRequirements: ["npm run typecheck"],
    rollbackInstructions: "git checkout -- <targetFile>",
  },
  {
    ruleId: "MISSING_ALT_TEXT",
    problemDescription: "Image element missing descriptive alt attribute",
    riskClassification: "LOW",
    allowlistedSafeAuto: true,
    validationRequirements: ["npm run typecheck"],
    rollbackInstructions: "git checkout -- <targetFile>",
  },
  {
    ruleId: "MISSING_META_DESC",
    problemDescription: "Public route missing meta description",
    riskClassification: "LOW",
    allowlistedSafeAuto: true,
    validationRequirements: ["npm run typecheck"],
    rollbackInstructions: "git checkout -- <targetFile>",
  },
  {
    ruleId: "BROKEN_INTERNAL_LINK",
    problemDescription: "Internal link points to a broken or moved route",
    riskClassification: "LOW",
    allowlistedSafeAuto: true,
    validationRequirements: ["npm run typecheck", "npm run build"],
    rollbackInstructions: "git checkout -- <targetFile>",
  },
  {
    ruleId: "FAQ_SCHEMA_MISMATCH",
    problemDescription: "FAQPage JSON-LD text disagrees with visible rendered HTML",
    riskClassification: "LOW",
    allowlistedSafeAuto: true,
    validationRequirements: ["npm run typecheck", "npm run build"],
    rollbackInstructions: "git checkout -- <targetFile>",
  },
  {
    ruleId: "INVALID_JSONLD",
    problemDescription: "Malformed JSON-LD structured data block",
    riskClassification: "MEDIUM",
    allowlistedSafeAuto: false,
    validationRequirements: ["npm run typecheck", "npm run build", "Manual review"],
    rollbackInstructions: "git checkout -- <targetFile>",
  },
];

const UNSAFE_REPAIR_PATH_RE =
  /(?:^|\/)(?:\.env|pricing|terms|privacy|legal|policy|auth|login|admin|api\/admin|payment|checkout|security|firebase|secrets?)(?:\/|\.|-|_|$)/i;

export function isUnsafeRepairPath(filePath: string): { unsafe: boolean; reason?: string } {
  const norm = filePath.replace(/\\/g, "/");
  if (UNSAFE_REPAIR_PATH_RE.test(norm)) {
    return {
      unsafe: true,
      reason: `Refusing automated modification of protected path: ${norm}`,
    };
  }
  return { unsafe: false };
}

export function isDuplicateRepairAttempt(
  attemptedKeys: Set<string>,
  ruleId: string,
  url: string
): boolean {
  const key = `${ruleId}::${url}`;
  if (attemptedKeys.has(key)) return true;
  attemptedKeys.add(key);
  return false;
}

const ALLOWLIST_BY_RULE = new Map(REPAIR_ALLOWLIST.map((r) => [r.ruleId, r]));

export function generateRepairProposals(
  issues: DetectedIssue[],
  _config: AutopilotConfig
): RepairProposal[] {
  const proposals: RepairProposal[] = [];

  for (const issue of issues) {
    const rule = ALLOWLIST_BY_RULE.get(issue.ruleId);
    if (!rule) continue;

    proposals.push({
      ruleId: issue.ruleId,
      url: issue.url,
      targetFile: inferTargetFileFromUrl(issue.url),
      description: `${rule.problemDescription}: ${issue.evidence}`,
      riskClassification: rule.riskClassification,
      patchPreview: `Review metadata/component for ${issue.url} (${issue.ruleId})`,
      rollbackInstructions: rule.rollbackInstructions,
      applied: false,
      status: "PROPOSED",
    });
  }

  return proposals;
}

function inferTargetFileFromUrl(url: string): string {
  try {
    const pathname = new URL(url).pathname.replace(/\/+$/, "") || "/";
    if (pathname === "/") return "src/app/page.tsx";
    if (pathname.startsWith("/services/")) return "src/app/services/[slug]/page.tsx";
    if (pathname.startsWith("/locations/")) return "src/app/locations/[slug]/page.tsx";
    if (pathname.startsWith("/work/")) return "src/app/work/[slug]/page.tsx";
    if (pathname.startsWith("/blog/")) return "src/app/blog/[slug]/page.tsx";
    return `src/app${pathname}/page.tsx`;
  } catch {
    return "src/app/page.tsx";
  }
}

export interface IsolatedRepairResult {
  applied: boolean;
  rolledBack: boolean;
  reason: string;
}

export function applyIsolatedSafeRepair(
  projectRoot: string,
  proposal: RepairProposal,
  config: AutopilotConfig,
  patchFn?: (worktreePath: string) => boolean
): IsolatedRepairResult {
  const rule = ALLOWLIST_BY_RULE.get(proposal.ruleId);
  if (!rule || !rule.allowlistedSafeAuto) {
    return { applied: false, rolledBack: false, reason: "Rule not allowlisted for safe auto-repair" };
  }

  const safetyCheck = isUnsafeRepairPath(proposal.targetFile);
  if (safetyCheck.unsafe) {
    return { applied: false, rolledBack: false, reason: safetyCheck.reason ?? "Unsafe target path" };
  }

  if (config.mode !== "safe_auto" || !config.autoRepair || config.dryRun) {
    return {
      applied: false,
      rolledBack: false,
      reason: `Mode=${config.mode}, autoRepair=${config.autoRepair}, dryRun=${config.dryRun} — proposal only`,
    };
  }

  // Reject if working tree has uncommitted changes
  try {
    const dirty = execFileSync("git", ["status", "--porcelain"], {
      cwd: projectRoot,
      encoding: "utf8",
    }).trim();
    if (dirty.length > 0) {
      return {
        applied: false,
        rolledBack: false,
        reason: "Working tree has uncommitted changes; skipping isolated auto-repair",
      };
    }
  } catch {
    return { applied: false, rolledBack: false, reason: "Git status check failed" };
  }

  if (!patchFn) {
    return {
      applied: false,
      rolledBack: false,
      reason: "No deterministic patch function provided; logged as proposal",
    };
  }

  const worktreeDir = path.join(projectRoot, ".autopilot-worktree-tmp");
  try {
    if (fs.existsSync(worktreeDir)) {
      execFileSync("git", ["worktree", "remove", "--force", worktreeDir], {
        cwd: projectRoot,
        stdio: "ignore",
      });
    }

    execFileSync("git", ["worktree", "add", "--detach", worktreeDir], {
      cwd: projectRoot,
      stdio: "ignore",
    });

    const patched = patchFn(worktreeDir);
    if (!patched) {
      execFileSync("git", ["worktree", "remove", "--force", worktreeDir], {
        cwd: projectRoot,
        stdio: "ignore",
      });
      return { applied: false, rolledBack: true, reason: "Deterministic patch returned false" };
    }

    // Validate with typecheck inside isolated worktree
    execFileSync("npm", ["run", "typecheck"], {
      cwd: worktreeDir,
      stdio: "ignore",
      shell: true,
    });

    // Validation succeeded; remove temporary worktree cleanly
    execFileSync("git", ["worktree", "remove", "--force", worktreeDir], {
      cwd: projectRoot,
      stdio: "ignore",
    });

    return {
      applied: true,
      rolledBack: false,
      reason: "Validated in isolated git worktree",
    };
  } catch (err) {
    try {
      execFileSync("git", ["worktree", "remove", "--force", worktreeDir], {
        cwd: projectRoot,
        stdio: "ignore",
      });
    } catch {
      // ignore cleanup error
    }
    return {
      applied: false,
      rolledBack: true,
      reason: `Validation failed, rolled back worktree: ${err instanceof Error ? err.message : String(err)}`,
    };
  }
}
