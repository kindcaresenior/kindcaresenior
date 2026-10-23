import { describe, expect, it } from "vitest";
import {
  adherenceBand,
  ADHERENCE_BAND_CLASSES,
  stockLevelClasses,
  stockLevelLabelKey,
  residentStatusLabelKey,
  careStatusLabelKey,
  ageRangeLabelKey,
  mealTypeLabelKey,
  dietTypeLabelKey,
  barWidth,
  countOf,
  LOW_ACCEPTANCE_THRESHOLD,
} from "../domain";

describe("chaves de rótulo", () => {
  it("monta a chave do stock_level a partir do valor", () => {
    expect(stockLevelLabelKey("out")).toBe("reports.stockLevel.out");
    expect(stockLevelLabelKey("low")).toBe("reports.stockLevel.low");
    expect(stockLevelLabelKey("regular")).toBe("reports.stockLevel.regular");
    expect(stockLevelLabelKey(null)).toBe("");
  });

  it("monta chaves de status de residente e cuidado", () => {
    expect(residentStatusLabelKey("active")).toBe("reports.residentStatus.active");
    expect(residentStatusLabelKey(undefined)).toBe("");
    expect(careStatusLabelKey("under_observation")).toBe(
      "reports.careStatus.under_observation",
    );
  });

  it("converte o bucket 90+ em 90_plus para a chave", () => {
    expect(ageRangeLabelKey("90+")).toBe("reports.ageRange.90_plus");
    expect(ageRangeLabelKey("80-89")).toBe("reports.ageRange.80-89");
  });

  it("monta chaves de tipo de refeição e dieta", () => {
    expect(mealTypeLabelKey("breakfast")).toBe("reports.mealType.breakfast");
    expect(dietTypeLabelKey("pureed")).toBe("reports.dietType.pureed");
    expect(dietTypeLabelKey(null)).toBe("");
  });
});

describe("adherenceBand", () => {
  it("classifica >= 95 como good", () => {
    expect(adherenceBand(95)).toBe("good");
    expect(adherenceBand(100)).toBe("good");
  });

  it("classifica >= 80 e < 95 como attention", () => {
    expect(adherenceBand(80)).toBe("attention");
    expect(adherenceBand(94.9)).toBe("attention");
  });

  it("classifica < 80 como critical", () => {
    expect(adherenceBand(79.9)).toBe("critical");
    expect(adherenceBand(0)).toBe("critical");
  });

  it("sem doses (null/undefined) não produz banda", () => {
    expect(adherenceBand(null)).toBeNull();
    expect(adherenceBand(undefined)).toBeNull();
  });

  it("cada banda tem classe própria", () => {
    expect(ADHERENCE_BAND_CLASSES.good).toBeTruthy();
    expect(ADHERENCE_BAND_CLASSES.attention).toBeTruthy();
    expect(ADHERENCE_BAND_CLASSES.critical).toBeTruthy();
  });
});

describe("stockLevelClasses", () => {
  it("pinta zerado com erro e regular com terciário", () => {
    expect(stockLevelClasses("out")).toContain("error");
    expect(stockLevelClasses("low")).toContain("secondary");
    expect(stockLevelClasses("regular")).toContain("tertiary");
  });
});

describe("barWidth", () => {
  it("calcula a largura relativa ao máximo", () => {
    expect(barWidth(5, 10)).toBe("50%");
    expect(barWidth(10, 10)).toBe("100%");
  });

  it("zero e máximo zero não geram largura", () => {
    expect(barWidth(0, 10)).toBe("0%");
    expect(barWidth(5, 0)).toBe("0%");
  });
});

describe("countOf", () => {
  it("busca a contagem pela chave/valor", () => {
    const rows = [
      { status: "active", count: 3 },
      { status: "discharged", count: 1 },
    ];

    expect(countOf(rows, "status", "active")).toBe(3);
    expect(countOf(rows, "status", "missing")).toBe(0);
  });
});

describe("LOW_ACCEPTANCE_THRESHOLD", () => {
  it("fica em 60%", () => {
    expect(LOW_ACCEPTANCE_THRESHOLD).toBe(60);
  });
});
