import type { Finding } from "@promptguard/shared";

type Rule = {
  id: string;
  pattern: RegExp;
  title: string;
  severity: Finding["severity"];
  recommendation: string;
};
const rule = (id: string, pattern: RegExp, title: string, recommendation: string, severity: Finding["severity"] = "high"): Rule =>
  ({ id, pattern, title, recommendation, severity });

const profiles: Record<string, Rule[]> = {
  csharp: [
    rule("CS001", /\b(?:SqlCommand|ExecuteSqlRaw|FromSqlRaw)\s*\(\s*(?:\$@?|@\$)"/, "Possível SQL Injection em C#", "Use parâmetros SqlParameter ou as APIs parametrizadas do Entity Framework."),
    rule("CS002", /\b(?:BinaryFormatter|NetDataContractSerializer)\b/, "Desserialização potencialmente insegura", "Use System.Text.Json com tipos explícitos; não desserialize objetos arbitrários."),
    rule("CS003", /\bDangerousAcceptAnyServerCertificateValidator\b|ServerCertificateCustomValidationCallback\s*=.*=>\s*true\b/, "Validação TLS desativada", "Mantenha a validação normal do certificado e corrija a cadeia de confiança.")
  ],
  php: [
    rule("PHP001", /\b(?:eval|assert)\s*\(\s*\$/, "Execução dinâmica de código em PHP", "Evite avaliar código dinâmico; use operações explícitas."),
    rule("PHP002", /(?:\bmysqli_query|\bmysql_query|->query)\s*\([^;]*(?:\.[ \t]*\$|\$_(?:GET|POST|REQUEST)\b)/i, "Possível SQL Injection em PHP", "Use prepared statements com PDO ou mysqli e vincule parâmetros."),
    rule("PHP003", /\b(?:echo|print)\s+\$_(?:GET|POST|REQUEST|COOKIE)\b/, "Saída de entrada HTTP sem escape", "Escape a saída HTML com htmlspecialchars e valide os dados.")
  ],
  python: [
    rule("PY001", /\b(?:eval|exec)\s*\(/, "Execução dinâmica de código em Python", "Evite eval/exec em dados externos; use parsing e operações explícitas."),
    rule("PY002", /\bsubprocess\.(?:run|Popen|call|check_output|check_call)\s*\(.*\bshell\s*=\s*True\b/, "Subprocesso com shell=True", "Passe argumentos em uma lista e mantenha shell=False."),
    rule("PY003", /\b(?:pickle\.loads?|yaml\.unsafe_load)\s*\(/, "Desserialização potencialmente insegura", "Para conteúdo não confiável, prefira JSON ou yaml.safe_load."),
    rule("PY004", /\brequests\.(?:get|post|put|delete|patch|request)\s*\(.*\bverify\s*=\s*False\b/, "Validação TLS desativada em requests", "Mantenha verify habilitado e configure certificados confiáveis.")
  ],
  go: [
    rule("GO001", /\bInsecureSkipVerify\s*:\s*true\b/, "Validação TLS desativada em Go", "Remova InsecureSkipVerify e configure certificados confiáveis."),
    rule("GO002", /\b(?:Query|QueryRow|Exec)(?:Context)?\s*\([^;]*\bfmt\.Sprintf\s*\(/, "Possível SQL Injection em Go", "Use placeholders compatíveis com o driver e passe valores como argumentos."),
    rule("GO003", /\b(?:_|[A-Za-z_]\w*,\s*_)\s*:?=\s*(?:os\.(?:Open|Create|ReadFile)|http\.(?:Get|Post)|db\.(?:Query|Exec))\s*\(/, "Possível erro de I/O ignorado", "Capture e trate o erro retornado pela operação.", "medium")
  ],
  angular: [
    rule("NG001", /\bbypassSecurityTrust(?:Html|Script|Url|ResourceUrl|Style)\s*\(/, "Bypass da sanitização do Angular", "Evite contornar DomSanitizer; valide e sanitize a origem do valor."),
    rule("NG002", /\bnativeElement\.innerHTML\s*=/, "Manipulação direta de HTML no Angular", "Use bindings seguros e evite inserir HTML não confiável.")
  ],
  vue: [
    rule("VUE001", /\bv-html\s*=\s*["']/, "Renderização de HTML com v-html", "Prefira interpolação de texto; sanitize HTML não confiável antes de renderizar."),
    rule("VUE002", /\b(?:Vue\.compile|compileToFunctions)\s*\(/, "Compilação dinâmica de template Vue", "Use templates estáticos e nunca compile conteúdo não confiável.")
  ],
  react: [
    rule("REACT001", /\bdangerouslySetInnerHTML\s*=/, "Renderização de HTML bruto no React", "Prefira JSX com escape automático; sanitize HTML não confiável.")
  ],
  java: [
    rule("JAVA001", /\b(?:Runtime\.getRuntime\(\)\.exec|new\s+ProcessBuilder)\s*\(/, "Execução de processo externo", "Use uma lista explícita de argumentos e valide entradas externas."),
    rule("JAVA002", /\bObjectInputStream\s*\(/, "Desserialização de objetos Java", "Evite desserializar dados não confiáveis; use formatos com tipos e limites explícitos."),
    rule("JAVA003", /\b(?:executeQuery|executeUpdate|execute)\s*\(\s*"\s*(?:SELECT|INSERT|UPDATE|DELETE)\b[^"]*"\s*\+/i, "Possível SQL Injection em Java", "Use PreparedStatement com parâmetros.")
  ],
  sql: [
    rule("SQL001", /^\s*(?:DELETE\s+FROM|UPDATE)\b(?!.*\bWHERE\b).*;\s*$/i, "Comando SQL sem WHERE na mesma linha", "Confirme se a operação deve afetar todas as linhas; use WHERE e transação quando apropriado.", "medium")
  ]
};

export function runProfileRules(content: string, language: string): Finding[] {
  const rules = Object.hasOwn(profiles, language) ? profiles[language]! : [];
  return content.split("\n").flatMap((line, i) => {
    if (/^\s*(?:\/\/|\/\*|\*|#|--|<!--)/.test(line)) return [];
    return rules.flatMap(r => {
      const match = r.pattern.exec(line);
      if (!match) return [];
      return [{
        ruleId: r.id, title: r.title, category: r.id === "GO003" ? "reliability" : "security",
        severity: r.severity, line: i + 1, col: match.index + 1, evidence: line.trim(),
        explanation: "Padrão heurístico potencialmente arriscado; confirme o contexto e o fluxo dos dados.",
        recommendation: r.recommendation, suggestedDiff: null, noDiffReason: "A correção depende do contexto do projeto."
      } satisfies Finding];
    });
  });
}
