/**
 * Garante que a Definição da etapa cite o texto oficial do artigo pedido.
 * Sem isso a IA às vezes misturava Art. 544 (restauração de autos) com
 * regras de outro artigo do mesmo capítulo (júri, votação etc.).
 */

export function extractOfficialArticle(legalText: string, articleNum: string): string | null {
  const num = articleNum.trim().toUpperCase();
  if (!num || !legalText.trim()) return null;
  const blocks = legalText.split(/\n(?=\[)/);
  const hit = blocks.find((b) => {
    const head = b.slice(0, 120);
    return new RegExp(`—\\s*Art\\.\\s*${num.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "i").test(
      head,
    );
  });
  if (!hit) {
    // Fallback: bloco sem cabeçalho [Lei — Art. N]
    const re = new RegExp(
      `Art(?:igo)?\\.?\\s*${num.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b[\\s\\S]{20,1200}`,
      "i",
    );
    const m = legalText.match(re);
    return m?.[0]?.trim().slice(0, 900) ?? null;
  }
  // Remove o cabeçalho [Lei — Art. N] e deixa o texto do artigo.
  const body = hit.replace(/^\[[^\]]+\]\s*/u, "").trim();
  return body.slice(0, 900) || null;
}

export function topicArticleNumber(topic: string, articleRef?: string): string | null {
  const ref = articleRef?.trim();
  if (ref && /^\d{1,4}(?:-[A-Z])?$/i.test(ref)) return ref.toUpperCase();
  const m = /Art(?:igo)?\.?\s*(\d{1,4}(?:-[A-Z])?)\b/i.exec(topic);
  return m?.[1]?.toUpperCase() ?? null;
}

/** A explicação da IA cita outro artigo e omite o da etapa. */
export function definitionMissesOwnArticle(text: string, own: string): boolean {
  const cited = [...text.matchAll(/\bart(?:igo)?s?\.?\s*(\d{1,4}(?:-[A-Za-z])?)/gi)].map((m) =>
    m[1]!.toUpperCase(),
  );
  if (!cited.length) return false;
  const ownU = own.toUpperCase();
  const ownBase = ownU.replace(/-.*/, "");
  return !cited.some((c) => c === ownU || c === ownBase || c.replace(/-.*/, "") === ownBase);
}

type Mod = {
  kind?: string;
  title?: string;
  definition?: string;
  body?: string;
  [k: string]: unknown;
};

/**
 * Prefixa a Definição com o texto oficial do artigo e, se a IA errou o
 * dispositivo, troca a explicação por um resumo fiel.
 */
export function pinDefinitionToOfficialText<T extends Mod>(
  modules: T[],
  topic: string,
  legalText: string,
  articleRef?: string,
): T[] {
  const art = topicArticleNumber(topic, articleRef);
  if (!art) return modules;
  const excerpt = extractOfficialArticle(legalText, art);
  if (!excerpt) return modules;

  return modules.map((mod) => {
    const title = String(mod.title ?? "");
    const isDef =
      /^Defini[cç][aã]o\b/i.test(title) ||
      (mod.kind === "teoria" && !/macete|exemplo|quest/i.test(title));
    if (!isDef) return mod;

    const prev = String(mod.definition || mod.body || "").trim();
    if (/Texto oficial\s*\(Art\./i.test(prev)) return mod;

    const drifted = definitionMissesOwnArticle(prev, art);
    const explanation = drifted
      ? `Em resumo didático: o Art. ${art} trata exatamente do que está no texto oficial acima (quem age, prazo e efeito). Não misture com outros artigos do mesmo capítulo.`
      : prev ||
        `Estude o Art. ${art} pelo texto oficial acima: o que manda, para quem vale e o efeito prático.`;

    return {
      ...mod,
      definition: `Texto oficial (Art. ${art}):\n${excerpt}\n\n${explanation}`.trim(),
      body: explanation,
    };
  });
}
