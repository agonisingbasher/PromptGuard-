/** Code profiles with dedicated deterministic rules. Other formats are AI-assisted or secret-only. */
export const CODE_LANGUAGES = [
  ["javascript", "JavaScript"], ["typescript", "TypeScript"], ["react", "React (JSX/TSX)"],
  ["angular", "Angular"], ["vue", "Vue"], ["csharp", "C# / .NET"], ["php", "PHP"],
  ["python", "Python"], ["go", "Go"], ["java", "Java"], ["generic", "Generic"]
] as const;
export type CodeLanguage = typeof CODE_LANGUAGES[number][0];

export function normalizeLanguage(language: string): string {
  const value = language.trim().toLowerCase();
  const aliases: Record<string, string> = {
    js: "javascript", ts: "typescript", jsx: "react", tsx: "react", "react.js": "react",
    "angular.js": "angular", angularjs: "angular", "vue.js": "vue", vuejs: "vue",
    "c#": "csharp", cs: "csharp", dotnet: "csharp", ".net": "csharp", "c# / .net": "csharp",
    py: "python", golang: "go", "code": "typescript"
  };
  return Object.hasOwn(aliases, value) ? aliases[value]! : value;
}

export function detectFileLanguage(filename: string): { inputType: "code" | "sql" | "dockerfile" | "prompt"; language: string } | null {
  const name = filename.toLowerCase().split(/[\\/]/).pop() ?? "";
  if (/^dockerfile(?:\..+)?$|\.dockerfile$/.test(name)) return { inputType: "dockerfile", language: "dockerfile" };
  if (name.endsWith(".sql")) return { inputType: "sql", language: "sql" };
  if (name.endsWith(".md") || name.endsWith(".prompt")) return { inputType: "prompt", language: "markdown" };
  if (/\.(component|directive|service|pipe|module|guard|interceptor)\.ts$/.test(name) || name.endsWith(".component.html"))
    return { inputType: "code", language: "angular" };
  const extensions: Record<string, CodeLanguage> = {
    js: "javascript", mjs: "javascript", cjs: "javascript", ts: "typescript", mts: "typescript", cts: "typescript",
    jsx: "react", tsx: "react", vue: "vue", cs: "csharp", php: "php", phtml: "php",
    py: "python", pyw: "python", go: "go", java: "java"
  };
  const ext = name.split(".").pop() ?? "";
  return Object.hasOwn(extensions, ext) ? { inputType: "code", language: extensions[ext]! } : null;
}
