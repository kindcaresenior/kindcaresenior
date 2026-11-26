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
      ["active", "residents.status.active", "badge badge-success"],
      ["leave", "residents.status.leave", "badge badge-warning"],
      ["hospitalized", "residents.status.hospitalized", "badge badge-danger"],
      ["pre_admission", "residents.status.pre_admission", "badge badge-muted"],
      ["discharged", "residents.status.discharged", "badge badge-muted"],
      ["transferred", "residents.status.transferred", "badge badge-warning"],
      ["deceased", "residents.status.deceased", "badge badge-danger"],
    ] as const)("maps %s to labelKey %s with class %s", (value, labelKey, cssClass) => {
      const status = defaultResidentStatusMap[value];
      expect(status).toBeDefined();
      expect(status.value).toBe(value);
      expect(status.labelKey).toBe(labelKey);
      expect(status.cssClass).toBe(cssClass);
    });
  });

  describe("defaultResidentCareStatusMap", () => {
    it("contains all 3 care statuses", () => {
      const keys = Object.keys(defaultResidentCareStatusMap);
      expect(keys).toHaveLength(3);
    });

    it.each([
      ["stable", "residents.careStatus.stable", "badge badge-success"],
      ["under_observation", "residents.careStatus.under_observation", "badge badge-warning"],
      ["special_care", "residents.careStatus.special_care", "badge badge-danger"],
    ] as const)("maps %s to labelKey %s with class %s", (value, labelKey, cssClass) => {
      const status = defaultResidentCareStatusMap[value];
      expect(status).toBeDefined();
      expect(status.value).toBe(value);
      expect(status.labelKey).toBe(labelKey);
      expect(status.cssClass).toBe(cssClass);
    });
  });
});
