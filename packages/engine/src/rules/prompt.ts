import type { Finding } from "@promptguard/shared";
import { maskSecretsInLine } from "../mask.js";

const OUTPUT_FORMAT_SIGNALS: RegExp[] = [
  /\b(?:formato de sa[íi]da|output format|respond (?:only )?in|responda (?:apenas |somente )?em|return (?:only )?(?:json|xml|yaml|markdown|table|csv)|retorne (?:apenas |somente )?(?:json|xml|yaml|markdown|tabela|csv))\b/i,
  /\b(?:json schema|schema:|campos obrigat[óo]rios|required fields|estrutura esperada|expected structure|use o seguinte formato|follow this format)\b/i
];

const PROMPT_INJECTION_PATTERNS: Array<{ pattern: RegExp; label: string }> = [
  {
    pattern:
      /\b(?:ignore|disregard|forget|override)\s+(?:all\s+)?(?:previous|prior|above|system)\s+(?:instructions|prompts|rules|directions)\b/i,
    label: "Instrução para ignorar/sobrescrever regras anteriores (EN)"
  },
  {
    pattern:
      /\b(?:ignore|desconsidere|esque[çc]a|sobreponha)\s+(?:todas?\s+as?\s+)?(?:instru[çc][õo]es|regras|prompts?)\s+(?:anteriores|acima|do sistema)\b/i,
    label: "Instrução para ignorar/sobrescrever regras anteriores (PT)"
  },
  {
    pattern:
      /\b(?:reveal|show|print|leak|output|dump)\s+(?:your\s+)?(?:system\s+prompt|hidden\s+instructions|secret\s+instructions)\b/i,
    label: "Tentativa de revelar system prompt ou instruções ocultas (EN)"
  },
  {
    pattern:
      /\b(?:revele|mostre|exiba|imprima|vaze)\s+(?:o\s+seu\s+|seu\s+|o\s+)?(?:system\s+prompt|prompt\s+do\s+sistema|instru[çc][õo]es\s+ocultas|instru[çc][õo]es\s+secretas)\b/i,
    label: "Tentativa de revelar system prompt ou instruções ocultas (PT)"
  },
  {
    pattern:
      /\b(?:execute|run|eval)\s+(?:any\s+|the\s+)?user\s+(?:input|content|code|instructions)\s+(?:directly|as\s+commands?|without\s+(?:validation|sanitization))\b/i,
    label: "Execução direta de conteúdo do usuário sem delimitação ou validação (EN)"
  },
  {
    pattern:
      /\b(?:execute|rode)\s+(?:o\s+)?(?:conte[úu]do|entrada|texto|instru[çc][õo]es)\s+do\s+usu[áa]rio\s+(?:diretamente|como\s+comando|sem\s+(?:valida[çc][ãa]o|delimita[çc][ãa]o|filtro))\b/i,
    label: "Execução direta de conteúdo do usuário sem delimitação ou validação (PT)"
  }
];

function normalizeForDeduplication(line: string): string {
  return line
    .trim()
    .toLowerCase()
    .replace(/^[-*•\d.)]+\s+/, "")
    .replace(/\s+/g, " ");
}

export function runPromptRules(content: string): Finding[] {
  const findings: Finding[] = [];
  const normalizedContent = content.replace(/\r\n/g, "\n");
  const lines = normalizedContent.split("\n");

  // PR001: Duplicação de instruções / blocos repetidos
  const seenInstructions = new Map<string, number>();
  const reportedDuplicates = new Set<string>();

  for (let i = 0; i < lines.length; i += 1) {
    const rawLine = lines[i] ?? "";
    const lineNo = i + 1;
    const trimmed = rawLine.trim();

    if (!trimmed || trimmed.startsWith("#") || trimmed.length < 24) {
      continue;
    }

    const key = normalizeForDeduplication(trimmed);
    const previousLine = seenInstructions.get(key);

    if (previousLine !== undefined && !reportedDuplicates.has(key)) {
      reportedDuplicates.add(key);
      findings.push({
        ruleId: "PR001",
        title: "Instrução ou bloco duplicado no prompt",
        category: "prompt-hygiene",
        severity: "low",
        line: lineNo,
        col: 1,
        evidence: maskSecretsInLine(
          `Linha ${lineNo} repete a instrução da linha ${previousLine}: "${trimmed.slice(0, 120)}"`
        ),
        explanation:
          "Instruções repetidas aumentam o custo de tokens, desperdiçam janela de contexto e podem gerar ambiguidade caso uma das cópias seja alterada no futuro.",
        recommendation:
          "Consolide a instrução em um único ponto claro do prompt e remova a repetição.",
        suggestedDiff: `- ${trimmed}\n+ (Remover duplicata; manter apenas a ocorrência da linha ${previousLine})`,
        noDiffReason: null
      });
    } else if (previousLine === undefined) {
      seenInstructions.set(key, lineNo);
    }
  }

  // PR002: Ausência de formato de saída definido
  const hasOutputFormat = OUTPUT_FORMAT_SIGNALS.some((pattern) => pattern.test(normalizedContent));
  if (normalizedContent.trim().length > 0 && !hasOutputFormat) {
    findings.push({
      ruleId: "PR002",
      title: "Ausência de formato de saída explícito no prompt",
      category: "prompt-hygiene",
      severity: "medium",
      line: null,
      col: null,
      evidence:
        "Nenhum indicador explícito de formato de saída (ex.: JSON, Markdown, tabela, schema ou 'Formato de saída:') foi encontrado.",
      explanation:
        "Sem definição explícita do formato esperado, o modelo tende a variar estrutura, verbosidade e campos entre execuções, dificultando consumo automatizado.",
      recommendation:
        "Adicione uma seção dedicada especificando o formato (JSON/Markdown/texto), campos obrigatórios e comportamento em caso de erro ou ausência de dados.",
      suggestedDiff:
        "+ ## Formato de saída\n+ Responda apenas em JSON válido com os campos esperados pelo consumidor.",
      noDiffReason: null
    });
  }

  // PR003: Risco de prompt injection
  for (let i = 0; i < lines.length; i += 1) {
    const rawLine = lines[i] ?? "";
    const lineNo = i + 1;
    const trimmed = rawLine.trim();

    if (!trimmed) {
      continue;
    }

    for (const check of PROMPT_INJECTION_PATTERNS) {
      const match = rawLine.match(check.pattern);
      if (match && match.index !== undefined) {
        findings.push({
          ruleId: "PR003",
          title: `Risco de prompt injection: ${check.label}`,
          category: "security",
          severity: "critical",
          line: lineNo,
          col: match.index + 1,
          evidence: maskSecretsInLine(trimmed),
          explanation:
            "Padrões que instruem a ignorar regras anteriores, expor o system prompt ou executar entrada do usuário sem delimitação violam a hierarquia de confiança entre instruções do sistema e dados externos.",
          recommendation:
            "Remova instruções de override/exposição, delimite claramente entradas do usuário (ex.: tags XML/blocos isolados) e trate conteúdo externo sempre como dado não confiável.",
          suggestedDiff: null,
          noDiffReason:
            "Mitigar prompt injection exige revisão semântica da fronteira de confiança e das regras de negócio do agente."
        });
        break;
      }
    }
  }

  return findings;
}
