import { describe, expect, it } from "vitest";
import {
  VITAL_SIGN_DISPLAY_ORDER,
  VITAL_SIGN_FIELDS,
  emptyVitalSignsForm,
  emptyVitalSignsValues,
} from "../domain/fields";
import { VITAL_SIGN_RANGES, validateVitalSigns, vitalSignErrorParams } from "../domain/ranges";
import {
  fromVitalSigns,
  hasAnyVitalSigns,
  parseVitalNumber,
  toVitalSignsPayload,
  validateVitalSignsForm,
} from "../domain/payload";
import { valuesToDisplayItems } from "../domain/display";
import { createI18nInstance } from "@/i18n";

describe("fields", () => {
  it("uses the API field names, in the contract order", () => {
    expect([...VITAL_SIGN_FIELDS]).toEqual([
      "systolic_pressure",
      "diastolic_pressure",
      "heart_rate",
      "temperature",
      "oxygen_saturation",
      "respiratory_rate",
      "blood_glucose",
    ]);
    expect(VITAL_SIGN_DISPLAY_ORDER).toEqual([
      "blood_pressure",
      "heart_rate",
      "temperature",
      "oxygen_saturation",
      "respiratory_rate",
      "blood_glucose",
    ]);
  });

  it("has a label and a unit in the catalog for every display key, in both locales", () => {
    for (const locale of ["pt-BR", "en"] as const) {
      const { te } = createI18nInstance(locale).global;
      for (const key of VITAL_SIGN_DISPLAY_ORDER) {
        expect(te(`vitalSigns.labels.${key}`)).toBe(true);
        expect(te(`vitalSigns.units.${key}`)).toBe(true);
        expect(te(`vitalSigns.abbreviations.${key}`)).toBe(true);
      }
      for (const field of VITAL_SIGN_FIELDS) {
        expect(te(`vitalSigns.fields.${field}`)).toBe(true);
        expect(te(`common.fields.vital_signs.${field}`)).toBe(true);
      }
    }
  });

  it("units follow the spec", () => {
    const { t } = createI18nInstance("pt-BR").global;
    expect(VITAL_SIGN_DISPLAY_ORDER.map((k) => t(`vitalSigns.units.${k}`))).toEqual([
      "mmHg",
      "bpm",
      "°C",
      "%",
      "rpm",
      "mg/dL",
    ]);
  });
});

describe("ranges (TASK-720 section 2, value by value)", () => {
  it.each([
    ["systolic_pressure", 40, 300, true, 0],
    ["diastolic_pressure", 20, 200, true, 0],
    ["heart_rate", 20, 250, true, 0],
    ["temperature", 30, 45, false, 1],
    ["oxygen_saturation", 50, 100, true, 0],
    ["respiratory_rate", 4, 80, true, 0],
    ["blood_glucose", 10, 1500, true, 0],
  ] as const)("%s is %i-%i (integer=%s, decimals=%i)", (field, min, max, integer, decimals) => {
    expect(VITAL_SIGN_RANGES[field]).toEqual({ min, max, integer, decimals });
  });

  const values = (patch: Partial<ReturnType<typeof emptyVitalSignsValues>>) => ({
    ...emptyVitalSignsValues(),
    ...patch,
  });

  it("accepts the boundaries and rejects just outside them", () => {
    for (const field of VITAL_SIGN_FIELDS) {
      if (field === "systolic_pressure" || field === "diastolic_pressure") continue;
      const { min, max } = VITAL_SIGN_RANGES[field];
      expect(validateVitalSigns(values({ [field]: min }))).toEqual({});
      expect(validateVitalSigns(values({ [field]: max }))).toEqual({});
      expect(validateVitalSigns(values({ [field]: min - 1 }))[field]).toBe(
        "vitalSigns.validation.outOfRange",
      );
      expect(validateVitalSigns(values({ [field]: max + 1 }))[field]).toBe(
        "vitalSigns.validation.outOfRange",
      );
    }
  });

  it("validates the pressure pair", () => {
    expect(validateVitalSigns(values({ systolic_pressure: 120, diastolic_pressure: 80 }))).toEqual({});
    expect(validateVitalSigns(values({ systolic_pressure: 120, diastolic_pressure: 120 }))).toEqual({
      diastolic_pressure: "vitalSigns.validation.diastolicNotLower",
    });
    expect(validateVitalSigns(values({ systolic_pressure: 120 }))).toEqual({
      diastolic_pressure: "vitalSigns.validation.pressureIncomplete",
    });
    expect(validateVitalSigns(values({ diastolic_pressure: 80 }))).toEqual({
      systolic_pressure: "vitalSigns.validation.pressureIncomplete",
    });
  });

  it("rejects decimals where the API wants integers and more than one temperature decimal", () => {
    expect(validateVitalSigns(values({ heart_rate: 72.5 })).heart_rate).toBe(
      "vitalSigns.validation.notInteger",
    );
    expect(validateVitalSigns(values({ temperature: 36.55 })).temperature).toBe(
      "vitalSigns.validation.tooManyDecimals",
    );
    expect(validateVitalSigns(values({ temperature: 36.5 }))).toEqual({});
  });

  it("returns catalog keys that exist in both locales and take the range params", () => {
    for (const locale of ["pt-BR", "en"] as const) {
      const { te, t } = createI18nInstance(locale).global;
      for (const key of [
        "notANumber",
        "notInteger",
        "outOfRange",
        "tooManyDecimals",
        "pressureIncomplete",
        "diastolicNotLower",
      ]) {
        expect(te(`vitalSigns.validation.${key}`)).toBe(true);
      }
      expect(t("vitalSigns.validation.outOfRange", vitalSignErrorParams("heart_rate"))).toContain("250");
    }
  });
});

describe("payload", () => {
  it("parses a decimal comma", () => {
    expect(parseVitalNumber("36,5")).toBe(36.5);
    expect(parseVitalNumber(" 72 ")).toBe(72);
    expect(parseVitalNumber("")).toBeNull();
    expect(parseVitalNumber("abc")).toBeNaN();
    expect(parseVitalNumber("1,2,3")).toBeNaN();
  });

  it("returns null when everything is empty", () => {
    expect(toVitalSignsPayload(emptyVitalSignsForm())).toBeNull();
    expect(hasAnyVitalSigns(emptyVitalSignsForm())).toBe(false);
  });

  it("builds the full object, empty fields as null", () => {
    expect(
      toVitalSignsPayload({ ...emptyVitalSignsForm(), temperature: "36,5", heart_rate: "72" }),
    ).toEqual({ ...emptyVitalSignsValues(), temperature: 36.5, heart_rate: 72 });
  });

  it("round-trips API -> form -> API", () => {
    const api = {
      systolic_pressure: 120,
      diastolic_pressure: 80,
      heart_rate: 72,
      temperature: 36.5,
      oxygen_saturation: 98,
      respiratory_rate: 16,
      blood_glucose: 95,
    };
    expect(toVitalSignsPayload(fromVitalSigns(api))).toEqual(api);
    expect(fromVitalSigns(null)).toEqual(emptyVitalSignsForm());
    expect(fromVitalSigns({ ...emptyVitalSignsValues(), heart_rate: 60 }).heart_rate).toBe("60");
  });

  it("validates the text form (not a number, ranges, pressure)", () => {
    expect(validateVitalSignsForm({ ...emptyVitalSignsForm(), heart_rate: "abc" })).toEqual({
      heart_rate: "vitalSigns.validation.notANumber",
    });
    expect(validateVitalSignsForm({ ...emptyVitalSignsForm(), heart_rate: "300" }).heart_rate).toBe(
      "vitalSigns.validation.outOfRange",
    );
    expect(
      validateVitalSignsForm({
        ...emptyVitalSignsForm(),
        systolic_pressure: "80",
        diastolic_pressure: "90",
      }).diastolic_pressure,
    ).toBe("vitalSigns.validation.diastolicNotLower");
    expect(validateVitalSignsForm({ ...emptyVitalSignsForm(), temperature: "36,5" })).toEqual({});
  });
});

describe("valuesToDisplayItems", () => {
  const fmt = (v: number) => String(v);

  it("joins the pressure in one item and keeps only present values, in order", () => {
    expect(
      valuesToDisplayItems(
        { ...emptyVitalSignsValues(), systolic_pressure: 120, diastolic_pressure: 80, blood_glucose: 95, heart_rate: 72 },
        fmt,
      ),
    ).toEqual([
      { key: "blood_pressure", value: "120/80" },
      { key: "heart_rate", value: "72" },
      { key: "blood_glucose", value: "95" },
    ]);
  });

  it("does not show a half pressure", () => {
    expect(valuesToDisplayItems({ ...emptyVitalSignsValues(), systolic_pressure: 120 }, fmt)).toEqual([]);
  });
});
