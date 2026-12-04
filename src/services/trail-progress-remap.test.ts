/**
 * Remontar o cronograma (ex.: depois de completar a trilha com o edital) não
 * pode perder nem inventar progresso.
 */
import { beforeEach, describe, expect, it } from "vitest";
import { trailProgressStore } from "./trail-progress-store";
import type { TrailWeekProgress } from "@/types/trail-progress";

const T = "trail_x";

function seed(week: number, topicIds: string[], status: TrailWeekProgress["status"]) {
  trailProgressStore.save({
    trailId: T,
    week,
    status,
    activeModuleId: null,
    activeModuleIndex: null,
    completedModuleIds: status === "concluida" ? ["m1"] : [],
    practiceAnswers: {},
    chat: [],
    topicIds,
    updatedAt: new Date().toISOString(),
  });
}

const st = (week: number) => trailProgressStore.get(T, week).status;

describe("remapByTopics", () => {
  beforeEach(() => {
    trailProgressStore.clearTrail(T);
  });

  it("dias iguais continuam concluídos; dias novos no fim ficam pendentes", () => {
    seed(1, ["a", "b"], "concluida");
    seed(2, ["c", "d"], "concluida");
    seed(3, ["e"], "em-andamento");
    trailProgressStore.remapByTopics(T, [
      { week: 1, topicIds: ["a", "b"] },
      { week: 2, topicIds: ["c", "d"] },
      { week: 3, topicIds: ["e"] },
      { week: 4, topicIds: ["n1", "n2"] },
      { week: 5, topicIds: ["n3"] },
    ]);
    expect([1, 2, 3, 4, 5].map(st)).toEqual(["concluida", "concluida", "em-andamento", "pendente", "pendente"]);
  });

  it("progresso acompanha o conteúdo quando o dia muda de número", () => {
    seed(1, ["a", "b"], "concluida");
    seed(2, ["c", "d"], "concluida");
    trailProgressStore.remapByTopics(T, [
      { week: 1, topicIds: ["n1"] },
      { week: 2, topicIds: ["a", "b"] },
      { week: 3, topicIds: ["c", "d"] },
    ]);
    // o dia 1 agora é conteúdo novo: não herda o "concluído" pelo número
    expect([1, 2, 3].map(st)).toEqual(["pendente", "concluida", "concluida"]);
  });

  it("dia que ganhou etapas novas deixa de estar concluído (mas não perde o que fez)", () => {
    seed(1, ["a", "b"], "concluida");
    trailProgressStore.remapByTopics(T, [{ week: 1, topicIds: ["a", "b", "n1"] }]);
    const p = trailProgressStore.get(T, 1);
    expect(p.status).toBe("em-andamento");
    expect(p.completedModuleIds).toEqual(["m1"]);
  });

  it("um dia não 'rouba' o progresso exato de outro por uma etapa em comum", () => {
    seed(1, ["a", "b"], "concluida");
    seed(2, ["b2", "c"], "concluida");
    trailProgressStore.remapByTopics(T, [
      { week: 1, topicIds: ["x", "c"] },
      { week: 2, topicIds: ["b2", "c"].reverse() },
      { week: 3, topicIds: ["a", "b"] },
    ]);
    expect(trailProgressStore.get(T, 2).completedModuleIds).toEqual(["m1"]);
    expect(st(2)).toBe("concluida");
    expect(st(3)).toBe("concluida");
    expect(st(1)).toBe("pendente");
  });
});
