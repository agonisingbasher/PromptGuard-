import { act } from "@testing-library/react";
import "@testing-library/jest-dom/vitest";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { App } from "../App";
import { QUICK_EXAMPLES } from "../examples";

describe("PromptGuard Web App", () => {
  beforeEach(() => {
    window.localStorage.clear();
    vi.restoreAllMocks();
  });

  it("selects language profiles and switches input formats", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response(JSON.stringify({ items: [] }), {status: 200}));
    await act(async () => { render(<App />); });
    const types = screen.getByRole("group", { name: "Tipo de entrada" });
    expect(within(types).getAllByRole("button")).toHaveLength(4);
    const profiles = screen.getByRole("group", { name: "Linguagem / formato" });
    const examples = screen.getByRole("group", { name: "Exemplos" });
    const editor = screen.getByRole("textbox");
    const next = within(examples).getByRole("button", { name: /Próxima/ });
    const previous = within(examples).getByRole("button", { name: /Anterior/ });
    expect(previous).toBeDisabled();
    const seen: string[] = [];
    for (let page = 0; page < 3; page++) {
      const pills = within(examples).getAllByRole("button", { pressed: false }).concat(within(examples).queryAllByRole("button", { pressed: true }));
      expect(pills).toHaveLength(4);
      for (const pill of pills) {
        const label = pill.getAttribute("aria-label")!;
        seen.push(label);
        fireEvent.click(pill);
        expect(pill).toHaveAttribute("aria-pressed", "true");
        expect(editor).not.toHaveValue("");
      }
      if (page < 2) fireEvent.click(next);
    }
    expect(new Set(seen).size).toBe(QUICK_EXAMPLES.length);
    expect(next).toBeDisabled();
    fireEvent.click(within(types).getByRole("button", { name: "SQL" }));
    expect(within(types).getByRole("button", { name: "SQL" })).toHaveAttribute("aria-pressed", "true");
    expect(profiles).not.toBeInTheDocument();
    fireEvent.click(within(types).getByRole("button", { name: "Código" }));
    const newProfiles = screen.getByRole("group", { name: "Linguagem / formato" });
    fireEvent.click(within(newProfiles).getByRole("button", { name: "C# / .NET" }));
    expect(within(newProfiles).getByRole("button", { name: "C# / .NET" })).toHaveAttribute("aria-pressed", "true");
    fireEvent.click(within(newProfiles).getByRole("button", { name: /Próxima/ }));
    fireEvent.click(within(newProfiles).getByRole("button", { name: "Vue" }));
    expect(within(newProfiles).getByRole("button", { name: "Vue" })).toHaveAttribute("aria-pressed", "true");
  });

  it("moves to an uploaded file profile and clears example selection on edits", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response(JSON.stringify({ items: [] }), {status: 200}));
    await act(async () => { render(<App />); });
    const examples = screen.getByRole("group", { name: "Exemplos" });
    const sample = within(examples).getByRole("button", { name: "JavaScript / TypeScript" });
    fireEvent.click(sample);
    fireEvent.change(screen.getByRole("textbox"), { target: { value: "const x = 1;" } });
    expect(sample).toHaveAttribute("aria-pressed", "false");
    const file = new File(["print(1)"], "sample.py", {type: "text/plain"});
    Object.defineProperty(file, "text", {value: async () => "print(1)"});
    fireEvent.change(document.getElementById("pg-file")!, {target: {files: [file]}});
    await waitFor(() => expect(screen.getByRole("textbox")).toHaveValue("print(1)"));
    const profiles = screen.getByRole("group", {name: "Linguagem / formato"});
    await waitFor(() => expect(within(profiles).getByRole("button", {name: "Python"})).toHaveAttribute("aria-pressed", "true"));
    fireEvent.click(screen.getByRole("button", {name: "Limpar"}));
    expect(screen.getByRole("textbox")).toHaveValue("");
  });

  it("carrega exemplo de 1 clique, executa análise e exibe resultado", async () => {
    const mockAnalysis = {
      id: "00000000-0000-4000-8000-000000000001",
      contentHash: "abc123",
      inputType: "code",
      language: "typescript",
      contentPreview: "async function loadUser...",
      contentLength: 100,
      tokenEstimate: {
        estimatedTokens: 29,
        heuristic: "ceil(caracteres / 3.5)",
        limitations: "estimativa"
      },
      score: 72,
      counts: { critical: 1, high: 0, medium: 0, low: 1, info: 0 },
      engineVersion: "0.1.0",
      cacheHit: false,
      mode: "deterministic",
      aiStatus: "not_requested",
      fallbackReason: null,
      aiProvider: null,
      aiModel: null,
      promptVersion: null,
      createdAt: "2026-12-17T20:00:00.000Z",
      findings: [
        {
          ruleId: "JS003",
          title: "Risco de SQL Injection",
          category: "security",
          severity: "critical",
          line: 3,
          col: 1,
          evidence: "SELECT * FROM users WHERE id = ${userId}",
          explanation: "Interpolação direta.",
          recommendation: "Use query parametrizada.",
          suggestedDiff: null,
          noDiffReason: "Depende do driver.",
          source: "deterministic"
        }
      ]
    };

    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = String(input);
      if (url.includes("/api/analyses?")) {
        return new Response(
          JSON.stringify({ items: [], page: 1, limit: 10, total: 0, totalPages: 0 }),
          { status: 200 }
        );
      }
      return new Response(JSON.stringify(mockAnalysis), { status: 201 });
    });

    render(<App />);
    fireEvent.click(screen.getByRole("button", { name: "JavaScript / TypeScript" }));
    fireEvent.click(screen.getByRole("button", { name: "Analisar" }));

    await waitFor(() => {
      expect(screen.getByText("72/100")).toBeInTheDocument();
      expect(screen.getByText("Risco de SQL Injection")).toBeInTheDocument();
    });
  });

  it("exibe fallback determinístico quando quota de IA está esgotada", async () => {
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = String(input);
      if (url.includes("/api/analyses?")) {
        return new Response(
          JSON.stringify({ items: [], page: 1, limit: 10, total: 0, totalPages: 0 }),
          { status: 200 }
        );
      }
      return new Response(
        JSON.stringify({
          id: "00000000-0000-4000-8000-000000000002",
          contentHash: "def456",
          inputType: "code",
          language: "typescript",
          contentPreview: "console.log(1)",
          contentLength: 14,
          tokenEstimate: { estimatedTokens: 4, heuristic: "h", limitations: "l" },
          score: 97,
          counts: { critical: 0, high: 0, medium: 0, low: 1, info: 0 },
          engineVersion: "0.1.0",
          cacheHit: false,
          mode: "server-ai",
          aiStatus: "fallback",
          fallbackReason: "quota_exceeded",
          aiProvider: "groq",
          aiModel: "llama-3.1-8b-instant",
          promptVersion: "1.0.0",
          aiQuota: { limit: 3, remaining: 0, windowSec: 86400 },
          createdAt: "2026-12-17T20:00:00.000Z",
          findings: []
        }),
        { status: 201 }
      );
    });

    render(<App />);
    fireEvent.click(screen.getByRole("button", { name: "JavaScript / TypeScript" }));
    fireEvent.click(screen.getByLabelText(/IA do servidor/i));
    fireEvent.click(screen.getByLabelText(/Entendo que o conteúdo mascarado/i));
    fireEvent.click(screen.getByRole("button", { name: "Analisar" }));

    await waitFor(() => {
      expect(screen.getByText(/Quota diária de IA por IP esgotada/i)).toBeInTheDocument();
      expect(screen.getByText("0/3")).toBeInTheDocument();
    });
  });

  it("nunca salva a chave BYOK em localStorage/sessionStorage e troca entre os 4 idiomas", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(
        JSON.stringify({ items: [], page: 1, limit: 10, total: 0, totalPages: 0 }),
        { status: 200 }
      )
    );

    await act(async () => { render(<App />); });
    fireEvent.click(screen.getByLabelText(/BYOK/i));
    const keyInput = screen.getByLabelText(/Chave de API/i);
    fireEvent.change(keyInput, { target: { value: "gsk_super_secret_test_value" } });

    expect(window.localStorage.getItem("gsk_super_secret_test_value")).toBeNull();
    expect(JSON.stringify(window.localStorage)).not.toContain("gsk_super_secret_test_value");
    expect(JSON.stringify(window.sessionStorage)).not.toContain("gsk_super_secret_test_value");

    const langSelect = screen.getByLabelText(/Idioma da interface/i);
    fireEvent.change(langSelect, { target: { value: "en" } });
    expect(screen.getByRole("button", { name: "Analyze" })).toBeInTheDocument();

    fireEvent.change(langSelect, { target: { value: "es" } });
    expect(screen.getByRole("button", { name: "Analizar" })).toBeInTheDocument();

    fireEvent.change(langSelect, { target: { value: "fr" } });
    expect(screen.getByRole("button", { name: "Analyser" })).toBeInTheDocument();
  });
});
