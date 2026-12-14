import { describe, expect, it } from "vitest";
import {
  definitionMissesOwnArticle,
  extractOfficialArticle,
  pinDefinitionToOfficialText,
  topicArticleNumber,
} from "./pin-legal-definition";

const LEGAL = `[Código de Processo Penal — Art. 544]
Art. 544. Realizadas as diligências que, salvo motivo de força maior, deverão concluir-se dentro de vinte dias, serão os autos conclusos para julgamento.

[Código de Processo Penal — Art. 486]
Art. 486. Antes de proceder-se à votação de cada quesito, o juiz presidente mandará distribuir aos jurados pequenas cédulas.`;

describe("topicArticleNumber", () => {
  it("lê do nome da etapa ou do articleRef", () => {
    expect(topicArticleNumber("Art. 544 (CPP)")).toBe("544");
    expect(topicArticleNumber("Restauração", "544")).toBe("544");
  });
});

describe("extractOfficialArticle", () => {
  it("pega só o bloco do artigo pedido", () => {
    const ex = extractOfficialArticle(LEGAL, "544");
    expect(ex).toContain("vinte dias");
    expect(ex).not.toContain("jurados");
  });
});

describe("definitionMissesOwnArticle", () => {
  it("detecta quando a IA fala de outro artigo", () => {
    expect(
      definitionMissesOwnArticle(
        "O art. 486 trata da distribuição de cédulas aos jurados no plenário.",
        "544",
      ),
    ).toBe(true);
    expect(
      definitionMissesOwnArticle(
        "O art. 544 fecha as diligências da restauração de autos em vinte dias.",
        "544",
      ),
    ).toBe(false);
  });
});

describe("pinDefinitionToOfficialText", () => {
  it("prefixa texto oficial e corrige definição desviada", () => {
    const out = pinDefinitionToOfficialText(
      [
        {
          kind: "teoria",
          title: "Definição — Art. 544",
          definition:
            "O art. 486 manda o juiz distribuir cédulas com sim e não aos jurados.",
        },
      ],
      "Art. 544 (CPP)",
      LEGAL,
    );
    expect(out[0]!.definition).toContain("Texto oficial (Art. 544)");
    expect(out[0]!.definition).toContain("vinte dias");
    expect(out[0]!.definition).not.toMatch(/art\. 486/i);
  });
});
