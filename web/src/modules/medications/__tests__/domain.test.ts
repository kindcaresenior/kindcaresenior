import { describe, expect, it } from "vitest";
import {
  stockLevelOf,
  isControlled,
  isActiveMedication,
  timeLabel,
  shiftOf,
  peakShiftLabel,
  formatNamesList,
} from "../domain";

describe("medications domain", () => {
  describe("stockLevelOf", () => {
    it("retorna 'out' para quantidade zero ou negativa", () => {
      expect(stockLevelOf({ stock_quantity: 0, minimum_stock_threshold: 10 })).toBe("out");
      expect(stockLevelOf({ stock_quantity: -2, minimum_stock_threshold: 10 })).toBe("out");
    });

    it("retorna 'low' para quantidade menor ou igual à cota mínima", () => {
      expect(stockLevelOf({ stock_quantity: 10, minimum_stock_threshold: 10 })).toBe("low");
      expect(stockLevelOf({ stock_quantity: 5, minimum_stock_threshold: 10 })).toBe("low");
    });

    it("retorna 'regular' para estoque acima da cota mínima", () => {
      expect(stockLevelOf({ stock_quantity: 11, minimum_stock_threshold: 10 })).toBe("regular");
      expect(stockLevelOf({ stock_quantity: 100, minimum_stock_threshold: 10 })).toBe("regular");
    });
  });

  describe("isControlled", () => {
    it("identifica medicamentos sob controle especial, psicotrópicos e entorpecentes", () => {
      expect(isControlled({ prescription_type: "special_control" })).toBe(true);
      expect(isControlled({ prescription_type: "psychotropic" })).toBe(true);
      expect(isControlled({ prescription_type: "narcotic" })).toBe(true);
    });

    it("retorna false para receitas padrão ou nulas", () => {
      expect(isControlled({ prescription_type: "simple" })).toBe(false);
      expect(isControlled({ prescription_type: null })).toBe(false);
      expect(isControlled({ prescription_type: null as unknown as string })).toBe(false);
    });
  });

  describe("isActiveMedication", () => {
    it("retorna true para status active e false para discontinued", () => {
      expect(isActiveMedication({ status: "active" as any })).toBe(true);
      expect(isActiveMedication({ status: "discontinued" as any })).toBe(false);
    });
  });

  describe("timeLabel & shift helpers", () => {
    it("formata horários ISO corretamente", () => {
      expect(timeLabel("invalid")).toBe("—");
      const res = timeLabel("2026-09-07T08:30:00Z");
      expect(res).toMatch(/\d{2}:\d{2}/);
    });

    it("determina os turnos clínicos baseados na hora", () => {
      expect(shiftOf("2026-09-07T08:00:00")).toBe("manha");
      expect(shiftOf("2026-09-07T14:00:00")).toBe("tarde");
      expect(shiftOf("2026-09-07T20:00:00")).toBe("noite");
    });

    it("retorna os rótulos de pico de turno", () => {
      expect(peakShiftLabel("2026-09-07T09:00:00")).toBe("Pico do Turno Matutino");
      expect(peakShiftLabel("2026-09-07T15:00:00")).toBe("Pico do Turno Vespertino");
      expect(peakShiftLabel("2026-09-07T21:00:00")).toBe("Pico do Turno Noturno");
    });
  });

  describe("formatNamesList", () => {
    it("formata listas vazias, de 1, 2 ou 3+ nomes", () => {
      expect(formatNamesList([])).toBe("");
      expect(formatNamesList(["Losartana"])).toBe("Losartana");
      expect(formatNamesList(["Losartana", "Dipirona"])).toBe("Losartana & Dipirona");
      expect(formatNamesList(["Losartana", "Dipirona", "Omeprazol"])).toBe(
        "Losartana, Dipirona & Omeprazol",
      );
    });
  });
});
