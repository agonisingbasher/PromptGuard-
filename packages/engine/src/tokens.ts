import type { InputType, TokenEstimate } from "@promptguard/shared";

export function estimateTokens(content: string, inputType: InputType): TokenEstimate {
  const normalized = content.replace(/\r\n/g, "\n");
  const chars = normalized.length;
  const charsPerToken = inputType === "code" || inputType === "sql" ? 3.5 : 4.0;
  const estimatedTokens = chars === 0 ? 0 : Math.ceil(chars / charsPerToken);

  return {
    estimatedTokens,
    heuristic: `ceil(caracteres / ${charsPerToken}) para inputType="${inputType}" (somente estimativa local)`,
    limitations:
      "Não usa tokenizador BPE de provedor externo. O valor real pode variar conforme idioma, pontuação, código minificado e modelo alvo."
  };
}
