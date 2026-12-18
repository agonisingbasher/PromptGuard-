import type { AnalysisEngineInput, AnalysisEngineResult, Finding } from "@promptguard/shared";
import { normalizeLanguage } from "@promptguard/shared";
import { runProfileRules } from "./rules/profiles.js";
import { SCORE_FORMULA_DESCRIPTION, calculateScore, countBySeverity } from "./score.js";
import { maskSecretsInLine } from "./mask.js";
import { estimateTokens } from "./tokens.js";
import { runDockerfileRules } from "./rules/dockerfile.js";
import { runCodeRules } from "./rules/code.js";
import { runPromptRules } from "./rules/prompt.js";

export const ENGINE_VERSION = "0.2.0";

export { estimateTokens } from "./tokens.js";
export { calculateScore, countBySeverity, SEVERITY_WEIGHTS, SCORE_FORMULA_DESCRIPTION } from "./score.js";
export { maskSecret, maskSecretsInLine } from "./mask.js";
export { runDockerfileRules } from "./rules/dockerfile.js";
export { runCodeRules } from "./rules/code.js";
export { runPromptRules } from "./rules/prompt.js";

const SEVERITY_ORDER: Record<Finding["severity"], number> = {
  critical: 1,
  high: 2,
  medium: 3,
  low: 4,
  info: 5
};

function sortFindingsDeterministically(findings: Finding[]): Finding[] {
  return [...findings].sort((a, b) => {
    const sevDiff = SEVERITY_ORDER[a.severity] - SEVERITY_ORDER[b.severity];
    if (sevDiff !== 0) {
      return sevDiff;
    }
    const lineA = a.line ?? Number.MAX_SAFE_INTEGER;
    const lineB = b.line ?? Number.MAX_SAFE_INTEGER;
    if (lineA !== lineB) {
      return lineA - lineB;
    }
    return a.ruleId.localeCompare(b.ruleId);
  });
}

export function analyzeContent(input: AnalysisEngineInput): AnalysisEngineResult {
  const normalized = input.content.replace(/\r\n/g, "\n");
  const language = normalizeLanguage(input.inputType === "sql" ? "sql" : input.language ?? input.inputType);

  let rawFindings: Finding[] = [];

  switch (input.inputType) {
    case "dockerfile":
      rawFindings = runDockerfileRules(normalized);
      break;
    case "code":
    case "sql":
      rawFindings = [
        ...runCodeRules(normalized, ["javascript", "typescript", "react", "angular", "vue"].includes(language)),
        ...runProfileRules(normalized, language)
      ];
      break;
    case "prompt":
      rawFindings = runPromptRules(normalized);
      break;
  }

  const redact = (text: string) => text.split("\n").map(maskSecretsInLine).join("\n");
  const findings = sortFindingsDeterministically(rawFindings).map(f => ({
    ...f,
    evidence: redact(f.evidence),
    suggestedDiff: f.suggestedDiff === null ? null : redact(f.suggestedDiff)
  }));
  const counts = countBySeverity(findings);
  const score = calculateScore(counts);
  const tokenEstimate = estimateTokens(normalized, input.inputType);

  return {
    engineVersion: ENGINE_VERSION,
    inputType: input.inputType,
    language,
    contentLength: normalized.length,
    tokenEstimate,
    score,
    scoreFormula: SCORE_FORMULA_DESCRIPTION,
    counts,
    findings
  };
}
