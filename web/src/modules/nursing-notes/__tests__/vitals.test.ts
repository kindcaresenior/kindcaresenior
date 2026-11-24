import { describe, expect, it } from "vitest";
import {
  extractLegacyBlocks,
  legacyToStructured,
  parseVitalSignsFromNote,
  resolveNoteVitals,
} from "../domain/vitals";

const block = (...lines: string[]) => ["[SINAIS_VITAIS]", ...lines, "[/SINAIS_VITAIS]"].join("\n");

describe("parseVitalSignsFromNote (legacy read)", () => {
  it("returns empty array when note has no vitals block", () => {
    expect(parseVitalSignsFromNote("Paciente estável")).toEqual([]);
  });

  it("parses all legacy vital signs, keyed by the display key and with the raw text", () => {
    const note = [
      block("PA: 120/80 mmHg", "FC: 72 bpm", "Temp: 36.5", "SpO2: 98", "FR: 16", "Glicemia: 95"),
      "Paciente orientado.",
    ].join("\n");

    expect(parseVitalSignsFromNote(note)).toEqual([
      { key: "blood_pressure", raw: "120/80 mmHg" },
      { key: "heart_rate", raw: "72 bpm" },
      { key: "temperature", raw: "36.5" },
      { key: "oxygen_saturation", raw: "98" },
      { key: "respiratory_rate", raw: "16" },
      { key: "blood_glucose", raw: "95" },
    ]);
  });

  it("does not return Portuguese labels (labels belong to the catalog)", () => {
    const [item] = parseVitalSignsFromNote(block("PA: 130/85"));
    expect(Object.keys(item).sort()).toEqual(["key", "raw"]);
  });

  it("parses partial vitals", () => {
    expect(parseVitalSignsFromNote(block("PA: 130/85"))).toEqual([
      { key: "blood_pressure", raw: "130/85" },
    ]);
  });

  it("returns empty array for empty vitals block", () => {
    expect(parseVitalSignsFromNote("[SINAIS_VITAIS]\n[/SINAIS_VITAIS]")).toEqual([]);
  });

  it("does not let an empty line swallow the next one", () => {
    expect(parseVitalSignsFromNote(block("PA:", "FC: 72"))).toEqual([
      { key: "heart_rate", raw: "72" },
    ]);
  });
});

describe("extractLegacyBlocks", () => {
  it("returns every block exactly as written", () => {
    const first = block("PA: 120/80");
    const second = "[SINAIS_VITAIS]\r\nFC: 70\r\n[/SINAIS_VITAIS]";
    expect(extractLegacyBlocks(`x\n${first}\ny ${second}`)).toEqual([first, second]);
    expect(extractLegacyBlocks("sem bloco")).toEqual([]);
  });
});

describe("legacyToStructured", () => {
  it("converts the usual formats", () => {
    const { values, failures } = legacyToStructured(
      block("PA: 120x80", "FC: 72 bpm", "Temp: 36,5", "SpO2: 98%", "FR: 16", "Glicemia: 95 mg/dL"),
    );
    expect(failures).toEqual([]);
    expect(values).toEqual({
      systolic_pressure: 120,
      diastolic_pressure: 80,
      heart_rate: 72,
      temperature: 36.5,
      oxygen_saturation: 98,
      respiratory_rate: 16,
      blood_glucose: 95,
    });
  });

  it("accepts only the expected unit of each sign, like the API importer", () => {
    const { values, failures } = legacyToStructured(
      block("FC: 72 bpm", "Temp: 36,5 °C", "SpO2: 98%", "FR: 16 irpm", "Glicemia: 95 mg/dL"),
    );
    expect(failures).toEqual([]);
    expect(values).toMatchObject({
      heart_rate: 72,
      temperature: 36.5,
      oxygen_saturation: 98,
      respiratory_rate: 16,
      blood_glucose: 95,
    });
  });

  it("accepts 120/80 mmHg", () => {
    expect(legacyToStructured(block("PA: 120/80 mmHg")).values).toMatchObject({
      systolic_pressure: 120,
      diastolic_pressure: 80,
    });
  });

  it("never corrects a pressure in cmHg (12x8 is a failure, not 120/80)", () => {
    const { values, failures } = legacyToStructured(block("PA: 12x8", "FC: 72"));
    expect(failures).toEqual([{ key: "blood_pressure", raw: "12x8" }]);
    expect(values.systolic_pressure).toBeNull();
    expect(values.diastolic_pressure).toBeNull();
    expect(values.heart_rate).toBe(72);
  });

  it.each([
    ["FC: muito alta"],
    ["FC: 72.5"],
    ["FC: 10"],
    ["FC: 72/80"],
    ["FC: 1.5.3"],
    ["Temp: 36.55"],
    ["Temp: 50"],
    ["PA: 80/120"],
    ["PA: abc"],
    ["PA: 120/80 cmHg"],
    ["Glicemia: 90 mmol/L"],
    ["SpO2: 98 bpm"],
    ["FR: 16 bpm"],
  ])("fails (without guessing) on %s", (line) => {
    const { failures } = legacyToStructured(block(line));
    expect(failures).toHaveLength(1);
  });
});

describe("resolveNoteVitals (display table)", () => {
  const legacyNote = `${block("PA: 120/80", "FC: 72")}\nTexto`;
  const structured = {
    systolic_pressure: 130,
    diastolic_pressure: 85,
    heart_rate: 70,
    temperature: null,
    oxygen_saturation: null,
    respiratory_rate: null,
    blood_glucose: null,
    measured_at: "2026-06-10T10:00:00Z",
  };

  it("recorded + legacy block: shows vital_signs, ignoring the block", () => {
    const result = resolveNoteVitals({
      note: legacyNote,
      vital_signs: structured,
      vital_signs_status: "recorded",
    });
    expect(result.kind).toBe("structured");
    if (result.kind === "structured") {
      expect(result.values.systolic_pressure).toBe(130);
      expect(result.values).not.toHaveProperty("measured_at");
    }
  });

  it("recorded without block: shows vital_signs", () => {
    expect(
      resolveNoteVitals({ note: "Texto", vital_signs: structured, vital_signs_status: "recorded" }).kind,
    ).toBe("structured");
  });

  it("removed + legacy block: no measurement, the block is only history", () => {
    const result = resolveNoteVitals({
      note: legacyNote,
      vital_signs: null,
      vital_signs_status: "removed",
    });
    expect(result.kind).toBe("none");
    expect(result).toEqual({
      kind: "none",
      legacyHistory: [
        { key: "blood_pressure", raw: "120/80" },
        { key: "heart_rate", raw: "72" },
      ],
    });
  });

  it("removed without block: nothing", () => {
    expect(
      resolveNoteVitals({ note: "Texto", vital_signs: null, vital_signs_status: "removed" }),
    ).toEqual({ kind: "none" });
  });

  it("none + legacy block: shows the legacy items", () => {
    const result = resolveNoteVitals({ note: legacyNote, vital_signs: null, vital_signs_status: "none" });
    expect(result).toEqual({
      kind: "legacy",
      items: [
        { key: "blood_pressure", raw: "120/80" },
        { key: "heart_rate", raw: "72" },
      ],
    });
  });

  it("none without block: nothing", () => {
    expect(
      resolveNoteVitals({ note: "Texto", vital_signs: null, vital_signs_status: "none" }),
    ).toEqual({ kind: "none" });
  });

  it("missing status behaves like none", () => {
    expect(resolveNoteVitals({ note: legacyNote }).kind).toBe("legacy");
  });
});
