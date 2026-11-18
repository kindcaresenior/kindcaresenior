// Tradução dos erros da API de contatos e plantões. Cada mensagem conhecida vira
// uma chave de catálogo; o restante cai no motor compartilhado, então a tela
// nunca mostra inglês. As funções são puras: o tradutor vem por parâmetro.
import {
  translateApiMessage,
  translateValidationMessage,
  type ApiErrorLike,
  type Translator,
} from "@/shared/errors";

const KNOWN_MESSAGES: Array<{ pattern: RegExp; key: string }> = [
  { pattern: /^The CRM must follow the format 142\.890\/SP\.$/, key: "emergency.errors.crmFormat" },
  {
    pattern: /^The phone number must have between 3 and 15 digits\.$/,
    key: "emergency.errors.phoneDigits",
  },
  {
    pattern: /^The WhatsApp number must have between 10 and 13 digits\.$/,
    key: "emergency.errors.whatsappDigits",
  },
  {
    pattern: /^The selected resident does not belong to your facility\.$/,
    key: "emergency.errors.residentFacility",
  },
  {
    pattern: /^Another contact already has this SOS priority\.$/,
    key: "emergency.errors.priorityTaken",
  },
  {
    pattern: /^A doctor with current or upcoming on-call shifts cannot change type\.$/,
    key: "emergency.errors.doctorTypeLocked",
  },
  {
    pattern: /^This contact has current or upcoming on-call shifts\.$/,
    key: "emergency.errors.contactScheduled",
  },
  {
    pattern: /^The selected doctor is not an on-call contact of your facility\.$/,
    key: "emergency.errors.doctorInvalid",
  },
  { pattern: /^The end must be after the start\.$/, key: "emergency.errors.endAfterStart" },
  {
    pattern: /^The .*ends?[ _]at field must be a date after .+\.$/,
    key: "emergency.errors.endAfterStart",
  },
  { pattern: /^An on-call period cannot exceed 7 days\.$/, key: "emergency.errors.tooLong" },
  { pattern: /^This period overlaps another on-call shift\.$/, key: "emergency.errors.overlap" },
];

export interface EmergencyApiErrors {
  general: string[];
  fields: Record<string, string>;
  /** Por posição no payload enviado: `shifts.<n>.<campo>`. */
  shifts: Record<number, Record<string, string>>;
}

function knownKey(message: string): string | null {
  return KNOWN_MESSAGES.find(({ pattern }) => pattern.test(message))?.key ?? null;
}

function translateFieldMessage(translator: Translator, field: string, message: string): string {
  const key = knownKey(message);
  if (key) return translator.t(key);
  return translateValidationMessage(translator, field.replace(/^shifts\.\d+\./, ""), message);
}

function translateTopMessage(
  translator: Translator,
  message: string | undefined,
  fallbackKey: string,
): string {
  const key = message ? knownKey(message) : null;
  if (key) return translator.t(key);
  return translateApiMessage(translator, message) || translator.t(fallbackKey);
}

export function parseEmergencyErrors(
  translator: Translator,
  error: unknown,
  fallbackKey: string,
): EmergencyApiErrors {
  const result: EmergencyApiErrors = { general: [], fields: {}, shifts: {} };
  const data = (error as ApiErrorLike | undefined)?.response?.data;
  const errors = data?.errors;

  if (errors && !Array.isArray(errors)) {
    for (const [field, value] of Object.entries(errors)) {
      const raw = Array.isArray(value) ? value[0] : value;
      const message = translateFieldMessage(translator, field, String(raw));
      const shift = /^shifts\.(\d+)\.(.+)$/.exec(field);

      if (shift) {
        const index = Number(shift[1]);
        result.shifts[index] = { ...result.shifts[index], [shift[2]]: message };
      } else if (field === "shifts") {
        result.general.push(message);
      } else {
        result.fields[field] = message;
      }
    }
  }

  const hasDetails =
    result.general.length > 0 ||
    Object.keys(result.fields).length > 0 ||
    Object.keys(result.shifts).length > 0;

  if (!hasDetails) result.general.push(translateTopMessage(translator, data?.message, fallbackKey));

  return result;
}

/** Texto único para toast ou banner, como o 409 ao excluir um contato. */
export function emergencyErrorMessage(
  translator: Translator,
  error: unknown,
  fallbackKey: string,
): string {
  const parsed = parseEmergencyErrors(translator, error, fallbackKey);
  return [
    ...parsed.general,
    ...Object.values(parsed.fields),
    ...Object.values(parsed.shifts).flatMap((fields) => Object.values(fields)),
  ].join(" ");
}
