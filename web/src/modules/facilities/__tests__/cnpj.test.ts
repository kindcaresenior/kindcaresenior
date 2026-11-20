import { describe, expect, it } from "vitest";
import { formatCnpj, isValidCnpj } from "../cnpj";

describe("isValidCnpj", () => {
  it.each([
    ["12.345.678/0001-95", true],
    ["12.ABC.345/01DE-35", true],
    ["12abc34501de35", true],
    ["12345678000195", true],
    ["12.345.678/0001-90", false],
    ["11.111.111/1111-11", false],
    ["1234567800019", false],
    ["--", false],
    ["./", false],
    ["", true],
    ["   ", true],
    [null, true],
  ])("valida %s", (value, expected) => {
    expect(isValidCnpj(value)).toBe(expected);
  });
});

describe("formatCnpj", () => {
  it.each([
    ["12345678000195", "12.345.678/0001-95"],
    ["12.345.678/0001-95", "12.345.678/0001-95"],
    ["13ABC34501DE06", "13.ABC.345/01DE-06"],
    ["1234567800019", "1234567800019"],
    ["", null],
    [null, null],
  ])("formata %s", (value, expected) => {
    expect(formatCnpj(value)).toBe(expected);
  });
});
