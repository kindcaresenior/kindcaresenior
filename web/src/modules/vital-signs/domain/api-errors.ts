import { translateValidationMessage, type ApiErrorLike, type Translator } from "@/shared/errors";
import { VITAL_SIGN_FIELDS, type VitalSignField } from "./fields";

const PREFIX = "vital_signs.";

export interface VitalSignsApiErrors {
  /** Mensagem já traduzida de cada campo `vital_signs.<campo>` apontado pela API. */
  fields: Partial<Record<VitalSignField, string>>;
  /** `true` quando a resposta traz também erros fora de `vital_signs.*`. */
  hasOther: boolean;
}

/** Separa os 422 de `vital_signs.<campo>` dos demais, para exibir sob cada input. */
export function vitalSignsFieldErrorsFromApi(
  translator: Translator,
  error: unknown,
): VitalSignsApiErrors {
  const errors = (error as ApiErrorLike | undefined)?.response?.data?.errors;
  const result: VitalSignsApiErrors = { fields: {}, hasOther: false };
  if (!errors || Array.isArray(errors)) return result;

  for (const [key, value] of Object.entries(errors)) {
    const field = key.startsWith(PREFIX) ? key.slice(PREFIX.length) : null;
    if (!field || !(VITAL_SIGN_FIELDS as readonly string[]).includes(field)) {
      result.hasOther = true;
      continue;
    }
    const first = Array.isArray(value) ? value[0] : value;
    result.fields[field as VitalSignField] = translateValidationMessage(
      translator,
      key,
      first == null ? null : String(first),
    );
  }
  return result;
}
