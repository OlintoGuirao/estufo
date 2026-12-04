/**
 * Trilha da Fabiola (04/12): criada pelo extrator antigo, faltavam a Lei 9.099
 * no Proc. Penal, CPC 294–311/318–538/995–1026, os capítulos da CF e o
 * Estatuto 1º–86/239–323. "Nova análise" do mesmo edital deve completar a
 * trilha sem perder o que já foi estudado.
 */
import { describe, expect, it } from "vitest";
import { extractProgramFromEditalText, extractedToTrailSubjects, topicIdentityKey } from "./extract-program";
import { COMPLEMENT_SUFFIX, mergeProgramIntoSubjects } from "./merge-program";
import { buildWeeksFromSubjects } from "./build-weeks";
import type { TrailSubject, TrailTopic } from "@/types/approval-trail";

type StudyWeekday = 1 | 2 | 3 | 4 | 5 | 6;

const EDITAL = `
ANEXO VIII
CONTEÚDO PROGRAMÁTICO
BLOCO II: Conhecimentos em Direito
30 questões:
1. DIREITO PENAL: Código Penal – artigos 293 a 305; 307; 308; 311-A; 312 a 317; 319 a
333; 336 e 337; 339 a 347; 357 e 359.
2. DIREITO PROCESSUAL PENAL: Código de Processo Penal – artigos 251 a 258; 261 a
267; 274; 351 a 372; 394 a 497; 531 a 538; 541 a 548; 574 a 667 e Lei n.º 9.099 de 26.09.1995
(artigos 60 a 83; 88 e 89).
3. DIREITO PROCESSUAL CIVIL:
3.1. Código de Processo Civil – artigos 144 a 155; 188 a 275; 294 a 311 e do 318 a 538; 994
a 1026;
3.2. Lei n.º 9.099 de 26.09.1995 (artigos 3º ao 19) e
3.3. Lei n.º 12.153 de 22/12/2009.
4. DIREITO CONSTITUCIONAL: Constituição Federal – Título II – Capítulos I, II e III; e Título
III – Capítulo VII com Seções I e II; e também o artigo 92.
5. DIREITO ADMINISTRATIVO:
5.1. Estatuto dos Funcionários Públicos Civis do Estado de São Paulo (Lei n.º 10.261/68) –
artigos 1º a 86; 171 a 175; 239 a 323 e
5.2. Lei Federal n.º 8.429/92 (Lei de Improbidade Administrativa).
`;

const fresh = () => extractedToTrailSubjects(extractProgramFromEditalText(EDITAL).subjects);

/** Trilha "antiga": sem as faixas perdidas, etapas sem lawRef, já estudadas e com material. */
function oldTrail(): TrailSubject[] {
  const lost = (s: TrailSubject, t: TrailSubject["topics"][0]) => {
    const n = Number(t.articleRef);
    if (/processual penal/i.test(s.name)) return t.lawRef !== "CPP";
    if (/processual civil/i.test(s.name))
      return t.lawRef === "CPC" && ((n >= 294 && n <= 538) || (n >= 995 && n <= 1026));
    if (/constitucional/i.test(s.name)) return t.articleRef !== "92";
    if (/administrativo/i.test(s.name))
      return t.lawRef === "Lei 10.261/68" && !(n >= 171 && n <= 175);
    return false;
  };
  return fresh().map((s) => ({
    ...s,
    topics: s.topics
      .filter((t) => !lost(s, t))
      .map((t) => {
        const { lawRef, ...rest } = t;
        // extrator antigo: sem lawRef; a lei só aparece no nome "(CPP)"
        return { ...rest, ...(lawRef && lawRef !== "CPP" && lawRef !== "CPC" ? { lawRef } : {}), status: "concluida" as const, explanation: "estudado" };
      }),
  }));
}

describe("Nova análise do mesmo edital completa a trilha", () => {
  const before = oldTrail();
  const res = mergeProgramIntoSubjects(before, fresh());
  const compl = (re: RegExp) =>
    res.subjects.find((s) => re.test(s.name) && s.name.endsWith(COMPLEMENT_SUFFIX))!;
  const lawKey = (t: TrailTopic) =>
    topicIdentityKey({ ...t, lawRef: t.lawRef ?? (/\(CPP\)/.test(t.name) ? "CPP" : /\(CPC\)/.test(t.name) ? "CPC" : "") });

  it("acrescenta o que faltava, em matérias 'complemento' no fim", () => {
    expect(res.sameEdital).toBe(true);
    expect(res.added).toBeGreaterThan(300);
    expect(compl(/processual penal/i).topics.map((t) => `${t.lawRef}:${t.articleRef}`)).toContain("Lei 9.099/1995:60");
    const pc = compl(/processual civil/i).topics.map((t) => t.articleRef);
    for (const a of ["294", "311", "318", "538", "995", "1026"]) expect(pc).toContain(a);
    expect(pc).not.toContain("994"); // já existia
    const cf = compl(/constitucional/i).topics.map((t) => t.name).join(" | ");
    expect(cf).toMatch(/Título II, Cap\. I /);
    expect(cf).toMatch(/Título III, Cap\. VII, Seção II/);
    const adm = compl(/administrativo/i).topics.map((t) => t.articleRef);
    for (const a of ["1", "86", "239", "323"]) expect(adm).toContain(a);
    expect(adm).not.toContain("171");
    // complementos depois de todas as matérias antigas
    expect(res.subjects.slice(0, before.length).map((s) => s.id)).toEqual(before.map((s) => s.id));
  });

  it("matérias antigas ficam IDÊNTICAS (mesmos dias, progresso e aulas)", () => {
    for (const old of before) {
      const now = res.subjects.find((s) => s.id === old.id)!;
      expect(now.topics).toEqual(old.topics);
    }
    const novas = res.subjects.slice(before.length).flatMap((s) => s.topics);
    expect(novas).toHaveLength(res.added);
    expect(novas.every((t) => t.status === "pendente" && !t.explanation)).toBe(true);
  });

  it("cronograma: os dias que já existiam não mudam", () => {
    const opts = { weeksTarget: 24, hoursPerWeek: 2, studyDays: [1, 2, 3, 4, 5] as StudyWeekday[], onlyWithMaterial: true };
    const antes = buildWeeksFromSubjects({ ...opts, subjects: before });
    const withMaterial = res.subjects.map((s) => ({
      ...s,
      topics: s.topics.map((t) => ({ ...t, explanation: t.explanation ?? "novo" })),
    }));
    const depois = buildWeeksFromSubjects({ ...opts, subjects: withMaterial });
    expect(depois.length).toBeGreaterThan(antes.length);
    expect(depois.slice(0, antes.length).map((w) => w.topicIds)).toEqual(antes.map((w) => w.topicIds));
  });

  it("não duplica etapas (inclusive as antigas sem lei) e rodar de novo não acrescenta nada", () => {
    const all = res.subjects.flatMap((s) => s.topics.map(lawKey));
    expect(new Set(all).size).toBe(all.length);
    const again = mergeProgramIntoSubjects(res.subjects, fresh());
    expect(again.added).toBe(0);
    expect(again.subjects).toHaveLength(res.subjects.length);
  });

  it("trilha completa: nada muda", () => {
    expect(mergeProgramIntoSubjects(fresh(), fresh()).added).toBe(0);
  });

  it("edital de outro concurso não é mesclado", () => {
    const other: TrailSubject[] = [
      { id: "x", name: "Raciocínio Lógico", questionCountHint: null, order: 1, topics: [{ id: "a", name: "Lógica proposicional", weightHint: "media", notes: "", status: "pendente" }] },
    ];
    expect(mergeProgramIntoSubjects(other, fresh()).sameEdital).toBe(false);
  });
});
