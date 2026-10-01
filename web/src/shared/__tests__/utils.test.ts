import { describe, expect, it } from "vitest";
import { formatDate } from "@/shared/utils";

describe("formatDate", () => {
  it("formata em pt-BR por padrão", () => {
    expect(formatDate("2026-10-01")).toBe("01/10/2026");
  });

  it("respeita o idioma informado (TASK-600)", () => {
    expect(formatDate("2026-10-01", "en")).toBe("10/1/2026");
  });

  it("usa o travessão para valor vazio ou inválido", () => {
    expect(formatDate(null)).toBe("—");
    expect(formatDate(undefined)).toBe("—");
    expect(formatDate("")).toBe("—");
    expect(formatDate("não é data")).toBe("—");
  });
});