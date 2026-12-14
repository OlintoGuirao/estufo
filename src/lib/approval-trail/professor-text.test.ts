import { describe, expect, it } from "vitest";
import {
  formatProfessorHtml,
  formatProfessorInline,
  normalizeProfessorPlainText,
  normalizeQuizAlternativeText,
} from "./professor-text";

describe("normalizeProfessorPlainText", () => {
  it("remove asteriscos de markdown e destaca com aspas", () => {
    const raw =
      "Vamos começar: *compreensão* e *interpretação* não são a mesma coisa. A **compreensão** é o que está escrito.";
    const out = normalizeProfessorPlainText(raw);
    expect(out).not.toMatch(/\*/);
    expect(out).toContain("«compreensão»");
    expect(out).toContain("«interpretação»");
  });
});

describe("normalizeQuizAlternativeText", () => {
  it("troca «sim»/«não» por aspas nas alternativas", () => {
    const out = normalizeQuizAlternativeText(
      "sete cédulas com a palavra «sim» e sete com a palavra «não»",
    );
    expect(out).not.toMatch(/[«»]/);
    expect(out).toContain('"sim"');
    expect(out).toContain('"não"');
  });
});

describe("formatProfessorHtml", () => {
  it("gera HTML com strong e parágrafos", () => {
    const html = formatProfessorHtml(
      "A **compreensão** é o que está no texto.\n\nA interpretação vai além.",
    );
    expect(html).toContain("<strong>compreensão</strong>");
    expect(html).toContain("<p>");
    expect(html).not.toContain("*");
  });
});

describe("formatProfessorInline", () => {
  it("converte « » em strong numa linha", () => {
    expect(formatProfessorInline("palavra «sim»")).toContain("<strong>sim</strong>");
  });
});
