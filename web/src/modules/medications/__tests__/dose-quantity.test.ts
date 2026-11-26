import { describe, expect, it } from "vitest";
import { isValidDoseQuantity } from "../domain/dose-quantity";

describe("dose quantity", () => {
  it.each([["", true], ["0.01", true], ["99999999.99", true], ["0", false], ["-1", false], ["0.001", false], ["100000000", false], ["abc", false]])("validates %s", (value, valid) => {
    expect(isValidDoseQuantity(value as string)).toBe(valid);
  });
});
