/**
 * "Toda vez que abro no celular ou tablet ele gasta IA de novo."
 * A aula já gerada deve ser reaproveitada em qualquer aparelho.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";

const generate = vi.fn();
const store = {
  hydrate: vi.fn(),
  loadRemote: vi.fn(),
  saveNow: vi.fn(async (l: unknown) => l),
  get: vi.fn(),
};
const trail = {
  id: "trail_x",
  contestName: "TJSP",
  board: "VUNESP",
  role: "Escrevente",
  subjects: [],
  weeks: [
    {
      week: 7,
      focus: "Direito Processual Penal — Arts. 404–413",
      topicIds: ["blk", "blk-a405"],
      subjectNames: ["Direito Processual Penal"],
      activities: [],
      hoursSuggested: 2,
    },
  ],
};

vi.mock("./trail-week-lesson.fns", () => ({
  generateTrailWeekLesson: (...a: unknown[]) => generate(...a),
  askTrailProfessor: vi.fn(),
  generateTrailModuleQuestions: vi.fn(),
}));
vi.mock("./trail-week-lesson-store", () => ({ trailWeekLessonStore: store }));
vi.mock("./approval-trail-store", () => ({ approvalTrailStore: { get: () => trail } }));

const lesson = (extra: Record<string, unknown>) => ({
  trailId: "trail_x",
  week: 7,
  title: "Sessão 7: ...",
  modules: [{ id: "m1", kind: "teoria", title: "Definição — Art. 404 (CPP)", body: "x" }],
  ...extra,
});

beforeEach(() => {
  generate.mockReset();
  store.hydrate.mockReset();
  store.loadRemote.mockReset();
  store.saveNow.mockClear();
});

describe("ensureLesson", () => {
  it("cópia local antiga + aula certa no banco → usa o banco, NÃO chama a IA", async () => {
    store.hydrate.mockResolvedValue(lesson({ title: "Sessão 7: Direito Processual Penal — Arts. 365–404–413" }));
    store.loadRemote.mockResolvedValue(lesson({ topicSig: "blk|blk-a405" }));
    const { trailWeekLessonService } = await import("./trail-week-lesson.service");
    const got = await trailWeekLessonService.ensureLesson(7);
    expect(got.topicSig).toBe("blk|blk-a405");
    expect(generate).not.toHaveBeenCalled();
  });

  it("aula salva por outro aparelho com o foco escrito diferente não é regenerada", async () => {
    store.hydrate.mockResolvedValue(
      lesson({ topicSig: "blk|blk-a405", focus: "Direito Processual Penal — Arts. 404–413 (CPP)" }),
    );
    const { trailWeekLessonService } = await import("./trail-week-lesson.service");
    await trailWeekLessonService.ensureLesson(7);
    expect(generate).not.toHaveBeenCalled();
    expect(store.loadRemote).not.toHaveBeenCalled();
  });

  it("só gera quando nem o aparelho nem o banco têm a aula do dia — e marca as etapas", async () => {
    store.hydrate.mockResolvedValue(null);
    store.loadRemote.mockResolvedValue(null);
    generate.mockResolvedValue(lesson({}));
    const { trailWeekLessonService } = await import("./trail-week-lesson.service");
    const got = await trailWeekLessonService.ensureLesson(7);
    expect(generate).toHaveBeenCalledTimes(1);
    expect(got.topicSig).toBe("blk|blk-a405");
  });
});
