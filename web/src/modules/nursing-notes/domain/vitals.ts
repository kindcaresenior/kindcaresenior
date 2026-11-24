// Leitura LEGADA dos sinais vitais gravados como texto dentro de `note`
// (`[SINAIS_VITAIS]...[/SINAIS_VITAIS]`) e a regra única de "o que esta nota
// exibe". Depois da TASK-720 a aferição é estruturada (`vital_signs`); o bloco
// em texto é histórico e NUNCA é removido do `note`.
//
// Esta é a ÚNICA implementação da regex do bloco legado.

import {
  VITAL_SIGN_DISPLAY_ORDER,
  emptyVitalSignsValues,
  type VitalSignDisplayKey,
  type VitalSignsValues,
} from "@/modules/vital-signs/domain/fields";
import { checkVitalSignValue } from "@/modules/vital-signs/domain/ranges";

export interface LegacyVitalItem {
  key: VitalSignDisplayKey;
  /** Texto como foi gravado ("120/80 mmHg"), sem tradução nem correção. */
  raw: string;
}

/** Cada bloco legado, byte a byte, na ordem em que aparece no texto. */
const BLOCK = /\[SINAIS_VITAIS\][\s\S]*?\[\/SINAIS_VITAIS\]/g;
const BLOCK_CONTENT = /\[SINAIS_VITAIS\]([\s\S]*?)\[\/SINAIS_VITAIS\]/;

// Os nomes legados (PA, FC, Temp, SpO2, FR, Glicemia) só existem aqui.
// `[ \t]*(\S.*)` não atravessa a quebra de linha: "PA:\nFC: 72" não vira PA = "FC: 72".
const LEGACY_PATTERNS: Record<VitalSignDisplayKey, RegExp> = {
  blood_pressure: /\bPA:[ \t]*(\S.*)/,
  heart_rate: /\bFC:[ \t]*(\S.*)/,
  temperature: /\bTemp:[ \t]*(\S.*)/,
  oxygen_saturation: /\bSpO2:[ \t]*(\S.*)/,
  respiratory_rate: /\bFR:[ \t]*(\S.*)/,
  blood_glucose: /\bGlicemia:[ \t]*(\S.*)/,
};

/** Blocos legados do texto (exatamente como estão), para reinserir ao salvar. */
export function extractLegacyBlocks(noteText: string): string[] {
  return noteText.match(BLOCK) ?? [];
}

/** Posição [início, fim) de cada bloco legado no texto. */
export function findLegacyBlockSpans(noteText: string): { start: number; end: number }[] {
  return [...noteText.matchAll(BLOCK)].map((match) => ({
    start: match.index ?? 0,
    end: (match.index ?? 0) + match[0].length,
  }));
}

export function hasLegacyBlock(noteText: string): boolean {
  return extractLegacyBlocks(noteText).length > 0;
}

export function parseVitalSignsFromNote(noteText: string): LegacyVitalItem[] {
  const match = noteText.match(BLOCK_CONTENT);
  if (!match) return [];

  const content = match[1];
  const items: LegacyVitalItem[] = [];
  for (const key of VITAL_SIGN_DISPLAY_ORDER) {
    const valueMatch = content.match(LEGACY_PATTERNS[key]);
    if (valueMatch) items.push({ key, raw: valueMatch[1].trim() });
  }
  return items;
}

export interface LegacyConversion {
  values: VitalSignsValues;
  failures: LegacyVitalItem[];
}

// Mesmas regras do importador da API (`LegacyVitalSignsParser`): número e, no
// máximo, a unidade ESPERADA do sinal. Outra unidade (por exemplo glicemia em
// mmol/L) não é convertida: entra em `failures`.
const PRESSURE = /^(\d+)\s*[/xX×]\s*(\d+)\s*(?:mmhg)?$/i;
const UNITS: Record<Exclude<VitalSignDisplayKey, "blood_pressure">, string> = {
  heart_rate: "bpm",
  temperature: "°\\s*c|º\\s*c|°|c",
  oxygen_saturation: "%",
  respiratory_rate: "rpm|irpm|ipm",
  blood_glucose: "mg\\/dl|mg",
};
const singleNumber = (key: Exclude<VitalSignDisplayKey, "blood_pressure">) =>
  new RegExp(`^(\\d+(?:[.,]\\d+)?)\\s*(?:${UNITS[key]})?$`, "iu");

function toNumber(text: string): number {
  return Number(text.replace(",", "."));
}

/**
 * Converte o bloco legado em valores estruturados. Valor que não vira número
 * ou que fica fora das faixas entra em `failures`. NUNCA corrige
 * automaticamente (não multiplica por 10, não troca cmHg por mmHg).
 */
export function legacyToStructured(noteText: string): LegacyConversion {
  const values = emptyVitalSignsValues();
  const failures: LegacyVitalItem[] = [];

  for (const item of parseVitalSignsFromNote(noteText)) {
    if (item.key === "blood_pressure") {
      const match = PRESSURE.exec(item.raw);
      if (!match) {
        failures.push(item);
        continue;
      }
      const systolic = Number(match[1]);
      const diastolic = Number(match[2]);
      const valid =
        checkVitalSignValue("systolic_pressure", systolic) === null &&
        checkVitalSignValue("diastolic_pressure", diastolic) === null &&
        diastolic < systolic;
      if (!valid) {
        failures.push(item);
        continue;
      }
      values.systolic_pressure = systolic;
      values.diastolic_pressure = diastolic;
      continue;
    }

    const match = singleNumber(item.key).exec(item.raw);
    const number = match ? toNumber(match[1]) : Number.NaN;
    if (!match || checkVitalSignValue(item.key, number) !== null) {
      failures.push(item);
      continue;
    }
    values[item.key] = number;
  }

  return { values, failures };
}

export type NoteVitals =
  | { kind: "structured"; values: VitalSignsValues }
  | { kind: "legacy"; items: LegacyVitalItem[] }
  | { kind: "none"; legacyHistory?: LegacyVitalItem[] };

export interface NoteVitalsSource {
  note: string;
  vital_signs?: (VitalSignsValues & { measured_at?: string }) | null;
  vital_signs_status?: "recorded" | "removed" | "none";
}

/**
 * Única regra de o que uma nota exibe como aferição:
 * - `recorded`: `vital_signs`;
 * - `removed`: nenhuma (o bloco legado vira só histórico em texto);
 * - `none` (ou ausente): o bloco legado, se houver.
 */
export function resolveNoteVitals(note: NoteVitalsSource): NoteVitals {
  const status = note.vital_signs_status ?? "none";
  const legacy = parseVitalSignsFromNote(note.note);

  if (status === "recorded" && note.vital_signs) {
    const values = emptyVitalSignsValues();
    for (const field of Object.keys(values) as (keyof VitalSignsValues)[]) {
      values[field] = note.vital_signs[field] ?? null;
    }
    return { kind: "structured", values };
  }
  if (status === "removed") {
    return legacy.length ? { kind: "none", legacyHistory: legacy } : { kind: "none" };
  }
  return legacy.length ? { kind: "legacy", items: legacy } : { kind: "none" };
}
