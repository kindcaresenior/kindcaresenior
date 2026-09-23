import { describe, expect, it } from "vitest";
import { parseVitalSignsFromNote } from "../domain/vitals";

describe("parseVitalSignsFromNote", () => {
  it("returns empty array when note has no vitals block", () => {
    expect(parseVitalSignsFromNote("Paciente estável")).toEqual([]);
  });

  it("parses all vital signs from a note", () => {
    const note = [
      "[SINAIS_VITAIS]",
      "PA: 120/80 mmHg",
      "FC: 72 bpm",
      "Temp: 36.5",
      "SpO2: 98",
      "[/SINAIS_VITAIS]",
      "Paciente orientado.",
    ].join("\n");

    expect(parseVitalSignsFromNote(note)).toEqual([
      { key: "pa", label: "Pressão Arterial", unit: "mmHg", value: "120/80 mmHg" },
      { key: "fc", label: "Frequência Cardíaca", unit: "bpm", value: "72 bpm" },
      { key: "temp", label: "Temperatura", unit: "°C", value: "36.5" },
      { key: "spo2", label: "Saturação O2", unit: "%", value: "98" },
    ]);
  });

  it("parses partial vitals", () => {
    const note = "[SINAIS_VITAIS]\nPA: 130/85\n[/SINAIS_VITAIS]";
    expect(parseVitalSignsFromNote(note)).toEqual([
      { key: "pa", label: "Pressão Arterial", unit: "mmHg", value: "130/85" },
    ]);
  });

  it("returns empty array for empty vitals block", () => {
    expect(parseVitalSignsFromNote("[SINAIS_VITAIS]\n[/SINAIS_VITAIS]")).toEqual([]);
  });
});
