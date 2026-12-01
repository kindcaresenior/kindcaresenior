import { describe, expect, it } from "vitest";
import { employeePositionBadgeClass } from "../domain";
import type { EmployeePositionCode } from "../types";

describe("employeePositionBadgeClass", () => {
  it.each<[EmployeePositionCode | null | undefined, string]>([
    ["nurse", "badge badge-success"],
    ["caregiver", "badge badge-warning"],
    ["doctor", "badge badge-muted"],
    ["physiotherapist", "badge badge-muted"],
    ["nutritionist", "badge badge-muted"],
    ["psychologist", "badge badge-muted"],
    [null, "badge badge-muted"],
    [undefined, "badge badge-muted"],
  ])("maps %s to %s", (code, expected) => {
    expect(employeePositionBadgeClass(code)).toBe(expected);
  });
});
