import {
  VITAL_SIGN_FIELDS,
  emptyVitalSignsForm,
  emptyVitalSignsValues,
  type VitalSignsForm,
  type VitalSignsValues,
} from "./fields";
import { validateVitalSigns, type VitalSignsErrors } from "./ranges";

const NUMBER_PATTERN = /^\d+(\.\d+)?$/;

/**
 * Converte o texto de um input em número. Aceita vírgula decimal ("36,5").
 * `null` = vazio; `NaN` = preenchido mas não numérico.
 */
export function parseVitalNumber(text: string): number | null {
  const normalized = text.trim().replace(",", ".");
  if (normalized === "") return null;
  return NUMBER_PATTERN.test(normalized) ? Number(normalized) : Number.NaN;
}

export function hasAnyVitalSigns(form: VitalSignsForm): boolean {
  return VITAL_SIGN_FIELDS.some((field) => form[field].trim() !== "");
}

/**
 * Valida o formulário (texto). Texto que não vira número é `notANumber`; o
 * resto segue as faixas de `validateVitalSigns`.
 */
export function validateVitalSignsForm(form: VitalSignsForm): VitalSignsErrors {
  const values = emptyVitalSignsValues();
  const errors: VitalSignsErrors = {};

  for (const field of VITAL_SIGN_FIELDS) {
    const parsed = parseVitalNumber(form[field]);
    if (parsed !== null && Number.isNaN(parsed)) {
      errors[field] = "vitalSigns.validation.notANumber";
    } else {
      values[field] = parsed;
    }
  }

  return { ...validateVitalSigns(values), ...errors };
}

/**
 * Formulário -> `vital_signs` da API. `null` quando tudo está vazio (o
 * chamador decide se omite a chave ou envia `null`). Valores inválidos viram
 * `null`: valide antes com `validateVitalSignsForm`.
 */
export function toVitalSignsPayload(form: VitalSignsForm): VitalSignsValues | null {
  const values = emptyVitalSignsValues();
  let any = false;
  for (const field of VITAL_SIGN_FIELDS) {
    const parsed = parseVitalNumber(form[field]);
    if (parsed !== null && !Number.isNaN(parsed)) {
      values[field] = parsed;
      any = true;
    }
  }
  return any ? values : null;
}

/** Caminho inverso: valores da API -> textos dos inputs. */
export function fromVitalSigns(values: Partial<VitalSignsValues> | null | undefined): VitalSignsForm {
  const form = emptyVitalSignsForm();
  if (!values) return form;
  for (const field of VITAL_SIGN_FIELDS) {
    const value = values[field];
    if (value !== null && value !== undefined) form[field] = String(value);
  }
  return form;
}
