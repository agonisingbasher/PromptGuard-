import type { Finding, SeverityCounts } from "@promptguard/shared";
import { calculateScore, countBySeverity } from "@promptguard/engine";

const SEVERITY_ORDER: Record<Finding["severity"], number> = {
  critical: 1,
  high: 2,
  medium: 3,
  low: 4,
  info: 5
};

function dedupKey(finding: Finding): string {
  const normTitle = finding.title.trim().toLowerCase().slice(0, 60);
  return `${finding.category}:${finding.line ?? "none"}:${normTitle}`;
}

export interface MergedFindingsResult {
  findings: Finding[];
  counts: SeverityCounts;
  score: number;
}

export function mergeDeterministicAndAiFindings(
  deterministicFindings: Finding[],
  aiFindings: Finding[]
): MergedFindingsResult {
  const byKey = new Map<string, Finding>();

  for (const finding of deterministicFindings) {
    const marked: Finding = { ...finding, source: "deterministic" };
    byKey.set(dedupKey(marked), marked);
  }

  for (const aiFinding of aiFindings) {
    const key = dedupKey(aiFinding);
    const existing = byKey.get(key);

    if (!existing) {
      byKey.set(key, { ...aiFinding, source: "ai" });
      continue;
    }

    // Precedência: mantém o achado determinístico como base e promove source para "merged"
    const higherSeverity =
      SEVERITY_ORDER[aiFinding.severity] < SEVERITY_ORDER[existing.severity]
        ? aiFinding.severity
        : existing.severity;

    byKey.set(key, {
      ...existing,
      severity: higherSeverity,
      suggestedDiff: existing.suggestedDiff ?? aiFinding.suggestedDiff,
      noDiffReason: existing.suggestedDiff ?? aiFinding.suggestedDiff ? null : existing.noDiffReason,
      source: "merged"
    });
  }

  const merged = [...byKey.values()].sort((a, b) => {
    const sevDiff = SEVERITY_ORDER[a.severity] - SEVERITY_ORDER[b.severity];
    if (sevDiff !== 0) return sevDiff;
    const lineA = a.line ?? Number.MAX_SAFE_INTEGER;
    const lineB = b.line ?? Number.MAX_SAFE_INTEGER;
    if (lineA !== lineB) return lineA - lineB;
    return a.ruleId.localeCompare(b.ruleId);
  });

  const counts = countBySeverity(merged);
  const score = calculateScore(counts);

  return { findings: merged, counts, score };
}
