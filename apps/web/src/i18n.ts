import type { FallbackReason, InputType, Lang, ProviderErrorCode, Severity } from "./types";

export interface UiDictionary {
  appTitle: string;
  compactSubtitle: string;
  compactDemoNotice: string;
  showDetails: string;
  hideDetails: string;
  previousPage: string;
  nextPage: string;
  pageLabel: string;
  otherLanguage: string;
  appSubtitle: string;
  languageLabel: string;
  skipToContent: string;
  staticNoticeTitle: string;
  staticNoticeText: string;
  repositoryLink: string;
  portfolioLink: string;
  stepInput: string;
  stepMode: string;
  stepResult: string;
  footerText: string;
  examplesHeading: string;
  inputTypeLabel: string;
  languageFieldLabel: string;
  genericLanguage: string;
  profileHelp: string;
  editorLabel: string;
  editorPlaceholder: string;
  editorHelp: string;
  charactersLabel: string;
  uploadButton: string;
  modeHeading: string;
  modeDeterministic: string;
  modeServerAi: string;
  modeByok: string;
  modeDeterministicDesc: string;
  modeServerAiDesc: string;
  modeByokDesc: string;
  serverUnavailableBadge: string;
  byokProviderLabel: string;
  byokKeyLabel: string;
  byokKeyPlaceholder: string;
  byokModelLabel: string;
  byokModelHelp: string;
  byokClearKey: string;
  byokNoticeStatic: string;
  byokNoticeServer: string;
  consentLabel: string;
  consentRequiredError: string;
  analyzeButton: string;
  analyzingButton: string;
  clearButton: string;
  copyReportButton: string;
  downloadReportButton: string;
  copiedFeedback: string;
  emptyContentError: string;
  genericError: string;
  errorHeading: string;
  errorTechnicalLabel: string;
  useDeterministicButton: string;
  resultHeading: string;
  resultEmpty: string;
  resultSummary: string;
  scoreAriaLabel: string;
  scoreLabel: string;
  tokensLabel: string;
  cacheHitBadge: string;
  aiCompletedBadge: string;
  fallbackBadge: string;
  quotaLabel: string;
  findingsHeading: string;
  noFindings: string;
  evidenceLabel: string;
  explanationLabel: string;
  recommendationLabel: string;
  suggestedDiffLabel: string;
  noDiffReasonLabel: string;
  sourceLabel: string;
  sourceDeterministic: string;
  sourceAi: string;
  sourceMerged: string;
  lineLabel: string;
  historyHeading: string;
  historyEmpty: string;
  historyRefresh: string;
  openHistoryItem: string;
  inputTypes: Record<InputType, string>;
  severities: Record<Severity, string>;
  fallbackReasons: Record<Exclude<FallbackReason, null>, string>;
  providerErrors: Record<ProviderErrorCode, string>;
}

export const TRANSLATIONS: Record<Lang, UiDictionary> = {
  "pt-BR": {
    appTitle: "PromptGuard",
    compactSubtitle: "Auditoria de código e IA",
    compactDemoNotice: "Demo local · sem chave",
    showDetails: "Detalhes",
    hideDetails: "Ocultar",
    previousPage: "Anterior",
    nextPage: "Próxima",
    pageLabel: "Página",
    otherLanguage: "Outra",
    appSubtitle: "Analisador híbrido de código multilíngue e SQL, Dockerfile e prompts com motor determinístico e IA opcional.",
    languageLabel: "Idioma da interface",
    skipToContent: "Pular para o conteúdo",
    staticNoticeTitle: "Demo pública no GitHub Pages",
    staticNoticeText: "O motor determinístico roda no seu navegador, sem chave. A IA do servidor fica desativada nesta página estática; no BYOK, a chamada vai direto do navegador ao provedor e a chave nunca é salva.",
    repositoryLink: "Ver repositório",
    portfolioLink: "Portfólio do Felipe",
    stepInput: "Conteúdo",
    stepMode: "Modo de análise",
    stepResult: "Resultado",
    footerText: "PromptGuard — inspeção local primeiro; IA só com consentimento e sem persistir chaves.",
    examplesHeading: "Exemplos",
    inputTypeLabel: "Tipo de entrada",
    languageFieldLabel: "Linguagem / formato",
    genericLanguage: "Outra linguagem (segredos + IA)",
    profileHelp: "Regras heurísticas específicas por linguagem. Não é um compilador nem uma auditoria completa.",
    editorLabel: "Conteúdo para análise",
    editorPlaceholder: "Cole aqui seu código, SQL, Dockerfile ou system prompt...",
    editorHelp: "Segredos reconhecidos são mascarados antes de qualquer chamada de IA. Nunca cole credenciais reais.",
    charactersLabel: "{count} caracteres",
    uploadButton: "Enviar arquivo",
    modeHeading: "Modo de análise",
    modeDeterministic: "Somente determinístico (custo zero, sem envio externo)",
    modeServerAi: "IA do servidor (Groq, quota diária por IP)",
    modeByok: "BYOK (sua chave, usada apenas nesta requisição)",
    modeDeterministicDesc: "Roda no navegador, sem chave e sem enviar o conteúdo.",
    modeServerAiDesc: "Usa a chave configurada no back-end, quando ele está rodando.",
    modeByokDesc: "Sua chave, direto ao provedor, sem salvar.",
    serverUnavailableBadge: "Indisponível na demo",
    byokProviderLabel: "Provedor BYOK",
    byokKeyLabel: "Chave de API (não será salva)",
    byokKeyPlaceholder: "Cole sua chave apenas para esta requisição",
    byokModelLabel: "Modelo (opcional)",
    byokModelHelp: "No Groq, o padrão atual é openai/gpt-oss-120b. Os antigos llama-3.3-70b-versatile e llama-3.1-8b-instant foram descontinuados em 16/08/2026.",
    byokClearKey: "Limpar chave",
    byokNoticeStatic: "Nesta demo, sua chave fica só na memória desta aba e vai direto do navegador ao provedor. Ela nunca é salva nem passa por um servidor do PromptGuard.",
    byokNoticeServer: "Privacidade: a chave BYOK é enviada somente no header x-byok-key desta requisição. Nunca é salva, registrada em log ou devolvida na resposta.",
    consentLabel: "Entendo que o conteúdo mascarado será enviado ao provedor externo de IA selecionado.",
    consentRequiredError: "Confirme o consentimento antes de enviar conteúdo para um provedor externo de IA.",
    analyzeButton: "Analisar",
    analyzingButton: "Analisando...",
    clearButton: "Limpar",
    copyReportButton: "Copiar relatório JSON",
    downloadReportButton: "Baixar relatório JSON",
    copiedFeedback: "Relatório copiado.",
    emptyContentError: "Insira ou selecione um conteúdo para analisar.",
    genericError: "Não foi possível concluir a análise. Verifique se a API está acessível.",
    errorHeading: "A análise não foi concluída",
    errorTechnicalLabel: "Detalhe técnico",
    useDeterministicButton: "Analisar só com o motor determinístico",
    resultHeading: "Resultado da análise",
    resultEmpty: "Cole um conteúdo ou abra um exemplo e execute a análise. O score e os achados aparecem aqui.",
    resultSummary: "Análise concluída. Score {score} de 100, com {count} achados.",
    scoreAriaLabel: "Score {score} de 100",
    scoreLabel: "Score",
    tokensLabel: "Estimativa de tokens",
    cacheHitBadge: "Cache hit (sem consumir quota de IA)",
    aiCompletedBadge: "Análise híbrida com IA concluída",
    fallbackBadge: "Fallback determinístico ativo",
    quotaLabel: "Quota de IA restante",
    findingsHeading: "Achados",
    noFindings: "Nenhum achado detectado pelas regras aplicadas.",
    evidenceLabel: "Evidência",
    explanationLabel: "Risco",
    recommendationLabel: "Recomendação",
    suggestedDiffLabel: "Diff sugerido",
    noDiffReasonLabel: "Sem diff automático",
    sourceLabel: "Origem",
    sourceDeterministic: "Determinístico",
    sourceAi: "IA",
    sourceMerged: "Mesclado",
    lineLabel: "linha {line}",
    historyHeading: "Histórico recente",
    historyEmpty: "Nenhuma análise registrada ainda.",
    historyRefresh: "Atualizar",
    openHistoryItem: "Abrir",
    providerErrors: {
      auth: "O provedor recusou a chave. Confira se ela foi copiada inteira, sem espaços, e se pertence ao provedor selecionado.",
      model_access: "Sua conta não tem acesso a este modelo. Troque para um modelo disponível na sua conta — no Groq, use openai/gpt-oss-120b ou openai/gpt-oss-20b.",
      model_not_found: "Este modelo não existe mais ou foi descontinuado pelo provedor. No Groq, use openai/gpt-oss-120b ou openai/gpt-oss-20b.",
      rate_limit: "Limite de requisições ou quota do provedor atingido. Aguarde um pouco e tente de novo; o motor determinístico continua disponível.",
      bad_request: "O provedor recusou a requisição. Confira o modelo informado e reduza o conteúdo se ele estiver muito grande.",
      provider_unavailable: "O provedor está instável ou indisponível agora. Tente novamente em alguns minutos.",
      network: "Não foi possível alcançar o provedor a partir do navegador. Confira a conexão e tente de novo.",
      timeout: "O provedor demorou demais para responder. Tente novamente ou use o motor determinístico.",
      invalid_json: "A IA respondeu fora do formato esperado. Tente novamente; se persistir, troque de modelo.",
      validation_failed: "A resposta da IA não passou na validação dos achados. Tente novamente ou use outro modelo.",
      unknown: "O provedor retornou um erro inesperado. Tente novamente ou use o motor determinístico."
    },
    inputTypes: {
      code: "Código",
      sql: "SQL",
      dockerfile: "Dockerfile",
      prompt: "Prompt / AGENTS.md"
    },
    severities: {
      critical: "Crítica",
      high: "Alta",
      medium: "Média",
      low: "Baixa",
      info: "Info"
    },
    fallbackReasons: {
      ai_disabled_no_key: "IA do servidor desabilitada (sem chave configurada). Relatório determinístico completo entregue.",
      quota_exceeded: "Quota diária de IA por IP esgotada. Relatório determinístico completo entregue.",
      provider_rate_limited: "Provedor de IA limitou requisições (429). Relatório determinístico completo entregue.",
      provider_timeout: "Tempo limite do provedor de IA excedido. Relatório determinístico completo entregue.",
      provider_error: "Erro ao comunicar com o provedor de IA. Relatório determinístico completo entregue.",
      invalid_ai_json: "A resposta da IA não veio em JSON válido. Relatório determinístico completo entregue.",
      validation_failed: "A resposta da IA não passou na validação de segurança. Relatório determinístico completo entregue.",
      byok_invalid_endpoint: "Endpoint local BYOK recusado pela política de segurança/SSRF. Relatório determinístico completo entregue.",
      byok_missing_key: "Chave BYOK não informada para o provedor selecionado. Relatório determinístico completo entregue.",
      redis_unavailable: "Serviço de quota temporariamente indisponível. Relatório determinístico completo entregue."
    }
  },
  "en": {
    appTitle: "PromptGuard",
    compactSubtitle: "Code and AI auditing",
    compactDemoNotice: "Local demo · no key",
    showDetails: "Details",
    hideDetails: "Hide",
    previousPage: "Previous",
    nextPage: "Next",
    pageLabel: "Page",
    otherLanguage: "Other",
    appSubtitle: "Hybrid analyzer for multi-language code and SQL, Dockerfiles, and prompts with a deterministic engine and optional AI.",
    languageLabel: "Interface language",
    skipToContent: "Skip to content",
    staticNoticeTitle: "Public GitHub Pages demo",
    staticNoticeText: "The deterministic engine runs in your browser, with no key. Server AI is disabled on this static page; with BYOK, the call goes straight from your browser to the provider and the key is never saved.",
    repositoryLink: "View repository",
    portfolioLink: "Felipe's portfolio",
    stepInput: "Content",
    stepMode: "Analysis mode",
    stepResult: "Result",
    footerText: "PromptGuard — local inspection first; AI only with consent and without persisting keys.",
    examplesHeading: "Examples",
    inputTypeLabel: "Input type",
    languageFieldLabel: "Language / format",
    genericLanguage: "Other language (secrets + AI)",
    profileHelp: "Language-specific heuristic rules. This is not a compiler or a complete audit.",
    editorLabel: "Content to analyze",
    editorPlaceholder: "Paste your code, SQL, Dockerfile, or system prompt here...",
    editorHelp: "Recognized secrets are masked before any AI call. Never paste real credentials.",
    charactersLabel: "{count} characters",
    uploadButton: "Upload file",
    modeHeading: "Analysis mode",
    modeDeterministic: "Deterministic only (zero cost, no external call)",
    modeServerAi: "Server AI (Groq, daily IP quota)",
    modeByok: "BYOK (your key, used for this request only)",
    modeDeterministicDesc: "Runs in your browser, with no key and without sending the content.",
    modeServerAiDesc: "Uses the key configured on the back end, when it is running.",
    modeByokDesc: "Your key, straight to the provider, never saved.",
    serverUnavailableBadge: "Unavailable in the demo",
    byokProviderLabel: "BYOK provider",
    byokKeyLabel: "API key (never stored)",
    byokKeyPlaceholder: "Paste your key for this request only",
    byokModelLabel: "Model (optional)",
    byokModelHelp: "On Groq, the current default is openai/gpt-oss-120b. The old llama-3.3-70b-versatile and llama-3.1-8b-instant models were decommissioned on 2026-08-16.",
    byokClearKey: "Clear key",
    byokNoticeStatic: "In this demo, your key stays only in this tab's memory and goes straight from your browser to the provider. It is never saved and never passes through a PromptGuard server.",
    byokNoticeServer: "Privacy: your BYOK key is sent only in the x-byok-key header of this request. It is never saved, logged, or echoed back.",
    consentLabel: "I understand that masked content will be sent to the selected external AI provider.",
    consentRequiredError: "Please confirm consent before sending content to an external AI provider.",
    analyzeButton: "Analyze",
    analyzingButton: "Analyzing...",
    clearButton: "Clear",
    copyReportButton: "Copy JSON report",
    downloadReportButton: "Download JSON report",
    copiedFeedback: "Report copied.",
    emptyContentError: "Enter or select content to analyze.",
    genericError: "Could not complete the analysis. Check if the API is reachable.",
    errorHeading: "The analysis did not finish",
    errorTechnicalLabel: "Technical detail",
    useDeterministicButton: "Analyze with the deterministic engine only",
    resultHeading: "Analysis result",
    resultEmpty: "Paste some content or open an example and run the analysis. The score and findings will appear here.",
    resultSummary: "Analysis complete. Score {score} out of 100, with {count} findings.",
    scoreAriaLabel: "Score {score} out of 100",
    scoreLabel: "Score",
    tokensLabel: "Token estimate",
    cacheHitBadge: "Cache hit (did not consume AI quota)",
    aiCompletedBadge: "Hybrid AI analysis completed",
    fallbackBadge: "Deterministic fallback active",
    quotaLabel: "Remaining AI quota",
    findingsHeading: "Findings",
    noFindings: "No findings detected by the applied rules.",
    evidenceLabel: "Evidence",
    explanationLabel: "Risk",
    recommendationLabel: "Recommendation",
    suggestedDiffLabel: "Suggested diff",
    noDiffReasonLabel: "No automatic diff",
    sourceLabel: "Source",
    sourceDeterministic: "Deterministic",
    sourceAi: "AI",
    sourceMerged: "Merged",
    lineLabel: "line {line}",
    historyHeading: "Recent history",
    historyEmpty: "No analyses recorded yet.",
    historyRefresh: "Refresh",
    openHistoryItem: "Open",
    providerErrors: {
      auth: "The provider rejected the key. Check that it was copied in full, with no spaces, and that it belongs to the selected provider.",
      model_access: "Your account does not have access to this model. Switch to a model available on your account — on Groq, use openai/gpt-oss-120b or openai/gpt-oss-20b.",
      model_not_found: "This model no longer exists or was decommissioned by the provider. On Groq, use openai/gpt-oss-120b or openai/gpt-oss-20b.",
      rate_limit: "Provider rate limit or quota reached. Wait a bit and try again; the deterministic engine is still available.",
      bad_request: "The provider rejected the request. Check the model name and shorten the content if it is very large.",
      provider_unavailable: "The provider is unstable or unavailable right now. Try again in a few minutes.",
      network: "The browser could not reach the provider. Check your connection and try again.",
      timeout: "The provider took too long to respond. Try again or use the deterministic engine.",
      invalid_json: "The AI replied outside the expected format. Try again; if it persists, switch models.",
      validation_failed: "The AI response did not pass findings validation. Try again or use another model.",
      unknown: "The provider returned an unexpected error. Try again or use the deterministic engine."
    },
    inputTypes: {
      code: "Code",
      sql: "SQL",
      dockerfile: "Dockerfile",
      prompt: "Prompt / AGENTS.md"
    },
    severities: {
      critical: "Critical",
      high: "High",
      medium: "Medium",
      low: "Low",
      info: "Info"
    },
    fallbackReasons: {
      ai_disabled_no_key: "Server AI is disabled (no key configured). Full deterministic report delivered.",
      quota_exceeded: "Daily AI quota per IP exceeded. Full deterministic report delivered.",
      provider_rate_limited: "AI provider rate limited the request (429). Full deterministic report delivered.",
      provider_timeout: "AI provider request timed out. Full deterministic report delivered.",
      provider_error: "Error communicating with the AI provider. Full deterministic report delivered.",
      invalid_ai_json: "AI response was not valid JSON. Full deterministic report delivered.",
      validation_failed: "AI response failed strict security validation. Full deterministic report delivered.",
      byok_invalid_endpoint: "Local BYOK endpoint rejected by security/SSRF policy. Full deterministic report delivered.",
      byok_missing_key: "BYOK key missing for the selected provider. Full deterministic report delivered.",
      redis_unavailable: "Quota service temporarily unavailable. Full deterministic report delivered."
    }
  },
  "es": {
    appTitle: "PromptGuard",
    compactSubtitle: "Auditoría de código e IA",
    compactDemoNotice: "Demo local · sin clave",
    showDetails: "Detalles",
    hideDetails: "Ocultar",
    previousPage: "Anterior",
    nextPage: "Siguiente",
    pageLabel: "Página",
    otherLanguage: "Otro",
    appSubtitle: "Analizador híbrido de código multilingüe y SQL, Dockerfile y prompts con motor determinístico e IA opcional.",
    languageLabel: "Idioma de la interfaz",
    skipToContent: "Saltar al contenido",
    staticNoticeTitle: "Demo pública en GitHub Pages",
    staticNoticeText: "El motor determinista se ejecuta en tu navegador, sin clave. La IA del servidor está desactivada en esta página estática; con BYOK, la llamada va directa del navegador al proveedor y la clave nunca se guarda.",
    repositoryLink: "Ver repositorio",
    portfolioLink: "Portafolio de Felipe",
    stepInput: "Contenido",
    stepMode: "Modo de análisis",
    stepResult: "Resultado",
    footerText: "PromptGuard — inspección local primero; IA solo con consentimiento y sin persistir claves.",
    examplesHeading: "Ejemplos",
    inputTypeLabel: "Tipo de entrada",
    languageFieldLabel: "Lenguaje / formato",
    genericLanguage: "Otro lenguaje (secretos + IA)",
    profileHelp: "Reglas heurísticas específicas por lenguaje. No es un compilador ni una auditoría completa.",
    editorLabel: "Contenido para analizar",
    editorPlaceholder: "Pega aquí tu código, SQL, Dockerfile o system prompt...",
    editorHelp: "Los secretos reconocidos se enmascaran antes de cualquier llamada de IA. Nunca pegues credenciales reales.",
    charactersLabel: "{count} caracteres",
    uploadButton: "Subir archivo",
    modeHeading: "Modo de análisis",
    modeDeterministic: "Solo determinístico (costo cero, sin envío externo)",
    modeServerAi: "IA del servidor (Groq, cuota diaria por IP)",
    modeByok: "BYOK (tu clave, usada solo en esta solicitud)",
    modeDeterministicDesc: "Se ejecuta en tu navegador, sin clave y sin enviar el contenido.",
    modeServerAiDesc: "Usa la clave configurada en el back-end, cuando está en marcha.",
    modeByokDesc: "Tu clave, directa al proveedor, sin guardarla.",
    serverUnavailableBadge: "No disponible en la demo",
    byokProviderLabel: "Proveedor BYOK",
    byokKeyLabel: "Clave de API (no se guarda)",
    byokKeyPlaceholder: "Pega tu clave solo para esta solicitud",
    byokModelLabel: "Modelo (opcional)",
    byokModelHelp: "En Groq, el valor predeterminado actual es openai/gpt-oss-120b. Los antiguos llama-3.3-70b-versatile y llama-3.1-8b-instant se descontinuaron el 16/08/2026.",
    byokClearKey: "Borrar clave",
    byokNoticeStatic: "En esta demo, tu clave queda solo en la memoria de esta pestaña y va directa del navegador al proveedor. Nunca se guarda ni pasa por un servidor de PromptGuard.",
    byokNoticeServer: "Privacidad: la clave BYOK se envía solo en el encabezado x-byok-key de esta solicitud. Nunca se guarda, se registra ni se devuelve en la respuesta.",
    consentLabel: "Entiendo que el contenido enmascarado se enviará al proveedor externo de IA seleccionado.",
    consentRequiredError: "Confirma el consentimiento antes de enviar contenido a un proveedor externo de IA.",
    analyzeButton: "Analizar",
    analyzingButton: "Analizando...",
    clearButton: "Limpiar",
    copyReportButton: "Copiar informe JSON",
    downloadReportButton: "Descargar informe JSON",
    copiedFeedback: "Informe copiado.",
    emptyContentError: "Ingresa o selecciona contenido para analizar.",
    genericError: "No se pudo completar el análisis. Verifica si la API está disponible.",
    errorHeading: "El análisis no terminó",
    errorTechnicalLabel: "Detalle técnico",
    useDeterministicButton: "Analizar solo con el motor determinista",
    resultHeading: "Resultado del análisis",
    resultEmpty: "Pega un contenido o abre un ejemplo y ejecuta el análisis. La puntuación y los hallazgos aparecerán aquí.",
    resultSummary: "Análisis completado. Puntuación {score} de 100, con {count} hallazgos.",
    scoreAriaLabel: "Puntuación {score} de 100",
    scoreLabel: "Puntuación",
    tokensLabel: "Estimación de tokens",
    cacheHitBadge: "Cache hit (no consumió cuota de IA)",
    aiCompletedBadge: "Análisis híbrido con IA completado",
    fallbackBadge: "Fallback determinístico activo",
    quotaLabel: "Cuota de IA restante",
    findingsHeading: "Hallazgos",
    noFindings: "No se detectaron hallazgos con las reglas aplicadas.",
    evidenceLabel: "Evidencia",
    explanationLabel: "Riesgo",
    recommendationLabel: "Recomendación",
    suggestedDiffLabel: "Diff sugerido",
    noDiffReasonLabel: "Sin diff automático",
    sourceLabel: "Origen",
    sourceDeterministic: "Determinístico",
    sourceAi: "IA",
    sourceMerged: "Fusionado",
    lineLabel: "línea {line}",
    historyHeading: "Historial reciente",
    historyEmpty: "Aún no hay análisis registrados.",
    historyRefresh: "Actualizar",
    openHistoryItem: "Abrir",
    providerErrors: {
      auth: "El proveedor rechazó la clave. Comprueba que se copió completa, sin espacios, y que pertenece al proveedor seleccionado.",
      model_access: "Tu cuenta no tiene acceso a este modelo. Cambia a un modelo disponible en tu cuenta: en Groq, usa openai/gpt-oss-120b u openai/gpt-oss-20b.",
      model_not_found: "Este modelo ya no existe o el proveedor lo descontinuó. En Groq, usa openai/gpt-oss-120b u openai/gpt-oss-20b.",
      rate_limit: "Se alcanzó el límite de solicitudes o la cuota del proveedor. Espera un poco e inténtalo de nuevo; el motor determinista sigue disponible.",
      bad_request: "El proveedor rechazó la solicitud. Comprueba el modelo indicado y acorta el contenido si es muy grande.",
      provider_unavailable: "El proveedor está inestable o no disponible ahora. Inténtalo de nuevo en unos minutos.",
      network: "El navegador no pudo llegar al proveedor. Comprueba tu conexión e inténtalo de nuevo.",
      timeout: "El proveedor tardó demasiado en responder. Inténtalo de nuevo o usa el motor determinista.",
      invalid_json: "La IA respondió fuera del formato esperado. Inténtalo de nuevo; si persiste, cambia de modelo.",
      validation_failed: "La respuesta de la IA no superó la validación de hallazgos. Inténtalo de nuevo o usa otro modelo.",
      unknown: "El proveedor devolvió un error inesperado. Inténtalo de nuevo o usa el motor determinista."
    },
    inputTypes: {
      code: "Código",
      sql: "SQL",
      dockerfile: "Dockerfile",
      prompt: "Prompt / AGENTS.md"
    },
    severities: {
      critical: "Crítica",
      high: "Alta",
      medium: "Media",
      low: "Baja",
      info: "Info"
    },
    fallbackReasons: {
      ai_disabled_no_key: "IA del servidor deshabilitada (sin clave). Se entregó el informe determinístico completo.",
      quota_exceeded: "Cuota diaria de IA por IP agotada. Se entregó el informe determinístico completo.",
      provider_rate_limited: "El proveedor de IA limitó solicitudes (429). Se entregó el informe determinístico completo.",
      provider_timeout: "Tiempo de espera del proveedor de IA agotado. Se entregó el informe determinístico completo.",
      provider_error: "Error al comunicarse con el proveedor de IA. Se entregó el informe determinístico completo.",
      invalid_ai_json: "La respuesta de la IA no fue JSON válido. Se entregó el informe determinístico completo.",
      validation_failed: "La respuesta de la IA no superó la validación de seguridad. Se entregó el informe determinístico completo.",
      byok_invalid_endpoint: "Endpoint local BYOK rechazado por la política SSRF. Se entregó el informe determinístico completo.",
      byok_missing_key: "Falta la clave BYOK para el proveedor seleccionado. Se entregó el informe determinístico completo.",
      redis_unavailable: "Servicio de cuotas no disponible temporalmente. Se entregó el informe determinístico completo."
    }
  },
  "fr": {
    appTitle: "PromptGuard",
    compactSubtitle: "Audit de code et IA",
    compactDemoNotice: "Démo locale · sans clé",
    showDetails: "Détails",
    hideDetails: "Masquer",
    previousPage: "Précédent",
    nextPage: "Suivant",
    pageLabel: "Page",
    otherLanguage: "Autre",
    appSubtitle: "Analyseur hybride de code multilangage et SQL, Dockerfile et prompts avec moteur déterministe et IA optionnelle.",
    languageLabel: "Langue de l'interface",
    skipToContent: "Aller au contenu",
    staticNoticeTitle: "Démo publique sur GitHub Pages",
    staticNoticeText: "Le moteur déterministe tourne dans votre navigateur, sans clé. L'IA du serveur est désactivée sur cette page statique ; en BYOK, l'appel va directement du navigateur au fournisseur et la clé n'est jamais enregistrée.",
    repositoryLink: "Voir le dépôt",
    portfolioLink: "Portfolio de Felipe",
    stepInput: "Contenu",
    stepMode: "Mode d'analyse",
    stepResult: "Résultat",
    footerText: "PromptGuard — inspection locale d'abord ; IA uniquement avec consentement et sans persister les clés.",
    examplesHeading: "Exemples",
    inputTypeLabel: "Type d'entrée",
    languageFieldLabel: "Langage / format",
    genericLanguage: "Autre langage (secrets + IA)",
    profileHelp: "Règles heuristiques propres au langage. Ce n’est ni un compilateur ni un audit complet.",
    editorLabel: "Contenu à analyser",
    editorPlaceholder: "Collez ici votre code, SQL, Dockerfile ou system prompt...",
    editorHelp: "Les secrets reconnus sont masqués avant tout appel à l'IA. Ne collez jamais de vrais identifiants.",
    charactersLabel: "{count} caractères",
    uploadButton: "Envoyer un fichier",
    modeHeading: "Mode d'analyse",
    modeDeterministic: "Déterministe uniquement (coût zéro, aucun envoi externe)",
    modeServerAi: "IA du serveur (Groq, quota quotidien par IP)",
    modeByok: "BYOK (votre clé, utilisée uniquement pour cette requête)",
    modeDeterministicDesc: "Tourne dans votre navigateur, sans clé et sans envoyer le contenu.",
    modeServerAiDesc: "Utilise la clé configurée sur le back-end, lorsqu'il tourne.",
    modeByokDesc: "Votre clé, directement au fournisseur, sans l'enregistrer.",
    serverUnavailableBadge: "Indisponible dans la démo",
    byokProviderLabel: "Fournisseur BYOK",
    byokKeyLabel: "Clé API (jamais sauvegardée)",
    byokKeyPlaceholder: "Collez votre clé uniquement pour cette requête",
    byokModelLabel: "Modèle (optionnel)",
    byokModelHelp: "Chez Groq, la valeur par défaut actuelle est openai/gpt-oss-120b. Les anciens llama-3.3-70b-versatile et llama-3.1-8b-instant ont été retirés le 16/08/2026.",
    byokClearKey: "Effacer la clé",
    byokNoticeStatic: "Dans cette démo, votre clé reste uniquement dans la mémoire de cet onglet et va directement du navigateur au fournisseur. Elle n'est jamais enregistrée et ne passe par aucun serveur PromptGuard.",
    byokNoticeServer: "Confidentialité : la clé BYOK est envoyée uniquement dans l'en-tête x-byok-key de cette requête. Elle n'est jamais enregistrée, journalisée ni renvoyée dans la réponse.",
    consentLabel: "Je comprends que le contenu masqué sera envoyé au fournisseur d'IA externe sélectionné.",
    consentRequiredError: "Veuillez confirmer votre consentement avant d'envoyer du contenu à un fournisseur externe.",
    analyzeButton: "Analyser",
    analyzingButton: "Analyse en cours...",
    clearButton: "Effacer",
    copyReportButton: "Copier le rapport JSON",
    downloadReportButton: "Télécharger le rapport JSON",
    copiedFeedback: "Rapport copié.",
    emptyContentError: "Saisissez ou sélectionnez un contenu à analyser.",
    genericError: "Impossible de terminer l'analyse. Vérifiez que l'API est accessible.",
    errorHeading: "L'analyse ne s'est pas terminée",
    errorTechnicalLabel: "Détail technique",
    useDeterministicButton: "Analyser avec le moteur déterministe uniquement",
    resultHeading: "Résultat de l'analyse",
    resultEmpty: "Collez un contenu ou ouvrez un exemple, puis lancez l'analyse. Le score et les constats apparaîtront ici.",
    resultSummary: "Analyse terminée. Score {score} sur 100, avec {count} constats.",
    scoreAriaLabel: "Score {score} sur 100",
    scoreLabel: "Score",
    tokensLabel: "Estimation de tokens",
    cacheHitBadge: "Cache hit (quota IA non consommé)",
    aiCompletedBadge: "Analyse hybride avec IA terminée",
    fallbackBadge: "Fallback déterministe actif",
    quotaLabel: "Quota IA restant",
    findingsHeading: "Constats",
    noFindings: "Aucun constat détecté par les règles appliquées.",
    evidenceLabel: "Preuve",
    explanationLabel: "Risque",
    recommendationLabel: "Recommandation",
    suggestedDiffLabel: "Diff suggéré",
    noDiffReasonLabel: "Pas de diff automatique",
    sourceLabel: "Source",
    sourceDeterministic: "Déterministe",
    sourceAi: "IA",
    sourceMerged: "Fusionné",
    lineLabel: "ligne {line}",
    historyHeading: "Historique récent",
    historyEmpty: "Aucune analyse enregistrée pour le moment.",
    historyRefresh: "Actualiser",
    openHistoryItem: "Ouvrir",
    providerErrors: {
      auth: "Le fournisseur a refusé la clé. Vérifiez qu'elle a été copiée en entier, sans espaces, et qu'elle appartient au fournisseur sélectionné.",
      model_access: "Votre compte n'a pas accès à ce modèle. Choisissez un modèle disponible sur votre compte : chez Groq, utilisez openai/gpt-oss-120b ou openai/gpt-oss-20b.",
      model_not_found: "Ce modèle n'existe plus ou a été retiré par le fournisseur. Chez Groq, utilisez openai/gpt-oss-120b ou openai/gpt-oss-20b.",
      rate_limit: "Limite de requêtes ou quota du fournisseur atteint. Attendez un peu et réessayez ; le moteur déterministe reste disponible.",
      bad_request: "Le fournisseur a refusé la requête. Vérifiez le nom du modèle et raccourcissez le contenu s'il est très grand.",
      provider_unavailable: "Le fournisseur est instable ou indisponible pour le moment. Réessayez dans quelques minutes.",
      network: "Le navigateur n'a pas pu joindre le fournisseur. Vérifiez votre connexion et réessayez.",
      timeout: "Le fournisseur a mis trop de temps à répondre. Réessayez ou utilisez le moteur déterministe.",
      invalid_json: "L'IA a répondu hors du format attendu. Réessayez ; si cela persiste, changez de modèle.",
      validation_failed: "La réponse de l'IA n'a pas passé la validation des constats. Réessayez ou utilisez un autre modèle.",
      unknown: "Le fournisseur a renvoyé une erreur inattendue. Réessayez ou utilisez le moteur déterministe."
    },
    inputTypes: {
      code: "Code",
      sql: "SQL",
      dockerfile: "Dockerfile",
      prompt: "Prompt / AGENTS.md"
    },
    severities: {
      critical: "Critique",
      high: "Élevée",
      medium: "Moyenne",
      low: "Faible",
      info: "Info"
    },
    fallbackReasons: {
      ai_disabled_no_key: "IA du serveur désactivée (aucune clé). Rapport déterministe complet fourni.",
      quota_exceeded: "Quota quotidien d'IA par IP atteint. Rapport déterministe complet fourni.",
      provider_rate_limited: "Le fournisseur d'IA a limité la requête (429). Rapport déterministe complet fourni.",
      provider_timeout: "Délai d'attente du fournisseur d'IA dépassé. Rapport déterministe complet fourni.",
      provider_error: "Erreur de communication avec le fournisseur d'IA. Rapport déterministe complet fourni.",
      invalid_ai_json: "La réponse de l'IA n'est pas un JSON valide. Rapport déterministe complet fourni.",
      validation_failed: "La réponse de l'IA a échoué à la validation de sécurité. Rapport déterministe complet fourni.",
      byok_invalid_endpoint: "Endpoint local BYOK refusé par la politique SSRF. Rapport déterministe complet fourni.",
      byok_missing_key: "Clé BYOK manquante pour le fournisseur sélectionné. Rapport déterministe complet fourni.",
      redis_unavailable: "Service de quota temporairement indisponible. Rapport déterministe complet fourni."
    }
  }
};


export const STATIC_DEMO_NOTICE: Record<Lang, { title: string; body: string; repo: string }> = {
  "pt-BR": {
    title: "Demo pública no navegador (custo zero)",
    body: "O motor determinístico roda 100% neste navegador, sem chave e sem enviar seu conteúdo a nenhum servidor. BYOK é opcional: sua chave fica só em memória, nunca é salva, e a chamada vai direto do navegador ao provedor escolhido. IA do servidor, histórico, cache, quota e banco de dados exigem o back-end do repositório rodando à parte — por isso o modo IA do servidor e o histórico ficam desativados aqui.",
    repo: "Ver o repositório e como rodar o back-end"
  },
  en: {
    title: "Public in-browser demo (zero cost)",
    body: "The deterministic engine runs 100% in this browser, with no key and without sending your content to any server. BYOK is optional: your key stays in memory only, is never saved, and the call goes straight from your browser to the chosen provider. Server AI, history, cache, quota and the database require the repository back-end running separately — so server-AI mode and history are disabled here.",
    repo: "See the repository and how to run the back-end"
  },
  es: {
    title: "Demo pública en el navegador (costo cero)",
    body: "El motor determinista funciona 100% en este navegador, sin clave y sin enviar tu contenido a ningún servidor. BYOK es opcional: tu clave queda solo en memoria, nunca se guarda, y la llamada va directo del navegador al proveedor elegido. La IA del servidor, el historial, la caché, la cuota y la base de datos exigen el back-end del repositorio ejecutándose por separado; por eso el modo IA del servidor y el historial están desactivados aquí.",
    repo: "Ver el repositorio y cómo ejecutar el back-end"
  },
  fr: {
    title: "Démo publique dans le navigateur (coût zéro)",
    body: "Le moteur déterministe tourne à 100 % dans ce navigateur, sans clé et sans envoyer votre contenu à aucun serveur. BYOK est optionnel : votre clé reste uniquement en mémoire, n'est jamais enregistrée, et l'appel va directement du navigateur au fournisseur choisi. L'IA du serveur, l'historique, le cache, le quota et la base de données exigent le back-end du dépôt exécuté séparément ; le mode IA du serveur et l'historique sont donc désactivés ici.",
    repo: "Voir le dépôt et comment exécuter le back-end"
  }
};
