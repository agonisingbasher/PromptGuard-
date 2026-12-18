import { useEffect, useRef, useState, type ChangeEvent } from "react";
import { fetchAnalysisById, fetchHistory, IS_STATIC_DEMO, ProviderError, runAnalysis } from "./api";
import { QUICK_EXAMPLES } from "./examples";
import { STATIC_DEMO_NOTICE, TRANSLATIONS } from "./i18n";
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

import { DEFAULT_BYOK_MODELS } from "@promptguard/shared";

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

  const handleApplyExample = (exampleId: string) => {
    const sample = QUICK_EXAMPLES.find((ex) => ex.id === exampleId);
    if (!sample) return;
    setInputType(sample.inputType);
    setLanguage(sample.language);
    setContent(sample.content);
    setError(null);
  };

  const handleAnalyze = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setCopied(false);

    if (!content.trim()) {
      setError(t.emptyContentError);
      return;
    }

    const useAi = mode !== "deterministic";
    const needsConsent = useAi;
    if (needsConsent && !consentExternalAi) {
      setError(t.consentRequiredError);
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
        ...(mode === "byok"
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
      setByokKey("");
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

  return (
    <div className="pg-shell">
      <a className="pg-skip-link" href="#conteudo">{t.skipToContent}</a>
      <header className="border-b border-slate-800 bg-slate-900/80">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-4">
          <div className="min-w-0">
            <h1 className="text-xl font-bold tracking-tight text-white sm:text-2xl">
              {t.appTitle}
            </h1>
            <p className="mt-1 max-w-2xl text-sm text-slate-300">{t.appSubtitle}</p>
          </div>
          <label className="flex items-center gap-2 text-xs text-slate-300">
            <span>{t.languageLabel}</span>
            <select
              aria-label={t.languageLabel}
              value={lang}
              onChange={(e) => setLang(e.target.value as Lang)}
              className="min-h-[44px] rounded-md border border-slate-700 bg-slate-950 px-3 text-sm text-slate-100"
            >
              <option value="pt-BR">Português (BR)</option>
              <option value="en">English</option>
              <option value="es">Español</option>
              <option value="fr">Français</option>
            </select>
          </label>
        </div>
      </header>

      {IS_STATIC_DEMO && (         <section className="mx-auto mt-6 w-full max-w-6xl px-4" aria-label={STATIC_DEMO_NOTICE[lang].title}>           <div className="rounded-2xl border border-emerald-500/40 bg-emerald-500/10 p-4 sm:p-5">             <h2 className="text-base font-semibold text-emerald-200">{STATIC_DEMO_NOTICE[lang].title}</h2>             <p className="mt-2 text-sm leading-6 text-slate-200">{STATIC_DEMO_NOTICE[lang].body}</p>             <a className="mt-3 inline-block text-sm font-medium text-emerald-300 underline underline-offset-4 hover:text-emerald-200" href="https://github.com/agonisingbasher/PromptGuard-" target="_blank" rel="noreferrer">               {STATIC_DEMO_NOTICE[lang].repo} ↗             </a>           </div>         </section>       )}       <main id="conteudo" tabIndex={-1} className="pg-main">
        <section className="min-w-0 space-y-4 lg:col-span-2" aria-labelledby="editor-section-heading">
          <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4">
            <h2 id="editor-section-heading" className="text-sm font-semibold text-slate-200">
              {t.examplesHeading}
            </h2>
            <div className="mt-3 flex flex-wrap gap-2">
              {QUICK_EXAMPLES.map((sample) => (
                <button
                  key={sample.id}
                  type="button"
                  onClick={() => handleApplyExample(sample.id)}
                  className="min-h-[44px] rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs font-medium text-slate-200 hover:border-sky-500 hover:text-white"
                >
                  {t.inputTypes[sample.inputType]}
                </button>
              ))}
            </div>
          </div>

          <form
            onSubmit={handleAnalyze}
            className="space-y-4 rounded-xl border border-slate-800 bg-slate-900/60 p-4"
          >
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <label className="flex flex-col gap-1.5 text-sm">
                <span className="font-medium text-slate-200">{t.inputTypeLabel}</span>
                <select
                  value={inputType}
                  onChange={(e) => setInputType(e.target.value as InputType)}
                  className="min-h-[44px] rounded-md border border-slate-700 bg-slate-950 px-3 text-slate-100"
                >
                  <option value="code">{t.inputTypes.code}</option>
                  <option value="sql">{t.inputTypes.sql}</option>
                  <option value="dockerfile">{t.inputTypes.dockerfile}</option>
                  <option value="prompt">{t.inputTypes.prompt}</option>
                </select>
              </label>

              <label className="flex flex-col gap-1.5 text-sm">
                <span className="font-medium text-slate-200">{t.languageFieldLabel}</span>
                <input
                  type="text"
                  value={language}
                  onChange={(e) => setLanguage(e.target.value)}
                  className="min-h-[44px] rounded-md border border-slate-700 bg-slate-950 px-3 text-slate-100"
                />
              </label>
            </div>

            <label className="flex flex-col gap-1.5 text-sm">
              <span className="font-medium text-slate-200">{t.editorLabel}</span>
              <textarea
                rows={10}
                value={content}
                onChange={(e) => setContent(e.target.value)}
                placeholder={t.editorPlaceholder}
                className="w-full rounded-md border border-slate-700 bg-slate-950 p-3 font-mono text-xs leading-relaxed text-slate-100 sm:text-sm"
              />
            </label>

            <fieldset className="space-y-2 rounded-lg border border-slate-800 bg-slate-950/60 p-3">
              <legend className="px-1 text-sm font-medium text-slate-200">{t.modeHeading}</legend>
              <label className="flex min-h-[40px] cursor-pointer items-center gap-2 text-sm text-slate-200">
                <input
                  type="radio"
                  name="mode"
                  checked={mode === "deterministic"}
                  onChange={() => handleModeChange("deterministic")}
                />
                <span>{t.modeDeterministic}</span>
              </label>
              <label className="flex min-h-[40px] cursor-pointer items-center gap-2 text-sm text-slate-200">
                <input
                  type="radio"
                  name="mode"
                  checked={mode === "server-ai"} disabled={IS_STATIC_DEMO}
                  onChange={() => handleModeChange("server-ai")}
                />
                <span>{t.modeServerAi}</span>
              </label>
              <label className="flex min-h-[40px] cursor-pointer items-center gap-2 text-sm text-slate-200">
                <input
                  type="radio"
                  name="mode"
                  checked={mode === "byok"}
                  onChange={() => handleModeChange("byok")}
                />
                <span>{t.modeByok}</span>
              </label>
            </fieldset>

            {mode === "byok" && (
              <div className="space-y-3 rounded-lg border border-sky-900/60 bg-slate-950 p-3">
                <p className="text-xs text-sky-200">{IS_STATIC_DEMO ? STATIC_DEMO_NOTICE[lang].body : t.byokNotice}</p>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <label className="flex flex-col gap-1 text-xs">
                    <span>{t.byokProviderLabel}</span>
                    <select
                      value={byokProvider}
                      onChange={(e) => handleProviderChange(e.target.value as ByokProvider)}
                      className="min-h-[44px] rounded-md border border-slate-700 bg-slate-900 px-2 text-sm text-slate-100"
                    >
                      <option value="groq">Groq</option>
                      <option value="openai">OpenAI</option>
                      <option value="google">Google Gemini</option>
                      <option value="anthropic">Anthropic</option>
                      <option value="openrouter">OpenRouter</option>
                    </select>
                  </label>

                  <label className="flex flex-col gap-1 text-xs">
                    <span>{t.byokModelLabel}</span>
                    <input
                      type="text"
                      value={byokModel}
                      onChange={(e) => setByokModel(e.target.value)}
                      className="min-h-[44px] rounded-md border border-slate-700 bg-slate-900 px-2 text-sm text-slate-100"
                    />
                  </label>
                </div>

                                  <label className="flex flex-col gap-1 text-xs">
                    <span>{t.byokKeyLabel}</span>
                    <input
                      type="password"
                      autoComplete="off"
                      value={byokKey}
                      onChange={(e) => setByokKey(e.target.value)}
                      placeholder={t.byokKeyPlaceholder}
                      className="min-h-[44px] rounded-md border border-slate-700 bg-slate-900 px-2 text-sm text-slate-100"
                    />
                  </label>
              </div>
            )}

            {mode !== "deterministic" && (
              <label className="flex min-h-[40px] cursor-pointer items-start gap-2 text-xs text-slate-300">
                <input
                  type="checkbox"
                  checked={consentExternalAi}
                  onChange={(e) => setConsentExternalAi(e.target.checked)}
                  className="pg-radio"
                />
                <span>{t.consentLabel}</span>
              </label>
            )}

            {error && (
              <div
                role="alert"
                aria-live="assertive"
                className="rounded-lg border border-red-500/50 bg-red-950/60 p-3 text-sm text-red-100"
              >
                {error}
              </div>
            )}

            <div className="flex flex-wrap gap-3">
              <button
                type="submit"
                disabled={loading}
                className="min-h-[44px] rounded-lg bg-sky-500 px-5 py-2.5 text-sm font-semibold text-slate-950 hover:bg-sky-400 disabled:opacity-60"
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
                className="min-h-[44px] rounded-lg border border-slate-700 px-4 py-2.5 text-sm text-slate-200 hover:bg-slate-800"
              >
                {t.clearButton}
              </button>
            </div>
          </form>

          <section aria-live="polite" className="space-y-4">
            {result && (
              <div className="space-y-4 rounded-xl border border-slate-800 bg-slate-900/60 p-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-lg font-semibold text-white">{t.resultHeading}</h2>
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

                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => void handleCopyJson()}
                      className="min-h-[44px] rounded-md border border-slate-700 px-3 text-xs text-slate-200 hover:bg-slate-800"
                    >
                      {copied ? t.copiedFeedback : t.copyReportButton}
                    </button>
                    <button
                      type="button"
                      onClick={handleDownloadJson}
                      className="min-h-[44px] rounded-md border border-slate-700 px-3 text-xs text-slate-200 hover:bg-slate-800"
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

                <div className="space-y-3">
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
                </div>
              </div>
            )}
          </section>
        </section>

        <aside
          aria-labelledby="history-heading"
          className="h-fit space-y-3 rounded-xl border border-slate-800 bg-slate-900/60 p-4"
        >
          <div className="flex items-center justify-between gap-2">
            <h2 id="history-heading" className="text-sm font-semibold text-slate-200">
              {t.historyHeading}
            </h2>
            <button
              type="button"
              onClick={() => void loadHistory()}
              className="min-h-[36px] rounded border border-slate-700 px-2.5 text-xs text-slate-300 hover:bg-slate-800"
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
                      className="min-h-[36px] rounded border border-slate-700 px-2.5 text-xs text-sky-300 hover:bg-slate-800"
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
