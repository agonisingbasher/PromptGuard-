export function maskSecret(raw: string): string {
  const trimmed = raw.trim();
  if (trimmed.length <= 6) {
    return "***";
  }
  const head = trimmed.slice(0, 3);
  const tail = trimmed.slice(-2);
  return `${head}${"*".repeat(Math.min(12, trimmed.length - 5))}${tail}`;
}

export function maskSecretsInLine(line: string): string {
  return line
    .replace(/^(\s*(?:ENV|ARG)\s+[\w-]*(?:key|secret|password|passwd|pwd|token)[\w-]*\s+)(.+)$/i,
      (_, prefix: string, value: string) => prefix + maskSecret(value))
    .replace(
      /\b(sk-[A-Za-z0-9_-]{8,}|gsk_[A-Za-z0-9_-]{8,}|ghp_[A-Za-z0-9]{10,}|AKIA[0-9A-Z]{12,}|AIza[0-9A-Za-z_-]{16,})\b/g,
      (match) => maskSecret(match)
    )
    .replace(
      /((?:api[_-]?key|secret|token|password|passwd|pwd|access[_-]?key|private[_-]?key)[\w-]*["']?\s*(?::=|[:=])\s*)("[^"]*"|'[^']*'|\x60[^\x60]*\x60|[^\s,;]+)/gi,
      (_full, prefix: string, value: string) => {
        const quote = value[0] ?? "";
        if (value.length > 1 && /["'\x60]/.test(quote) && value.endsWith(quote)) {
          return prefix + quote + maskSecret(value.slice(1, -1)) + quote;
        }
        return prefix + maskSecret(value);
      }
    );
}
