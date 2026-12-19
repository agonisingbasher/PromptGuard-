import { useEffect, useRef, useState, type ChangeEvent } from "react";
import { fetchAnalysisById, fetchHistory, IS_STATIC_DEMO, ProviderError, runAnalysis } from "./api";
import { QUICK_EXAMPLES } from "./examples";
import { STATIC_DEMO_NOTICE, TRANSLATIONS } from "./i18n";
import { PagedPills } from "./PagedPills";
import type {
  AnalysisHistoryItemDto,
  AnalysisMode,
  AnalysisResponseDto,
  ByokProvider,
  InputType,
  Lang,
  Severity
} from "./types";

const LANG_STORAGE_KEY = "promptguard_ui_lang";

import { CODE_LANGUAGES, detectFileLanguage, DEFAULT_BYOK_MODELS } from "@promptguard/shared";

function getInitialLang(): Lang {
  const params = new URLSearchParams(window.location.search);
  const fromUrl = params.get("lang");
  if (fromUrl === "pt-BR" || fromUrl === "en" || fromUrl === "es" || fromUrl === "fr") {
    return fromUrl;
  }
  let saved;
  try { saved = window.localStorage.getItem(LANG_STORAGE_KEY); } catch { return "pt-BR"; }
  if (saved === "pt-BR" || saved === "en" || saved === "es" || saved === "fr") {
    return saved;
  }
  return "pt-BR";
}

const SEVERITY_BADGE_CLASSES: Record<Severity, string> = {
  critical: "bg-red-900/70 text-red-100 border-red-500/60",
  high: "bg-orange-900/70 text-orange-100 border-orange-500/60",
  medium: "bg-amber-900/70 text-amber-100 border-amber-500/60",
  low: "bg-sky-900/70 text-sky-100 border-sky-500/60",
  info: "bg-slate-800 text-slate-200 border-slate-600"
};

const BYOK_MODEL_SUGGESTIONS: Record<ByokProvider, string[]> = {
  groq: ["openai/gpt-oss-120b", "openai/gpt-oss-20b"],
  openai: ["gpt-4o-mini"],
  anthropic: ["claude-3-5-haiku-latest"],
  google: ["gemini-2.0-flash"],
  openrouter: ["meta-llama/llama-3.3-70b-instruct:free"]
};

function fillTemplate(template: string, values: Record<string, string | number>): string {
  return Object.entries(values).reduce(
    (text, [key, value]) => text.replaceAll("{" + key + "}", String(value)),
    template
  );
}

export function App() {
  const [lang, setLang] = useState<Lang>(getInitialLang);
  const t = TRANSLATIONS[lang];

  const [inputType, setInputType] = useState<InputType>("code");
  const [language, setLanguage] = useState("typescript");
  const [demoExpanded, setDemoExpanded] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [content, setContent] = useState("");
  const [mode, setMode] = useState<AnalysisMode>("deterministic");
  const [consentExternalAi, setConsentExternalAi] = useState(false);

  // BYOK: mantido exclusivamente em memória de estado React; nunca salvo em storage/URL
  const [byokProvider, setByokProvider] = useState<ByokProvider>("groq");
  const [byokKey, setByokKey] = useState("");
  const [byokModel, setByokModel] = useState<string>(DEFAULT_BYOK_MODELS.groq);


  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<{ message: string; technical: string | null; code: string | null } | null>(null);
  const [copied, setCopied] = useState(false);
  const [result, setResult] = useState<AnalysisResponseDto | null>(null);
  const [history, setHistory] = useState<AnalysisHistoryItemDto[]>([]);
  const resultHeadingRef = useRef<HTMLHeadingElement>(null);
  const errorRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    document.documentElement.lang = lang;
    try { window.localStorage.setItem(LANG_STORAGE_KEY, lang); } catch { /* React keeps lang in memory */ }
  }, [lang]);

  const loadHistory = async () => {
    try {
      const data = await fetchHistory(10);
      setHistory(data.items);
    } catch {
      // Histórico é auxiliar; não bloqueia o uso do editor
    }
  };

  useEffect(() => {
    void loadHistory();
  }, []);

  const handleModeChange = (nextMode: AnalysisMode) => {
    setMode(nextMode);
    if (nextMode !== "byok") {
      setByokKey("");

    }
  };

  const handleProviderChange = (nextProvider: ByokProvider) => {
    setByokProvider(nextProvider);
    setByokModel(DEFAULT_BYOK_MODELS[nextProvider]);
    setByokKey("");

  };

  const handleInputTypeChange = (next: InputType) => {
    if (next === inputType) return;
    setInputType(next);
    setLanguage(next === "code" ? "typescript" : next === "prompt" ? "markdown" : next);
  };

  const handleApplyExample = (exampleId: string) => {
    const sample = QUICK_EXAMPLES.find((ex) => ex.id === exampleId);
    if (!sample) return;
    setInputType(sample.inputType);
    setLanguage(sample.language);
    setContent(sample.content);
    setError(null);
  };

  const handleFileUpload = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const detected = detectFileLanguage(file.name);
    if (detected) { setInputType(detected.inputType); setLanguage(detected.language); }
    setContent(text.slice(0, 200000));
    event.target.value = "";
  };

  const handleAnalyze = async (e?: React.FormEvent, modeOverride?: AnalysisMode) => {
    e?.preventDefault();
    const effectiveMode = modeOverride ?? mode;
    if (modeOverride) setMode(modeOverride);
    setError(null);
    setCopied(false);

    if (!content.trim()) {
      setError({ message: t.emptyContentError, technical: null, code: null });
      return;
    }

    const useAi = effectiveMode !== "deterministic";
    const needsConsent = useAi;
    if (needsConsent && !consentExternalAi) {
      setError({ message: t.consentRequiredError, technical: null, code: null });
      return;
    }

    setLoading(true);
    try {
      const response = await runAnalysis({
        inputType,
        language: language.trim() || inputType,
        content,
        useAi,
        consentExternalAi,
        ...(effectiveMode === "byok"
          ? {
              byokProvider,
              byokModel: byokModel.trim() || undefined,
              byokKey: byokKey.trim() || undefined
            }
          : {})
      });
      setResult(response);
      if (effectiveMode === "byok") setByokKey("");
      requestAnimationFrame(() => resultHeadingRef.current?.focus());
      void loadHistory();
    } catch (err) {
      if (err instanceof ProviderError) {
        if (err.code === "auth" || err.code === "model_access") setByokKey("");
        const technicalParts = [err.provider, err.model, err.status ? "HTTP " + err.status : null, err.retryAfter ? "Retry-After: " + err.retryAfter : null, err.message].filter(Boolean);
        setError({ message: t.providerErrors[err.code], technical: technicalParts.join(" · "), code: err.code });
      } else {
        setError({ message: err instanceof Error ? err.message : t.genericError, technical: null, code: null });
      }
      requestAnimationFrame(() => errorRef.current?.focus());
    } finally {
      setLoading(false);
    }
  };

  const handleOpenHistory = async (id: string) => {
    setLoading(true);
    setError(null);
    try {
      const item = await fetchAnalysisById(id);
      setResult(item);
    } catch (err) {
      if (err instanceof ProviderError) {
        if (err.code === "auth" || err.code === "model_access") setByokKey("");
        const technicalParts = [err.provider, err.model, err.status ? "HTTP " + err.status : null, err.retryAfter ? "Retry-After: " + err.retryAfter : null, err.message].filter(Boolean);
        setError({ message: t.providerErrors[err.code], technical: technicalParts.join(" · "), code: err.code });
      } else {
        setError({ message: err instanceof Error ? err.message : t.genericError, technical: null, code: null });
      }
      requestAnimationFrame(() => errorRef.current?.focus());
    } finally {
      setLoading(false);
    }
  };

  const handleCopyJson = async () => {
    if (!result) return;
    await navigator.clipboard.writeText(JSON.stringify(result, null, 2));
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  const handleDownloadJson = () => {
    if (!result) return;
    const blob = new Blob([JSON.stringify(result, null, 2)], {
      type: "application/json;charset=utf-8"
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `promptguard-report-${result.id}.json`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const profileOrder = ["typescript", "javascript", "csharp", "php", "python", "go", "angular", "vue", "react", "java", "generic"];
  const codePills = profileOrder.map(id => {
    const name = CODE_LANGUAGES.find(([key]) => key === id)?.[1] ?? id;
    const label = id === "generic" ? t.genericLanguage : name;
    return { id, label: id === "typescript" ? "TypeScript" : id === "javascript" ? "JavaScript" : id === "react" ? "React" : id === "generic" ? t.otherLanguage : label, accessibleLabel: label };
  });
  const examplePills = QUICK_EXAMPLES.map(sample => ({
    id: sample.id,
    label: sample.id === "code" ? "JS / TS" : sample.id === "react" ? "React" : sample.inputType === "code" ? CODE_LANGUAGES.find(([id]) => id === sample.language)?.[1] ?? sample.language : t.inputTypes[sample.inputType],
    accessibleLabel: sample.id === "code" ? "JavaScript / TypeScript" : undefined
  }));
  const activeExample = QUICK_EXAMPLES.find(sample => sample.inputType === inputType && sample.language === language && sample.content === content)?.id ?? null;
  const activeFormat = inputType === "code" ? codePills.find(p => p.id === language)?.label ?? language : inputType === "prompt" ? "Markdown / AGENTS.md" : t.inputTypes[inputType];
  const paging = { previousLabel: t.previousPage, nextLabel: t.nextPage, pageLabel: t.pageLabel };

  return (
    <div className="pg-shell">
      <a className="pg-skip-link" href="#conteudo">{t.skipToContent}</a>
      <header className="pg-header">
        <div className="pg-header-inner">
          <div className="pg-brand"><div className="pg-logo" aria-hidden="true">PG</div><div className="pg-brand-copy">
            <h1 className="pg-title">
              {t.appTitle}
            </h1>
            <p className="pg-subtitle">{t.compactSubtitle}</p>
          </div></div>
          <label className="pg-language">
            <span className="sr-only">{t.languageLabel}</span>
            <select
              aria-label={t.languageLabel}
              value={lang}
              onChange={(e) => setLang(e.target.value as Lang)}
              className="pg-input"
            >
              <option value="pt-BR">PT-BR</option>
              <option value="en">EN</option>
              <option value="es">ES</option>
              <option value="fr">FR</option>
            </select>
          </label>
        </div>
      </header>

      <main id="conteudo" className="pg-main">
        {IS_STATIC_DEMO && (
          <section className="pg-notice" aria-label={t.staticNoticeTitle}>
            <div className="pg-notice-bar">
              <span className="pg-notice-mark" aria-hidden="true">i</span>
              <span className="pg-notice-summary">{t.compactDemoNotice}</span>
              <button type="button" className="pg-details-toggle" aria-expanded={demoExpanded} aria-controls="pg-demo-details" onClick={() => setDemoExpanded(!demoExpanded)}>
                {demoExpanded ? t.hideDetails : t.showDetails} <span aria-hidden="true">{demoExpanded ? "−" : "+"}</span>
              </button>
            </div>
            <div id="pg-demo-details" className="pg-notice-details" hidden={!demoExpanded}>
              <p>{STATIC_DEMO_NOTICE[lang].body}</p>
              <a className="pg-text-link" href="https://github.com/agonisingbasher/PromptGuard-" target="_blank" rel="noreferrer">{t.repositoryLink}</a>
            </div>
          </section>
        )}
        <div className="pg-layout">
          <section className="pg-editor-column" aria-labelledby="editor-section-heading">
          <form onSubmit={(event) => void handleAnalyze(event)} className="pg-panel pg-workbench">
            <div className="pg-panel-head">
              <h2 id="editor-section-heading">{t.stepInput}</h2>
            </div>
            <div className="pg-input-types" role="group" aria-label={t.inputTypeLabel}>
              {(["code", "sql", "dockerfile", "prompt"] as InputType[]).map(type => (
                <button type="button" key={type} className="pg-pill" aria-pressed={inputType === type}
                  onClick={() => handleInputTypeChange(type)}>{t.inputTypes[type]}</button>
              ))}
            </div>
            {inputType === "code" ? (
              <PagedPills label={t.languageFieldLabel} items={codePills} active={language} onSelect={setLanguage} {...paging} />
            ) : (
              <div className="pg-format-row"><span>{t.languageFieldLabel}</span><span className="pg-format-chip" aria-label={t.languageFieldLabel + ": " + activeFormat}>{activeFormat}</span></div>
            )}
            <div className="pg-editor-frame">
              <div className="pg-editor-toolbar">
                <label className="pg-label" htmlFor="pg-content">{t.editorLabel}</label>
                <span className="pg-format-chip" aria-label={t.languageFieldLabel + ": " + activeFormat}>{activeFormat}</span>
                <button type="button" className="pg-button pg-button-secondary pg-upload" onClick={() => fileInputRef.current?.click()}>{t.uploadButton}</button>
                <input ref={fileInputRef} id="pg-file" aria-label={t.uploadButton} hidden type="file" accept=".txt,.md,.prompt,.py,.pyw,.js,.mjs,.cjs,.ts,.mts,.cts,.jsx,.tsx,.cs,.php,.phtml,.go,.java,.vue,.html,.sql,.dockerfile" onChange={(event) => void handleFileUpload(event)} />
              </div>
              <textarea rows={10} id="pg-content" aria-describedby="pg-editor-help pg-profile-help"
                value={content} onChange={(e) => setContent(e.target.value)} placeholder={t.editorPlaceholder} className="pg-editor" />
              <div className="pg-editor-meta">
                <p id="pg-editor-help">{t.editorHelp}</p>
                <span className="pg-characters">{fillTemplate(t.charactersLabel, { count: content.length })}</span>
              </div>
              <p id="pg-profile-help" className="pg-profile-help">{inputType === "code" ? t.profileHelp : ""}</p>
              <PagedPills label={t.examplesHeading} items={examplePills} active={activeExample} onSelect={handleApplyExample} {...paging} />
            </div>

            <fieldset className="pg-mode-fieldset">
              <legend className="pg-legend">{t.stepMode}</legend>
              <div className="pg-mode-grid">
              <label className="pg-mode-card" data-selected={mode === "deterministic"}>
                <input
                  type="radio"
                  name="mode"
                  checked={mode === "deterministic"}
                  onChange={() => handleModeChange("deterministic")}
                />
                <span className="pg-mode-copy"><strong>{t.modeDeterministic}</strong><small>{t.modeDeterministicDesc}</small></span>
              </label>
              <label className="pg-mode-card" data-selected={mode === "server-ai"} data-disabled={IS_STATIC_DEMO}>
                <input
                  type="radio"
                  name="mode"
                  checked={mode === "server-ai"} disabled={IS_STATIC_DEMO}
                  onChange={() => handleModeChange("server-ai")}
                />
                <span className="pg-mode-copy"><strong>{t.modeServerAi}</strong><small>{t.modeServerAiDesc}</small>{IS_STATIC_DEMO && <em className="pg-badge">{t.serverUnavailableBadge}</em>}</span>
              </label>
              <label className="pg-mode-card" data-selected={mode === "byok"}>
                <input
                  type="radio"
                  name="mode"
                  checked={mode === "byok"}
                  onChange={() => handleModeChange("byok")}
                />
                <span className="pg-mode-copy"><strong>{t.modeByok}</strong><small>{t.modeByokDesc}</small></span>
              </label>
            </div>
            </fieldset>

            {mode === "byok" && (
              <div className="pg-byok">
                <p className="pg-byok-notice">{IS_STATIC_DEMO ? t.byokNoticeStatic : t.byokNoticeServer}</p>
                <div className="pg-byok-grid">
                  <label className="pg-field">
                    <span>{t.byokProviderLabel}</span>
                    <select
                      id="pg-byok-provider" value={byokProvider}
                      onChange={(e) => handleProviderChange(e.target.value as ByokProvider)}
                      className="pg-input"
                    >
                      <option value="groq">Groq</option>
                      <option value="openai">OpenAI</option>
                      <option value="google">Google Gemini</option>
                      <option value="anthropic">Anthropic</option>
                      <option value="openrouter">OpenRouter</option>
                    </select>
                  </label>

                  <label className="pg-field">
                    <span>{t.byokModelLabel}</span>
                    <input
                      type="text"
                      id="pg-byok-model" aria-describedby="pg-byok-model-help" list="pg-byok-model-suggestions" autoComplete="off" spellCheck={false} value={byokModel}
                      onChange={(e) => setByokModel(e.target.value)}
                      className="pg-input"
                    />
                  </label>
                </div>

                                  <datalist id="pg-byok-model-suggestions">{BYOK_MODEL_SUGGESTIONS[byokProvider].map((model) => <option key={model} value={model} />)}</datalist><p id="pg-byok-model-help" className="pg-help">{t.byokModelHelp}</p><button type="button" className="pg-button pg-button-secondary" onClick={() => setByokKey("")} disabled={!byokKey}>{t.byokClearKey}</button><label className="pg-field">
                    <span>{t.byokKeyLabel}</span>
                    <input
                      type="password"
                      autoComplete="off"
                      id="pg-byok-key" spellCheck={false} value={byokKey}
                      onChange={(e) => setByokKey(e.target.value)}
                      placeholder={t.byokKeyPlaceholder}
                      className="pg-input"
                    />
                  </label>
              </div>
            )}

            {mode !== "deterministic" && (
              <label className="pg-consent">
                <input
                  type="checkbox"
                  checked={consentExternalAi}
                  onChange={(e) => setConsentExternalAi(e.target.checked)}
                  className="pg-radio"
                />
                <span>{t.consentLabel}</span>
              </label>
            )}

            {error && (<div ref={errorRef} tabIndex={-1} role="alert" className="pg-error"><h2>{t.errorHeading}</h2><p>{error.message}</p>{error.technical && <p className="pg-error-technical"><span>{t.errorTechnicalLabel}</span> {error.technical}</p>}{mode !== "deterministic" && <button type="button" className="pg-button pg-button-secondary" onClick={() => void handleAnalyze(undefined, "deterministic")}>{t.useDeterministicButton}</button>}</div>)}

            <p className="sr-only" role="status" aria-live="polite">{loading ? t.analyzingButton : result ? fillTemplate(t.resultSummary, { score: result.score, count: result.findings.length }) : copied ? t.copiedFeedback : ""}</p>
            <div className="pg-actions">
              <button
                type="submit"
                disabled={loading}
                className="pg-button pg-button-primary"
              >
                {loading ? t.analyzingButton : t.analyzeButton}
              </button>
              <button
                type="button"
                onClick={() => {
                  setContent("");
                  setError(null);
                  setResult(null);
                }}
                className="pg-button pg-button-secondary"
              >
                {t.clearButton}
              </button>
            </div>
          </form>
          </section>

          <div className="pg-results-column">
          <section aria-live="polite" className="pg-results">
            {!result && !loading && (
          <section className="pg-result pg-result-empty" aria-labelledby="pg-result-empty-heading">
            <div className="pg-panel-head"><h2 id="pg-result-empty-heading">{t.stepResult}</h2></div>
            <p>{t.resultEmpty}</p>
          </section>
        )}
        {result && (
          <section className="pg-result" aria-labelledby="pg-result-heading">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 id="pg-result-heading" ref={resultHeadingRef} tabIndex={-1} className="pg-result-title"> {t.resultHeading}</h2>
                    <div className="mt-1 flex flex-wrap gap-2 text-xs">
                      {result.cacheHit && (
                        <span className="rounded bg-emerald-900/60 px-2 py-1 text-emerald-200">
                          {t.cacheHitBadge}
                        </span>
                      )}
                      {result.aiStatus === "completed" && (
                        <span className="rounded bg-sky-900/60 px-2 py-1 text-sky-200">
                          {t.aiCompletedBadge}
                        </span>
                      )}
                      {result.aiStatus === "fallback" && (
                        <span className="rounded bg-amber-900/60 px-2 py-1 text-amber-200">
                          {t.fallbackBadge}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="pg-result-actions">
                    <button
                      type="button"
                      onClick={() => void handleCopyJson()}
                      className="pg-input"
                    >
                      {copied ? t.copiedFeedback : t.copyReportButton}
                    </button>
                    <button
                      type="button"
                      onClick={handleDownloadJson}
                      className="pg-input"
                    >
                      {t.downloadReportButton}
                  </button>
                  {copied ? <span className="pg-copied" role="status">{t.copiedFeedback}</span> : null}
                  </div>
                </div>

                {result.aiStatus === "fallback" && result.fallbackReason && (
                  <p className="rounded-md border border-amber-500/40 bg-amber-950/40 p-3 text-xs text-amber-100">
                    {t.fallbackReasons[result.fallbackReason]}
                  </p>
                )}

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div className="rounded-lg border border-slate-800 bg-slate-950 p-3">
                    <p className="text-xs text-slate-400">{t.scoreLabel}</p>
                    <p className="text-2xl font-bold text-white">{result.score}/100</p>
                  </div>
                  <div className="rounded-lg border border-slate-800 bg-slate-950 p-3">
                    <p className="text-xs text-slate-400">{t.tokensLabel}</p>
                    <p className="text-2xl font-bold text-white">
                      ~{result.tokenEstimate.estimatedTokens}
                    </p>
                  </div>
                  {result.aiQuota && (
                    <div className="rounded-lg border border-slate-800 bg-slate-950 p-3">
                      <p className="text-xs text-slate-400">{t.quotaLabel}</p>
                      <p className="text-2xl font-bold text-white">
                        {result.aiQuota.remaining}/{result.aiQuota.limit}
                      </p>
                    </div>
                  )}
                </div>

                <div className="pg-findings">
                  <h3 className="text-sm font-semibold text-slate-200">
                    {t.findingsHeading} ({result.findings.length})
                  </h3>

                  {result.findings.length === 0 ? (
                    <p className="text-sm text-emerald-300">{t.noFindings}</p>
                  ) : (
                    result.findings.map((finding, idx) => (
                      <article
                        key={`${finding.ruleId}-${idx}`}
                        className="space-y-2 rounded-lg border border-slate-800 bg-slate-950 p-3"
                      >
                        <div className="pg-finding-head">
                          <span
                            className={`rounded border px-2 py-0.5 text-xs font-medium ${SEVERITY_BADGE_CLASSES[finding.severity]}`}
                          >
                            {t.severities[finding.severity]}
                          </span>
                          <span className="font-mono text-xs text-slate-400">{finding.ruleId}</span>
                          {finding.source && (
                            <span className="rounded bg-slate-800 px-2 py-0.5 text-xs text-slate-300">
                              {t.sourceLabel}:{" "}
                              {finding.source === "ai"
                                ? t.sourceAi
                                : finding.source === "merged"
                                  ? t.sourceMerged
                                  : t.sourceDeterministic}
                            </span>
                          )}
                          {finding.line !== null && (
                            <span className="pg-finding-source">
                              L{finding.line}
                              {finding.col !== null ? `:${finding.col}` : ""}
                            </span>
                          )}
                        </div>
                        <h4 className="text-sm font-semibold text-white">{finding.title}</h4>
                        <div className="overflow-x-auto rounded bg-slate-900 p-2 font-mono text-xs text-slate-200">
                          <span className="sr-only">{t.evidenceLabel}: </span>
                          {finding.evidence}
                        </div>
                        <p className="text-xs text-slate-300">
                          <strong>{t.explanationLabel}:</strong> {finding.explanation}
                        </p>
                        <p className="text-xs text-slate-300">
                          <strong>{t.recommendationLabel}:</strong> {finding.recommendation}
                        </p>
                        {finding.suggestedDiff ? (
                          <div>
                            <p className="mb-1 text-xs font-medium text-emerald-300">
                              {t.suggestedDiffLabel}
                            </p>
                            <pre className="overflow-x-auto rounded bg-slate-900 p-2 font-mono text-xs text-emerald-200">
                              {finding.suggestedDiff}
                            </pre>
                          </div>
                        ) : (
                          finding.noDiffReason && (
                            <p className="text-xs text-slate-400">
                              <strong>{t.noDiffReasonLabel}:</strong> {finding.noDiffReason}
                            </p>
                          )
                        )}
                      </article>
                    ))
                  )}
                </div></section>)}</section>

        <aside
          aria-labelledby="history-heading" className="pg-panel pg-history"
        >
          <div className="flex items-center justify-between gap-2">
            <h2 id="history-heading" className="text-sm font-semibold text-slate-200">
              {t.historyHeading}
            </h2>
            <button
              type="button"
              onClick={() => void loadHistory()}
              className="min-h-[40px] rounded border border-slate-700 px-2.5 text-xs text-slate-300 hover:bg-slate-800"
            >
              {t.historyRefresh}
            </button>
          </div>

          {history.length === 0 ? (
            <p className="text-xs text-slate-400">{t.historyEmpty}</p>
          ) : (
            <ul className="space-y-2">
              {history.map((item) => (
                <li
                  key={item.id}
                  className="rounded-lg border border-slate-800 bg-slate-950 p-3 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-white">
                      {t.inputTypes[item.inputType]} · {item.score}/100
                    </span>
                    <button
                      type="button"
                      onClick={() => void handleOpenHistory(item.id)}
                      className="min-h-[40px] rounded border border-slate-700 px-2.5 text-xs text-sky-300 hover:bg-slate-800"
                    >
                      {t.openHistoryItem}
                    </button>
                  </div>
                  <p className="mt-1 truncate font-mono text-slate-400">{item.contentPreview}</p>
                </li>
              ))}
            </ul>
          )}
        </aside>
          </div>
        </div>
      </main>
      <footer className="pg-footer">
        <p>{t.footerText}</p>
        <nav aria-label="PromptGuard">
          <a href="https://github.com/agonisingbasher/PromptGuard-" target="_blank" rel="noreferrer">{t.repositoryLink}</a>
          <a href="https://agonisingbasher.github.io/personal-website/?lang=pt-BR" target="_blank" rel="noreferrer">{t.portfolioLink}</a>
        </nav>
      </footer>
    </div>
  );
}
