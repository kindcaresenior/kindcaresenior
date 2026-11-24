import { describe, expect, it } from "vitest";
import { suggestShift } from "../domain/shift";
import { ageFromBirthDate } from "@/shared/utils/age";
import { normalizeSearch } from "@/shared/utils/text";

const at = (h: number, m: number) => new Date(2026, 10, 23, h, m);

describe("suggestShift", () => {
  it.each([
    [5, 59, "night"],
    [6, 0, "morning"],
    [11, 59, "morning"],
    [12, 0, "afternoon"],
    [17, 59, "afternoon"],
    [18, 0, "night"],
    [0, 0, "night"],
  ])("%i:%i is %s", (h, m, shift) => {
    expect(suggestShift(at(h, m))).toBe(shift);
  });
});

describe("ageFromBirthDate", () => {
  const today = new Date(2026, 2, 2, 10, 0); // 2026-03-02 local

  it("counts the birthday as completed on the day itself, with the UTC midnight string", () => {
    expect(ageFromBirthDate("1939-03-02T00:00:00+00:00", today)).toBe(87);
  });

  it("is one year younger the day before the birthday", () => {
    expect(ageFromBirthDate("1939-03-03T00:00:00+00:00", today)).toBe(86);
  });

  it("completes the year after the birthday and handles a birthday tomorrow", () => {
    expect(ageFromBirthDate("1939-03-01", today)).toBe(87);
    expect(ageFromBirthDate("1939-03-03", today)).toBe(86);
  });

  it("handles 29/02 in non leap years", () => {
    expect(ageFromBirthDate("1940-02-29", new Date(2026, 1, 28))).toBe(85);
    expect(ageFromBirthDate("1940-02-29", new Date(2026, 2, 1))).toBe(86);
    expect(ageFromBirthDate("1940-02-29", new Date(2028, 1, 29))).toBe(88);
  });

  it("returns null without a valid date", () => {
    expect(ageFromBirthDate(null)).toBeNull();
    expect(ageFromBirthDate("abc")).toBeNull();
  });
});

describe("normalizeSearch", () => {
  it("ignores accents and case", () => {
    expect(normalizeSearch("  José  ÂNGELO ")).toBe("jose  angelo");
    expect(normalizeSearch(null)).toBe("");
    expect(normalizeSearch("308-A")).toBe("308-a");
  });
});
