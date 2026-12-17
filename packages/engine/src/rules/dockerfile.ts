import type { Finding } from "@promptguard/shared";
import { maskSecretsInLine } from "../mask.js";

const HEAVY_BASE_ALTERNATIVES: Record<string, string> = {
  node: "node:20-alpine",
  python: "python:3.12-slim",
  ubuntu: "alpine ou debian-slim",
  debian: "debian:bookworm-slim",
  golang: "golang:1.23-alpine",
  ruby: "ruby:3.3-slim",
  php: "php:8.3-cli-alpine"
};

const SECRET_ENV_REGEX =
  /^\s*(ENV|ARG)\s+([A-Z0-9_]*(?:PASSWORD|PASSWD|PWD|SECRET|TOKEN|API[_-]?KEY|PRIVATE[_-]?KEY|ACCESS[_-]?KEY)[A-Z0-9_]*)\s*(?:=|\s+)\s*(.+)$/i;

export function runDockerfileRules(content: string): Finding[] {
  const findings: Finding[] = [];
  const lines = content.replace(/\r\n/g, "\n").split("\n");

  let hasAnyFrom = false;
  let finalRoot: Finding | null = null;
  let lastUserLine: number | null = null;
  let copyAllBeforeInstallLine: number | null = null;
  let installAfterCopyAllLine: number | null = null;

  for (let i = 0; i < lines.length; i += 1) {
    const rawLine = lines[i] ?? "";
    const lineNo = i + 1;
    const trimmed = rawLine.trim();

    if (!trimmed || trimmed.startsWith("#")) {
      continue;
    }

    const fromMatch = trimmed.match(/^FROM\s+(?:--platform=\S+\s+)?([^\s]+)(?:\s+AS\s+\S+)?/i);
    if (fromMatch && fromMatch[1]) {
      hasAnyFrom = true;
      finalRoot = null;
      lastUserLine = null;
      copyAllBeforeInstallLine = null;
      installAfterCopyAllLine = null;
      const imageRef = fromMatch[1];

      if (!imageRef.includes("@sha256:") && imageRef.toLowerCase() !== "scratch") {
        const lastSlash = imageRef.lastIndexOf("/");
        const lastColon = imageRef.lastIndexOf(":");
        const hasTag = lastColon > lastSlash;
        const tag = hasTag ? imageRef.slice(lastColon + 1).toLowerCase() : "";

        if (!hasTag || tag === "latest") {
          findings.push({
            ruleId: "DF001",
            title: "Imagem base sem tag fixa ou usando :latest",
            category: "reliability",
            severity: "high",
            line: lineNo,
            col: 1,
            evidence: trimmed,
            explanation:
              "Usar imagem sem tag ou com :latest quebra reprodutibilidade do build e pode introduzir vulnerabilidades ou mudanças incompatíveis sem aviso.",
            recommendation:
              "Fixe uma tag específica de versão (ou digest @sha256) compatível com a aplicação.",
            suggestedDiff: null,
            noDiffReason:
              "A escolha da versão exata ou digest depende da política de suporte e da runtime testada no projeto."
          });
        }

        const repoPart = (hasTag ? imageRef.slice(0, lastColon) : imageRef).toLowerCase();
        const baseName = repoPart.split("/").pop() ?? repoPart;
        const alternative = HEAVY_BASE_ALTERNATIVES[baseName];
        const isAlreadySlim =
          tag.includes("alpine") || tag.includes("slim") || tag.includes("distroless");

        if (alternative && !isAlreadySlim) {
          findings.push({
            ruleId: "DF004",
            title: "Imagem base potencialmente pesada",
            category: "performance",
            severity: "low",
            line: lineNo,
            col: 1,
            evidence: trimmed,
            explanation: `A imagem base '${baseName}' sem variante enxuta tende a aumentar tamanho da imagem final, tempo de download e superfície de pacotes instalados.`,
            recommendation: `Avalie usar uma variante mais enxuta como '${alternative}' (validando dependências nativas).`,
            suggestedDiff: null,
            noDiffReason:
              "Trocar para alpine ou slim pode exigir ajuste de pacotes de sistema (musl vs glibc) não visíveis apenas nesta linha."
          });
        }
      }
    }

    const userMatch = trimmed.match(/^USER\s+([^\s:]+)(?::\S+)?/i);
    if (userMatch && userMatch[1]) {
      lastUserLine = lineNo;
      const userVal = userMatch[1].toLowerCase();
      if (userVal === "root" || userVal === "0") {
        finalRoot = {
          ruleId: "DF002",
          title: "Container configurado para executar como USER root",
          category: "security",
          severity: "high",
          line: lineNo,
          col: 1,
          evidence: trimmed,
          explanation:
            "Executar o processo da aplicação como root amplia o impacto de uma eventual exploração de execução remota de código dentro do container.",
          recommendation:
            "Crie um usuário não-root dedicado (ex.: adduser/addgroup) e finalize o estágio runtime com USER appuser.",
          suggestedDiff: `- ${trimmed}\n+ USER appuser`,
          noDiffReason: null
        };
      } else {
        finalRoot = null;
      }
    }

    if (/^COPY\s+\.\s+\./i.test(trimmed) || /^ADD\s+\.\s+\./i.test(trimmed)) {
      if (copyAllBeforeInstallLine === null) {
        copyAllBeforeInstallLine = lineNo;
      }
    }

    if (
      copyAllBeforeInstallLine !== null &&
      installAfterCopyAllLine === null &&
      /^RUN\s+.*(npm\s+(install|ci)|yarn\s+install|pnpm\s+install|pip\s+install)/i.test(trimmed)
    ) {
      installAfterCopyAllLine = lineNo;
      findings.push({
        ruleId: "DF003",
        title: "COPY . . antes da instalação de dependências quebra o cache",
        category: "performance",
        severity: "medium",
        line: copyAllBeforeInstallLine,
        col: 1,
        evidence: (lines[copyAllBeforeInstallLine - 1] ?? "").trim(),
        explanation:
          "Copiar todo o contexto do projeto antes de instalar dependências invalida a camada de cache sempre que qualquer arquivo de código muda.",
        recommendation:
          "Copie primeiro apenas os manifestos (package.json/lockfile ou requirements.txt), execute a instalação e só depois copie o restante do código.",
        suggestedDiff: `- ${(lines[copyAllBeforeInstallLine - 1] ?? "").trim()}\n+ COPY package*.json ./\n+ RUN npm ci\n+ COPY . .`,
        noDiffReason: null
      });
    }

    const secretMatch = trimmed.match(SECRET_ENV_REGEX);
    if (secretMatch && secretMatch[1] && secretMatch[2] && secretMatch[3]) {
      const value = secretMatch[3].trim();
      const isPlaceholder =
        value.startsWith("$") ||
        value === '""' ||
        value === "''" ||
        value.toLowerCase().includes("change_me");

      if (!isPlaceholder) {
        findings.push({
          ruleId: "DF005",
          title: "Possível segredo declarado em ENV ou ARG",
          category: "security",
          severity: "critical",
          line: lineNo,
          col: 1,
          evidence: maskSecretsInLine(trimmed),
          explanation:
            "Valores definidos em ENV ou ARG ficam gravados no histórico de camadas ou metadados da imagem Docker e podem vazar facilmente.",
          recommendation:
            "Injete segredos apenas em runtime via orquestrador, docker secrets ou variáveis de ambiente fora da imagem.",
          suggestedDiff: null,
          noDiffReason:
            "Remover o segredo requer configurar a injeção segura no ambiente de execução e rotacionar a credencial exposta."
        });
      }
    }
  }

  if (finalRoot) findings.push(finalRoot);
  if (hasAnyFrom && lastUserLine === null) {
    findings.push({
      ruleId: "DF002",
      title: "Ausência de instrução USER não-root no Dockerfile",
      category: "security",
      severity: "high",
      line: null,
      col: null,
      evidence: "Nenhuma instrução USER não-root detectada no Dockerfile.",
      explanation:
        "Sem instrução USER explícita, o container normalmente inicia como root por padrão, elevando o risco em caso de comprometimento.",
      recommendation:
        "Crie um usuário e grupo sem privilégios administrativos e adicione USER <usuario> antes do CMD/ENTRYPOINT.",
      suggestedDiff: "+ RUN addgroup -S appgroup && adduser -S appuser -G appgroup\n+ USER appuser",
      noDiffReason: null
    });
  }

  return findings;
}
