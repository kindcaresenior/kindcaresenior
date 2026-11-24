import { VITAL_SIGN_FIELDS, type VitalSignField, type VitalSignsValues } from "./fields";

export interface VitalSignRange {
  min: number;
  max: number;
  integer: boolean;
  /** Máximo de casas decimais (0 para inteiros). */
  decimals: number;
}

// Limites de PLAUSIBILIDADE (guarda contra erro de digitação, não faixa
// clínica). Espelham `App\Http\Requests\Rules\VitalSignRules` (TASK-720); a
// API continua sendo a autoridade.
export const VITAL_SIGN_RANGES: Record<VitalSignField, VitalSignRange> = {
  systolic_pressure: { min: 40, max: 300, integer: true, decimals: 0 },
  diastolic_pressure: { min: 20, max: 200, integer: true, decimals: 0 },
  heart_rate: { min: 20, max: 250, integer: true, decimals: 0 },
  temperature: { min: 30, max: 45, integer: false, decimals: 1 },
  oxygen_saturation: { min: 50, max: 100, integer: true, decimals: 0 },
  respiratory_rate: { min: 4, max: 80, integer: true, decimals: 0 },
  blood_glucose: { min: 10, max: 1500, integer: true, decimals: 0 },
};

export type VitalSignErrorKey =
  | "vitalSigns.validation.notANumber"
  | "vitalSigns.validation.notInteger"
  | "vitalSigns.validation.outOfRange"
  | "vitalSigns.validation.tooManyDecimals"
  | "vitalSigns.validation.pressureIncomplete"
  | "vitalSigns.validation.diastolicNotLower";

export type VitalSignsErrors = Partial<Record<VitalSignField, VitalSignErrorKey>>;

/** Parâmetros de interpolação das mensagens de erro de um campo. */
export function vitalSignErrorParams(field: VitalSignField) {
  const { min, max, decimals } = VITAL_SIGN_RANGES[field];
  return { min, max, decimals };
}

function decimalPlaces(value: number): number {
  const text = String(value);
  const dot = text.indexOf(".");
  return dot === -1 ? 0 : text.length - dot - 1;
}

/** Primeiro erro de faixa/forma de um valor isolado, ou `null` se estiver válido. */
export function checkVitalSignValue(field: VitalSignField, value: number): VitalSignErrorKey | null {
  const range = VITAL_SIGN_RANGES[field];
  if (!Number.isFinite(value)) return "vitalSigns.validation.notANumber";
  if (range.integer && !Number.isInteger(value)) return "vitalSigns.validation.notInteger";
  if (!range.integer && decimalPlaces(value) > range.decimals) {
    return "vitalSigns.validation.tooManyDecimals";
  }
  if (value < range.min || value > range.max) return "vitalSigns.validation.outOfRange";
  return null;
}

/** Valida os valores numéricos; devolve CHAVES de catálogo, nunca texto. */
export function validateVitalSigns(values: VitalSignsValues): VitalSignsErrors {
  const errors: VitalSignsErrors = {};

  for (const field of VITAL_SIGN_FIELDS) {
    const value = values[field];
    if (value === null) continue;
    const error = checkVitalSignValue(field, value);
    if (error) errors[field] = error;
  }

  const { systolic_pressure: systolic, diastolic_pressure: diastolic } = values;
  if (systolic !== null && diastolic === null) {
    errors.diastolic_pressure = "vitalSigns.validation.pressureIncomplete";
  } else if (diastolic !== null && systolic === null) {
    errors.systolic_pressure = "vitalSigns.validation.pressureIncomplete";
  } else if (systolic !== null && diastolic !== null && diastolic >= systolic) {
    errors.diastolic_pressure = "vitalSigns.validation.diastolicNotLower";
  }

  return errors;
}
