/**
 * "Nova análise" do MESMO edital numa trilha que já existe: acrescenta só as
 * etapas que faltam, sem perder progresso, material nem aulas.
 *
 * Trilhas criadas pelo extrator antigo perderam faixas inteiras do edital
 * (CPC "994⏎a 1026", "294 a 311 e do 318 a 538", Estatuto "1º a 86",
 * Lei 9.099 no Processo Penal, capítulos da CF). Reanalisar o PDF criava uma
 * trilha nova (outro id) e o aluno perdia tudo que já tinha estudado.
 *
 * As etapas que faltam vão para matérias "— complemento do edital" NO FIM da
 * trilha: o cronograma é montado matéria a matéria, então todos os dias que já
 * existem continuam com o mesmo número e o mesmo conteúdo (progresso e aula
 * guardada de cada dia continuam valendo). Inserir no meio deslocaria os dias
 * e misturaria artigos novos em dias já concluídos.
 */
import { topicIdentityKey } from "./extract-program";
import { shortLawLabel } from "./study-stages";
import type { TrailSubject, TrailTopic } from "@/types/approval-trail";

export const COMPLEMENT_SUFFIX = " — complemento do edital";

function norm(s: string): string {
  return s
    .replace(COMPLEMENT_SUFFIX, "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

/** Lei de uma etapa antiga sem `lawRef`: "(CPP)" no nome ou "Edital (Código de Processo Penal)". */
function inferLaw(t: TrailTopic): string | null {
  if (t.lawRef) return t.lawRef;
  const suffix = /\(([^)]+)\)\s*$/.exec(t.name)?.[1];
  if (suffix) return shortLawLabel(suffix);
  const fromNotes = /Edital \(([^)]+)\)/.exec(t.notes ?? "")?.[1];
  return fromNotes ? shortLawLabel(fromNotes) : null;
}

/** Lei mais citada da matéria (para etapas antigas sem lei identificável). */
function primaryLaw(topics: TrailTopic[]): string | null {
  const count = new Map<string, number>();
  for (const t of topics) if (t.lawRef) count.set(t.lawRef, (count.get(t.lawRef) ?? 0) + 1);
  let best: string | null = null;
  let max = 0;
  for (const [law, n] of count) if (n > max) [best, max] = [law, n];
  return best;
}

/** Chaves das etapas que já existem (inclui a lei deduzida das antigas sem lawRef). */
function addKeys(keys: Set<string>, topics: TrailTopic[], fallbackLaw: string | null): void {
  for (const t of topics) {
    keys.add(topicIdentityKey(t));
    if (t.articleRef && !t.lawRef) {
      const law = inferLaw(t) ?? fallbackLaw;
      if (law) keys.add(topicIdentityKey({ ...t, lawRef: law }));
    }
  }
}

export type ProgramMergeResult = {
  subjects: TrailSubject[];
  /** Etapas acrescentadas (0 = a trilha já tinha tudo). */
  added: number;
  /** A trilha parece ser do mesmo edital (senão não deve ser mesclada). */
  sameEdital: boolean;
};

export function mergeProgramIntoSubjects(
  existing: TrailSubject[],
  fresh: TrailSubject[],
): ProgramMergeResult {
  const out: TrailSubject[] = existing.map((s) => ({ ...s, topics: [...s.topics] }));
  let matchedSubjects = 0;
  let added = 0;

  for (const f of fresh) {
    const law = primaryLaw(f.topics);
    const freshKeys = f.topics.map(topicIdentityKey);

    // Etapas que a trilha já tem — em QUALQUER matéria (inclusive complementos
    // de uma análise anterior), para nunca duplicar.
    const known = new Set<string>();
    let bestOverlap = 0;
    let base: TrailSubject | null = null;
    for (const s of out) {
      const sameName = norm(s.name) === norm(f.name);
      const keys = new Set<string>();
      addKeys(keys, s.topics, sameName ? law : null);
      const overlap = freshKeys.filter((k) => keys.has(k)).length;
      if (overlap > bestOverlap || (!base && sameName)) {
        if (overlap > bestOverlap) bestOverlap = overlap;
        base = s;
      }
      for (const k of keys) known.add(k);
    }
    // A matéria correspondente usa a lei principal para as etapas antigas sem lei.
    if (base) addKeys(known, base.topics, law);
    if (base) matchedSubjects++;

    // Só etapas de LEI (artigo, capítulo da CF, lei inteira): têm identidade
    // estável. Assuntos de texto (Português, Informática…) podem ter mudado só
    // o nome entre versões do extrator e entrariam repetidos.
    const missing = f.topics.filter((t) => !!t.lawRef && !known.has(topicIdentityKey(t)));
    if (!missing.length) continue;
    added += missing.length;

    if (!base) {
      out.push({ ...f, topics: missing.map((t) => ({ ...t, status: "pendente" as const })) });
      continue;
    }
    const complementName = `${norm(base.name) === norm(f.name) ? base.name.replace(COMPLEMENT_SUFFIX, "") : f.name}${COMPLEMENT_SUFFIX}`;
    const extra = missing.map((t) => ({ ...t, status: "pendente" as const }));
    const ci = out.findIndex((s) => s.name === complementName);
    if (ci >= 0) {
      // Complemento já existe (análise anterior): soma no FIM dele.
      out[ci] = { ...out[ci]!, topics: [...out[ci]!.topics, ...extra] };
    } else {
      out.push({
        id: `${base.id}-compl`,
        name: complementName,
        questionCountHint: null,
        order: 0,
        topics: extra,
      });
    }
  }

  return {
    subjects: out.map((s, i) => ({ ...s, order: i + 1 })),
    added,
    sameEdital: fresh.length > 0 && matchedSubjects * 2 >= fresh.length,
  };
}
