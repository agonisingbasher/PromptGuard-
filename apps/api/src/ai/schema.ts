import { z } from "zod";
import type { Finding } from "@promptguard/shared";
import { maskSecretsInLine } from "@promptguard/engine";

const HTML_SCRIPT_PATTERN = /<\s*\/?[a-z][^>]*>|javascript:|on\w+\s*=/i;

function isSafeText(val: string): boolean {
  return !HTML_SCRIPT_PATTERN.test(val);
}

const aiFindingSchema = z
  .object({
    ruleId: z
      .string()
      .trim()
      .min(2)
      .max(64)
      .regex(/^[A-Za-z0-9._-]+$/),
    title: z.string().trim().min(3).max(180).refine(isSafeText, "Texto inseguro"),
    category: z.enum([
      "security",
      "performance",
      "maintainability",
      "reliability",
      "prompt-hygiene"
    ]),
    severity: z.enum(["critical", "high", "medium", "low", "info"]),
    line: z.number().int().min(1).max(100000).nullable().default(null),
    col: z.number().int().min(1).max(10000).nullable().default(null),
    evidence: z.string().trim().min(1).max(500).refine(isSafeText, "Evidência insegura"),
    explanation: z.string().trim().min(5).max(1000).refine(isSafeText, "Explicação insegura"),
    recommendation: z.string().trim().min(5).max(1000).refine(isSafeText, "Recomendação insegura"),
    suggestedDiff: z.string().trim().max(1500).refine(isSafeText).nullable().default(null),
    noDiffReason: z.string().trim().max(500).refine(isSafeText).nullable().default(null)
  })
  .strict();

export const aiResponsePayloadSchema = z
  .object({
    findings: z.array(aiFindingSchema).max(10)
  })
  .strict();

export type ValidatedAiResult =
  | { ok: true; findings: Finding[] }
  | { ok: false; reason: "invalid_ai_json" | "validation_failed" };

export function parseAndValidateAiJson(rawText: string): ValidatedAiResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    return { ok: false, reason: "invalid_ai_json" };
  }

  const validated = aiResponsePayloadSchema.safeParse(parsed);
  if (!validated.success) {
    return { ok: false, reason: "validation_failed" };
  }

  const clean = (s:string) => s.split("\n").map(maskSecretsInLine).join("\n");
  const sanitizedFindings: Finding[] = validated.data.findings.map((f) => ({
    ruleId: clean(f.ruleId),
    title: clean(f.title),
    category: f.category,
    severity: f.severity,
    line: f.line,
    col: f.col,
    evidence: clean(f.evidence),
    explanation: clean(f.explanation),
    recommendation: clean(f.recommendation),
    suggestedDiff: f.suggestedDiff ? clean(f.suggestedDiff) : null,
    noDiffReason:
      f.suggestedDiff === null
        ? (f.noDiffReason && clean(f.noDiffReason)) || "Correção automática não aplicável sem revisão humana."
        : null,
    source: "ai"
  }));

  return { ok: true, findings: sanitizedFindings };
}
