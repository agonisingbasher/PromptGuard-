import type { Finding, Severity, SeverityCounts } from "@promptguard/shared";

export const SEVERITY_WEIGHTS: Record<Severity, number> = {
  critical: 25,
  high: 15,
  medium: 8,
  low: 3,
  info: 0
};

export const SCORE_FORMULA_DESCRIPTION =
  "score = clamp(0, 100, round(100 - (critical*25 + high*15 + medium*8 + low*3 + info*0)))";

export function countBySeverity(findings: Finding[]): SeverityCounts {
  const counts: SeverityCounts = {
    critical: 0,
    high: 0,
    medium: 0,
    low: 0,
    info: 0
  };
  for (const finding of findings) {
    counts[finding.severity] += 1;
  }
  return counts;
}

export function calculateScore(counts: SeverityCounts): number {
  const penalty =
    counts.critical * SEVERITY_WEIGHTS.critical +
    counts.high * SEVERITY_WEIGHTS.high +
    counts.medium * SEVERITY_WEIGHTS.medium +
    counts.low * SEVERITY_WEIGHTS.low +
    counts.info * SEVERITY_WEIGHTS.info;

  return Math.max(0, Math.min(100, Math.round(100 - penalty)));
}
