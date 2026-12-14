function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/**
 * Normaliza texto do professor: remove markdown ruidoso e deixa tipografia limpa.
 * Usado ao gravar a aula e também na renderização de conteúdo antigo.
 */
export function normalizeProfessorPlainText(raw: string): string {
  let t = String(raw ?? "").trim();
  if (!t) return "";

  // **negrito** / *itálico* → aspas tipográficas (texto limpo, sem asteriscos)
  t = t.replace(/\*\*([^*]+)\*\*/g, "«$1»");
  t = t.replace(/(^|[^*\w])\*([^*\n]+)\*(?!\*)/g, "$1«$2»");
  t = t.replace(/__([^_]+)__/g, "«$1»");
  t = t.replace(/(^|[^_\w])_([^_\n]+)_(?!_)/g, "$1«$2»");
  t = t.replace(/`([^`]+)`/g, "$1");
  t = t.replace(/^#{1,6}\s+/gm, "");
  t = t.replace(/\*{1,3}/g, "");
  t = t.replace(/_{1,3}/g, "");
  t = t.replace(/[ \t]+\n/g, "\n");
  t = t.replace(/\n{3,}/g, "\n\n");
  t = t.replace(/[ \t]{2,}/g, " ");
  return t.trim();
}

/**
 * Alternativas de questão: «sim» vira "sim" — os chevrons são marca de ênfase
 * do professor e, nas opções A–E, apareciam como lixo tipográfico na tela.
 */
export function normalizeQuizAlternativeText(raw: string): string {
  let t = normalizeProfessorPlainText(raw);
  if (!t) return "";
  t = t.replace(/«([^»]{1,80})»/g, '"$1"');
  // <<sim>> / >> não << (IA às vezes usa ASCII)
  t = t.replace(/<<\s*([^>]{1,80}?)\s*>>/g, '"$1"');
  return t.trim();
}

/** Uma linha com ênfase (para alternativas já gravadas com « »). */
export function formatProfessorInline(raw: string): string {
  const plain = normalizeProfessorPlainText(raw);
  if (!plain) return "";
  return escapeHtml(plain)
    .replace(/«([^»]+)»/g, "<strong>$1</strong>")
    .replace(/&quot;([^&]{1,80})&quot;/g, "<strong>$1</strong>");
}

/**
 * Converte fala do professor em HTML seguro (parágrafos + ênfase).
 * Aceita texto já normalizado ou markdown leve residual.
 */
export function formatProfessorHtml(raw: string): string {
  const plain = normalizeProfessorPlainText(raw);
  if (!plain) return "";

  const withEmphasis = escapeHtml(plain)
    .replace(/«([^»]+)»/g, "<strong>$1</strong>")
    .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
    .replace(/(^|[^*\w])\*([^*\n]+)\*(?!\*)/g, "$1<em>$2</em>");

  const blocks = withEmphasis
    .split(/\n{2,}/)
    .map((b) => b.trim())
    .filter(Boolean)
    .map((b) => {
      const listLines = b.split("\n").filter((l) => /^[-•]\s+/.test(l.trim()));
      if (listLines.length >= 2 && listLines.length === b.split("\n").filter(Boolean).length) {
        const items = b
          .split("\n")
          .map((l) => l.trim().replace(/^[-•]\s+/, ""))
          .filter(Boolean)
          .map((l) => `<li>${l}</li>`)
          .join("");
        return `<ul>${items}</ul>`;
      }
      return `<p>${b.replace(/\n/g, "<br>")}</p>`;
    })
    .join("");

  // Já passou por escapeHtml; só injetamos tags nossas — sem isomorphic-dompurify
  // (jsdom quebra SSR/ESM com `__dirname is not defined`).
  return blocks;
}
