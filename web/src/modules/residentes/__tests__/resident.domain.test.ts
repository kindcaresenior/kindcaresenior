import { describe, it, expect } from "vitest";
import {
  defaultResidentStatusMap,
  defaultResidentCareStatusMap,
} from "../domain";

describe("Resident domain — status maps", () => {
  describe("defaultResidentStatusMap", () => {
    it("contains all 7 resident statuses", () => {
      const keys = Object.keys(defaultResidentStatusMap);
      expect(keys).toHaveLength(7);
    });

    it.each([
      ["active", "Ativo", "badge badge-success"],
      ["leave", "Ausente / Licença", "badge badge-warning"],
      ["hospitalized", "Hospitalizado", "badge badge-danger"],
      ["pre_admission", "Pré-admissão", "badge badge-muted"],
      ["discharged", "Alta / Demitido", "badge badge-muted"],
      ["transferred", "Transferido", "badge badge-warning"],
      ["deceased", "Óbito", "badge badge-danger"],
    ] as const)("maps %s to label %s with class %s", (value, label, cssClass) => {
      const status = defaultResidentStatusMap[value];
      expect(status).toBeDefined();
      expect(status.value).toBe(value);
      expect(status.label).toBe(label);
      expect(status.cssClass).toBe(cssClass);
    });
  });

  describe("defaultResidentCareStatusMap", () => {
    it("contains all 3 care statuses", () => {
      const keys = Object.keys(defaultResidentCareStatusMap);
      expect(keys).toHaveLength(3);
    });

    it.each([
      ["stable", "Estável", "badge badge-success"],
      ["under_observation", "Observação", "badge badge-warning"],
      ["special_care", "Cuidados Especiais", "badge badge-danger"],
    ] as const)("maps %s to label %s with class %s", (value, label, cssClass) => {
      const status = defaultResidentCareStatusMap[value];
      expect(status).toBeDefined();
      expect(status.value).toBe(value);
      expect(status.label).toBe(label);
      expect(status.cssClass).toBe(cssClass);
    });
  });
});
