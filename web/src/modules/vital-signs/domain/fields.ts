// Fonte única dos sinais vitais estruturados: campos da API, itens de
// exibição, ordem e ícones. Rótulos e unidades vêm do catálogo
// (`vitalSigns.labels.<key>` / `vitalSigns.units.<key>`), nunca daqui.

export const VITAL_SIGN_FIELDS = [
  "systolic_pressure",
  "diastolic_pressure",
  "heart_rate",
  "temperature",
  "oxygen_saturation",
  "respiratory_rate",
  "blood_glucose",
] as const;

export type VitalSignField = (typeof VITAL_SIGN_FIELDS)[number];
export type VitalSignsValues = Record<VitalSignField, number | null>;
export type VitalSignsForm = Record<VitalSignField, string>;

// Itens de exibição: a pressão é um item só ("120/80 mmHg") a partir de dois campos.
export type VitalSignDisplayKey =
  | "blood_pressure"
  | "heart_rate"
  | "temperature"
  | "oxygen_saturation"
  | "respiratory_rate"
  | "blood_glucose";

export const VITAL_SIGN_DISPLAY_ORDER: VitalSignDisplayKey[] = [
  "blood_pressure",
  "heart_rate",
  "temperature",
  "oxygen_saturation",
  "respiratory_rate",
  "blood_glucose",
];

export const VITAL_SIGN_DISPLAY_ICONS: Record<VitalSignDisplayKey, string> = {
  blood_pressure: "ecg_heart",
  heart_rate: "vital_signs",
  temperature: "device_thermostat",
  oxygen_saturation: "air",
  respiratory_rate: "pulmonology",
  blood_glucose: "glucose",
};

/** Item de exibição a que cada campo da API pertence. */
export const VITAL_SIGN_FIELD_DISPLAY_KEY: Record<VitalSignField, VitalSignDisplayKey> = {
  systolic_pressure: "blood_pressure",
  diastolic_pressure: "blood_pressure",
  heart_rate: "heart_rate",
  temperature: "temperature",
  oxygen_saturation: "oxygen_saturation",
  respiratory_rate: "respiratory_rate",
  blood_glucose: "blood_glucose",
};

export function emptyVitalSignsValues(): VitalSignsValues {
  return {
    systolic_pressure: null,
    diastolic_pressure: null,
    heart_rate: null,
    temperature: null,
    oxygen_saturation: null,
    respiratory_rate: null,
    blood_glucose: null,
  };
}

export function emptyVitalSignsForm(): VitalSignsForm {
  return {
    systolic_pressure: "",
    diastolic_pressure: "",
    heart_rate: "",
    temperature: "",
    oxygen_saturation: "",
    respiratory_rate: "",
    blood_glucose: "",
  };
}
