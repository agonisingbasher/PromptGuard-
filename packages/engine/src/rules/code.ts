import type { Finding } from "@promptguard/shared";
import { maskSecretsInLine } from "../mask.js";

const SECRET_PATTERNS: RegExp[] = [
  /\bsk-[A-Za-z0-9_-]{8,}\b/,
  /\bgsk_[A-Za-z0-9_-]{16,}\b/,
  /\bghp_[A-Za-z0-9]{20,}\b/,
  /\bAKIA[0-9A-Z]{16}\b/,
  /\bAIza[0-9A-Za-z_-]{20,}\b/,
  /\b(?:api[_-]?key|access[_-]?key|secret|token|password)\b\s*(?::=|[:=])\s*(?!process\.env\b)[a-z0-9_-]{8,}/i,
  /\b(?:api[_-]?key|secret|password|passwd|access[_-]?token|private[_-]?key)\b\s*(?::=|[:=])\s*["'][^"'\s]{8,}["']/i
];

export function runCodeRules(content: string, javascriptRules = true): Finding[] {
  const findings: Finding[] = [];
  const lines = content.replace(/\r\n/g, "\n").split("\n");

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i] ?? "";
    const lineNo = i + 1;
    const trimmed = line.trim();

    if (trimmed.startsWith("//") || trimmed.startsWith("/*") || trimmed.startsWith("*")) {
      continue;
    }

    if (javascriptRules) {
      // JS001: console.log
      const consoleIdx = line.indexOf("console.log(");
      if (consoleIdx !== -1) {
        findings.push({
          ruleId: "JS001",
          title: "Uso de console.log em código de produção",
          category: "maintainability",
          severity: "low",
          line: lineNo,
          col: consoleIdx + 1,
          evidence: maskSecretsInLine(trimmed),
          explanation:
            "Chamadas diretas a console.log poluem stdout, dificultam filtros por nível de log e podem expor dados sensíveis acidentalmente.",
          recommendation: "Substitua por um logger estruturado (ex.: pino/logger do Fastify) ou remova o log de depuração.",
          suggestedDiff: `- ${trimmed}\n+ // Removido console.log; utilize logger estruturado quando necessário.`,
          noDiffReason: null
        });
      }

      // JS002: uso de any
      const anyMatch = line.match(/(:\s*any\b|\bas\s+any\b|<any>|Array<any>)/);
      if (anyMatch && anyMatch.index !== undefined) {
        findings.push({
          ruleId: "JS002",
          title: "Uso de tipo any desativa verificação estática",
          category: "maintainability",
          severity: "medium",
          line: lineNo,
          col: anyMatch.index + 1,
          evidence: trimmed,
          explanation:
            "O tipo any remove as garantias do TypeScript e permite que erros de contrato passem silenciosamente para runtime.",
          recommendation: "Prefira unknown com narrowing seguro ou uma interface/tipo específico.",
          suggestedDiff: `- ${trimmed}\n+ ${trimmed.replace(/\bany\b/, "unknown")}`,
          noDiffReason: null
        });
      }

      // JS003: SQL injection por concatenação ou interpolação
      const sqlTemplateInjection =
        /`\s*(?:SELECT|INSERT|UPDATE|DELETE|WITH)\b[^`]*\$\{[^}]+\}/i.test(line);
      const sqlConcatInjection =
        /["']\s*(?:SELECT|INSERT|UPDATE|DELETE|WITH)\b[^"']*["']\s*\+/i.test(line);
      if (sqlTemplateInjection || sqlConcatInjection) {
        findings.push({
          ruleId: "JS003",
          title: "Risco de SQL Injection por interpolação/concatenação",
          category: "security",
          severity: "critical",
          line: lineNo,
          col: 1,
          evidence: maskSecretsInLine(trimmed),
          explanation:
            "Concatenar ou interpolar valores diretamente na string SQL permite injeção de comandos arbitrários no banco de dados.",
          recommendation: "Use queries parametrizadas (placeholders $1, $2 ou query builder com bind parameters).",
          suggestedDiff: null,
          noDiffReason:
            "A parametrização correta depende do driver SQL e da lista exata de variáveis dinâmicas da consulta."
        });
      }

      // JS004: eval e equivalentes perigosos declarados (eval, new Function, setTimeout/setInterval com string)
      const evalMatch = line.match(
        /(\beval\s*\(|\bnew\s+Function\s*\(|\b(?:setTimeout|setInterval)\s*\(\s*["'`])/
      );
      if (evalMatch && evalMatch.index !== undefined) {
        findings.push({
          ruleId: "JS004",
          title: "Execução dinâmica de código (eval / Function / timer com string)",
          category: "security",
          severity: "critical",
          line: lineNo,
          col: evalMatch.index + 1,
          evidence: maskSecretsInLine(trimmed),
          explanation:
            "eval, new Function e setTimeout/setInterval com string executam código arbitrário em runtime e são vetores clássicos de XSS/RCE.",
          recommendation:
            "Elimine a avaliação dinâmica usando mapeamento explícito de funções, JSON.parse ou funções callback tipadas.",
          suggestedDiff: null,
          noDiffReason:
            "A substituição segura depende da intenção funcional da expressão dinâmica."
        });
      }

      // JS005: await sem try/catch ou .catch() detectável no entorno
      const awaitIdx = line.search(/\bawait\b/);
      if (awaitIdx !== -1 && !line.includes(".catch(")) {
        const windowStart = Math.max(0, i - 12);
        const windowEnd = Math.min(lines.length, i + 4);
        const contextSlice = lines.slice(windowStart, windowEnd).join("\n");
        const hasTryBefore = /\btry\s*\{/.test(contextSlice);
        const hasCatchAfter = /\bcatch\s*(\([^)]*\))?\s*\{/.test(
          lines.slice(i, Math.min(lines.length, i + 12)).join("\n")
        );

        if (!hasTryBefore || !hasCatchAfter) {
          findings.push({
            ruleId: "JS005",
            title: "Operação await sem tratamento de erro local detectável",
            category: "reliability",
            severity: "low",
            line: lineNo,
            col: awaitIdx + 1,
            evidence: maskSecretsInLine(trimmed),
            explanation:
              "Uma promise rejeitada sem try/catch ou .catch() local pode causar falhas não tratadas dependendo da camada chamadora.",
            recommendation:
              "Envolva operações de I/O críticas em try/catch ou garanta tratamento centralizado explícito na borda da rota/serviço.",
            suggestedDiff: null,
            noDiffReason:
              "O tratamento adequado (retry, fallback ou propagação para handler global) depende da regra de negócio do método."
          });
        }
      }

    }

    // JS006: chave/segredo hardcoded
    const matchedSecret = SECRET_PATTERNS.some((pattern) => pattern.test(line));
    if (matchedSecret) {
      findings.push({
        ruleId: "JS006",
        title: "Possível chave ou segredo hardcoded no código-fonte",
        category: "security",
        severity: "critical",
        line: lineNo,
        col: 1,
        evidence: maskSecretsInLine(trimmed),
        explanation:
          "Credenciais gravadas no código-fonte ficam expostas no histórico do repositório e para qualquer pessoa com acesso ao código.",
        recommendation:
          "Mova o valor para variável de ambiente (.env local fora do Git ou secret manager) e rotacione a credencial.",
        suggestedDiff: null,
        noDiffReason:
          "Exige definição do nome da variável de ambiente correspondente e rotação imediata da chave exposta."
      });
    }
  }

  return findings;
}
