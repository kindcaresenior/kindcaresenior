// Localização de mensagens de erro da API.
//
// O backend é English-only por decisão (ver AGENTS.md): enums, mensagens de
// erro e validação vêm em inglês. O frontend é a camada que localiza, e a
// regra da TASK-600 é: **nada de inglês na tela**. Este módulo faz o
// casamento da mensagem que a API devolveu com uma chave do catálogo
// (`errors.api.*` / `errors.validation.*` + `common.fields.*`).
//
// Dois caminhos, porque a API fala de dois jeitos:
//
// 1. Texto fixo — mensagens dos FormRequests e dos controllers
//    ("The interval hours must be one of: ..."). Dicionário exato em
//    `API_MESSAGE_KEYS`.
// 2. Template do Laravel (422) — a mesma regra muda de texto conforme o
//    atributo e os parâmetros ("The cpf format is invalid." / "The birth date
//    field must not be greater than 255 characters."). Casa-se pela FORMA do
//    template (`VALIDATION_PATTERNS`) e os parâmetros (`max`, `min`, `date`...)
//    saem do que a API já interpolou — por isso as traduções também são
//    interpoladas.
//
// Tudo aqui é puro: o tradutor (`t`/`te`) é recebido por parâmetro, nunca
// importado do singleton. Isso mantém o módulo testável e, principalmente,
// evita o bug clássico de um store traduzir com a instância do app enquanto o
// componente está na instância do teste.

export interface Translator {
  t: (key: string, named?: Record<string, string | number>) => string;
  te: (key: string) => boolean;
}

// ---------------------------------------------------------------------------
// 1. Mensagens de texto fixo
// ---------------------------------------------------------------------------

const API_MESSAGE_KEYS: Record<string, string> = {
  "An employee with this email already exists.": "errors.api.employeeEmailExists",
  "The facility has active residents, employees or users and cannot be closed.": "errors.api.facilityInUse",
  "The facility is closed. Choose another one.": "errors.api.facilityClosed",
  "A closed prescription cannot be reopened. Register a new one.": "errors.api.prescriptionClosed",
  "The resident has left the facility. Prescriptions cannot be created or reactivated.": "errors.api.residentDischarged",
  "Choose the facility of the wing.": "errors.api.wingFacilityRequired",
  "You cannot link your own user. Ask another administrator.": "errors.api.linkOwnUser",
  "This email belongs to a deleted user.": "errors.api.linkDeletedUser",
  "This email belongs to a user from another facility.": "errors.api.linkOtherFacility",
  "This email is already linked to another employee.": "errors.api.linkAlreadyLinked",
  "The selected user does not match this email.": "errors.api.linkMismatch",
  "An inactive employee cannot be linked to an active user.": "errors.api.linkInactiveEmployee",
  "A user with this email already exists.": "errors.api.linkUserExists",
  "This dietary prescription is already closed.": "errors.api.nutritionalPrescriptionAlreadyClosed",
  "The valid from date cannot be in the future.": "errors.api.prescriptionStartInFuture",
  "The prescribed meal must belong to the same resident and facility.": "errors.api.prescribedMealUnavailable",
  "The dietary prescription was not valid at the time of the meal.": "errors.api.prescribedMealOutsideValidity",
  "The measurement has already been marked as entered in error.": "errors.api.measurementAlreadyInvalidated",
  "The measurement time cannot be more than five minutes in the future.": "errors.api.measurementTooFarInFuture",
  "This dose cannot be administered before its scheduled time.": "errors.api.doseTooEarly",
  "This status change is not allowed for the current schedule status.": "errors.api.scheduleTransition",
  "The notes field is required when status is cancelled.": "errors.api.cancellationNotes",
  "The stock unit cannot change while prescriptions or open doses of this medication have a dose quantity.": "errors.api.stockUnitLocked",
  "The dose quantity must be reviewed when the medication changes.": "errors.api.reviewDoseQuantity",
  "The medication must be active and belong to the same facility as the resident.": "errors.api.medicationNotEligible",
  "The stock unit changed. Reload the medication and review the quantity.": "errors.api.stockUnitChanged",
  "The medication data changed. Reload and try again.": "errors.api.medicationDataChanged",
  "The stock changed since it was loaded. Reload the medication and try again.": "errors.api.stockChanged",
  "Stock cannot be added to a discontinued medication.": "errors.api.stockDiscontinued",
  "A medication with initial stock cannot be created as discontinued.": "errors.api.initialStockDiscontinued",
  "The storage location must be active.": "errors.api.storageLocationInactive",
  "The target storage location must differ from the source.": "errors.api.storageTargetIsSource",
  "The target storage location must be active and belong to the same facility.": "errors.api.storageTargetUnavailable",
  "Each medication must be linked to the source storage location.": "errors.api.storageMedicationUnlinked",
  "The storage location must belong to the same facility as the user.": "errors.api.storageLocationOtherFacility",
  "The resulting stock exceeds the maximum quantity.": "errors.api.stockOverflow",
  "The expected stock quantity field is required.": "errors.api.expectedStockRequired",
  "The expected stock unit field is required when stock quantity is present.": "errors.api.expectedStockRequired",
  "A PRN dose for this prescription was already registered at this time.": "errors.api.duplicatePrn",
  // Relatórios (DateRangeRequest e TASK-733b)
  "The date range cannot exceed 366 days.": "errors.api.reportRangeTooLong",
  // Troca da própria senha (TASK-756)
  "The password must be at least 8 characters.": "common.passwordPolicy.tooShort",
  "The password must not exceed 64 characters.": "common.passwordPolicy.tooLong",
  "The password must not exceed 72 bytes.": "common.passwordPolicy.tooManyBytes",
  "The password must not contain null characters.": "common.passwordPolicy.nullCharacter",
  "This password is too common. Choose a memorable passphrase.": "common.passwordPolicy.common",
  "The new password must be different from the temporary password.": "errors.api.temporaryPasswordUnchanged",
  "The temporary password has expired. Ask an administrator for a new password.": "errors.api.temporaryPasswordExpired",
  "The password is incorrect.": "errors.api.currentPasswordIncorrect",
  "The provided credentials are incorrect.": "errors.api.invalidCredentials",
  "The login code is invalid or has expired.": "errors.api.loginCodeInvalid",
  "The login code could not be sent.": "errors.api.loginCodeNotSent",
  "The password field and current password must be different.": "errors.api.passwordUnchanged",
  "This password reset link is invalid or has expired.": "auth.recovery.invalid",
  // Convite por e-mail (TASK-781c)
  "Email invitations are not enabled.": "errors.api.invitationsDisabled",
  "Only an active user can be invited.": "errors.api.invitationInactiveUser",
  "This user has already set a password.": "errors.api.invitationPasswordSet",
  "The password is not accepted with an e-mail invitation.": "errors.api.invitationPasswordProhibited",
  "This invitation link is invalid or has expired.": "auth.invitation.invalid",
  "An invitation is only sent when a new access is created.": "errors.api.invitationOnlyNewAccess",
  "The password must not be a password hash.": "errors.api.passwordIsHash",
  // Exceções do framework / autenticação
  "Unauthenticated.": "errors.api.sessionExpired",
  "These credentials do not match our records.": "errors.api.invalidCredentials",
  "This action is unauthorized.": "errors.api.unauthorized",
  "This operation is not authorized.": "errors.api.unauthorized",
  // 403 padrão do Laravel (AuthorizationException)
  "You are not allowed to perform this action.": "errors.api.unauthorized",
  "Resource not found.": "errors.api.notFound",
  "Method not allowed.": "errors.api.notFound",
  "Route [.*] not found.": "errors.api.notFound",
  "Too Many Attempts.": "errors.api.rateLimited",
  "Server error.": "errors.api.serverError",
  // 422 sem `errors` (abort() manual / validate() do controller)
  "The given data was invalid.": "errors.api.invalidData",
  // Regras de negócio
  "Allergy already associated with this resident.":
    "errors.api.allergyAlreadyAssociated",
  "Association not found.": "errors.api.associationNotFound",
  "PRN administration is only allowed for active SOS prescriptions.":
    "errors.api.prnRequiresActiveSos",
  // Mensagens customizadas dos FormRequests de prescrição
  "The frequency type must be one of: fixed, sos.": "errors.api.frequencyTypeIn",
  "The interval hours must be one of: 4, 6, 8, 12, 24, 48.":
    "errors.api.intervalHoursIn",
  "The interval hours field is required when frequency type is fixed.":
    "errors.api.intervalHoursRequiredWhenFixed",
  "The interval hours field must be empty when frequency type is sos.":
    "errors.api.intervalHoursProhibitedWhenSos",
  "The first dose time field is required when frequency type is fixed.":
    "errors.api.firstDoseTimeRequiredWhenFixed",
  "The first dose time field must be empty when frequency type is sos.":
    "errors.api.firstDoseTimeProhibitedWhenSos",
  "The frequency times are calculated by the system and must not be sent.":
    "errors.api.frequencyTimesProhibited",
};

// ---------------------------------------------------------------------------
// 2. Templates de validação do Laravel (422)
// ---------------------------------------------------------------------------

interface ValidationPattern {
  key: string;
  pattern: RegExp;
  // Parâmetros interpolados pela API que a tradução precisa reusar.
  params?: (match: RegExpExecArray) => Record<string, string>;
}

// Ordem importa: as regras mais específicas (max com "characters",
// before_or_equal) vêm antes das genéricas.
const VALIDATION_PATTERNS: ValidationPattern[] = [
  {
    key: "errors.validation.maxChars",
    pattern: /^The (.+) field must not be greater than (\d+) characters\.$/,
    params: (m) => ({ max: m[2] }),
  },
  {
    key: "errors.validation.maxKilobytes",
    pattern: /^The (.+) field must not be greater than (\d+) kilobytes\.$/,
    params: (m) => ({ max: m[2] }),
  },
  {
    key: "errors.validation.maxNumber",
    pattern: /^The (.+) field must not be greater than ([\d.]+)\.$/,
    params: (m) => ({ max: m[2] }),
  },
  {
    key: "errors.validation.minChars",
    pattern: /^The (.+) field must be at least (\d+) characters\.$/,
    params: (m) => ({ min: m[2] }),
  },
  {
    key: "errors.validation.minNumber",
    pattern: /^The (.+) field must be at least ([\d.]+)\.$/,
    params: (m) => ({ min: m[2] }),
  },
  {
    key: "errors.validation.between",
    pattern: /^The (.+) field must be between ([\d.]+) and ([\d.]+)\.$/,
    params: (m) => ({ min: m[2], max: m[3] }),
  },
  {
    key: "errors.validation.lessThan",
    pattern: /^The (.+) field must be less than ([\d.]+)\.$/,
    params: (m) => ({ value: m[2] }),
  },
  {
    key: "errors.validation.decimalPlaces",
    pattern: /^The (.+) field must have ([\d-]+) decimal places\.$/,
    params: (m) => ({ decimals: m[2] }),
  },
  {
    key: "errors.validation.size",
    pattern: /^The (.+) field must be (\d+) characters\.$/,
    params: (m) => ({ size: m[2] }),
  },
  {
    key: "errors.validation.email",
    pattern: /^The (.+) field must be a valid email address\.$/,
  },
  {
    key: "errors.validation.unique",
    pattern: /^The (.+) has already been taken\.$/,
  },
  // `exists` e `in` têm o mesmo texto no Laravel.
  {
    key: "errors.validation.selected",
    pattern: /^The selected (.+) is invalid\.$/,
  },
  {
    key: "errors.validation.confirmed",
    pattern: /^The (.+) field confirmation does not match\.$/,
  },
  {
    key: "errors.validation.afterOrEqual",
    pattern: /^The (.+) field must be a date after or equal to (.+)\.$/,
    params: (m) => ({ date: m[2] }),
  },
  {
    key: "errors.validation.beforeOrEqual",
    pattern: /^The (.+) field must be a date before or equal to (.+)\.$/,
    params: (m) => ({ date: m[2] }),
  },
  {
    key: "errors.validation.after",
    pattern: /^The (.+) field must be a date after (.+)\.$/,
    params: (m) => ({ date: m[2] }),
  },
  {
    key: "errors.validation.before",
    pattern: /^The (.+) field must be a date before (.+)\.$/,
    params: (m) => ({ date: m[2] }),
  },
  {
    key: "errors.validation.dateFormat",
    pattern: /^The (.+) field must match the format (.+)\.$/,
    params: (m) => ({ format: m[2] }),
  },
  {
    key: "errors.validation.date",
    pattern: /^The (.+) is not a valid date\.$/,
  },
  {
    key: "errors.validation.mimes",
    pattern: /^The (.+) field must be a file of type: (.+)\.$/,
    params: (m) => ({ values: m[2] }),
  },
  {
    key: "errors.validation.image",
    pattern: /^The (.+) field must be an image\.$/,
  },
  {
    key: "errors.validation.boolean",
    pattern: /^The (.+) field must be true or false\.$/,
  },
  {
    key: "errors.validation.integer",
    pattern: /^The (.+) field must be an integer\.$/,
  },
  {
    key: "errors.validation.numeric",
    pattern: /^The (.+) field must be a number\.$/,
  },
  {
    key: "errors.validation.array",
    pattern: /^The (.+) field must be an array\.$/,
  },
  {
    key: "errors.validation.accepted",
    pattern: /^The (.+) must be accepted\.$/,
  },
  {
    key: "errors.validation.prohibitedIf",
    pattern: /^The (.+) field is prohibited when (.+) is (.+)\.$/,
  },
  {
    key: "errors.validation.prohibited",
    pattern: /^The (.+) field is prohibited\.$/,
  },
  {
    key: "errors.validation.requiredIf",
    pattern: /^The (.+) field is required when (.+) is (.+)\.$/,
  },
  {
    key: "errors.validation.requiredWithout",
    pattern: /^The (.+) field is required when (.+) is not present\.$/,
  },
  {
    key: "errors.validation.required",
    pattern: /^The (.+) field is required\.$/,
  },
  {
    key: "errors.validation.regex",
    pattern: /^The (.+) format is invalid\.$/,
  },
  {
    key: "errors.validation.validCnpj",
    pattern: /^The (.+) must be a valid CNPJ\.$/,
  },
  {
    key: "errors.validation.string",
    pattern: /^The (.+) must be a string\.$/,
  },
];

// ---------------------------------------------------------------------------
// Tradução
// ---------------------------------------------------------------------------

// Rótulo do campo: `common.fields.<campo_da_api>`. Se o campo não estiver no
// catálogo, cai no texto que o próprio Laravel interpolou ("birth date") em
// vez de mostrar a chave ou o snake_case cru.
function fieldLabel(
  translator: Translator,
  field: string,
  attributeFromMessage?: string,
): string {
  const key = `common.fields.${field}`;
  if (translator.te(key)) return translator.t(key);
  const leaf = field.split(".").at(-1);
  const leafKey = `common.fields.${leaf}`;
  if (leaf !== field && translator.te(leafKey)) return translator.t(leafKey);
  return attributeFromMessage ?? field;
}

function warnUntranslated(message: string, field?: string): void {
  if (import.meta.env.DEV) {
    //Único `console` do código de produção (regra `no-console` do ESLint):
    // é o aviso que mostra, em dev, qual mensagem nova precisa de tradução no
    // catálogo — sem ele, um 422 novo viraria "Verifique o campo X." para
    // sempre, sem ninguém perceber.
    // eslint-disable-next-line no-console
    console.warn(
      `[errors] mensagem sem tradução no catálogo: "${message}"${
        field ? ` (campo: ${field})` : ""
      }`,
    );
  }
}

/**
 * Traduz a `message` (422) de um campo. Sempre devolve texto localizado:
 * mensagem desconhecida vira `errors.validation.invalid` com o rótulo do
 * campo, nunca o inglês original.
 */
export function translateValidationMessage(
  translator: Translator,
  field: string,
  message?: string | null,
): string {
  const text = message?.trim() ?? "";
  if (!text) return translator.t("errors.validation.invalid", { field: fieldLabel(translator, field) });

  if (API_MESSAGE_KEYS[text]) return translator.t(API_MESSAGE_KEYS[text]);

  for (const { key, pattern, params } of VALIDATION_PATTERNS) {
    const match = pattern.exec(text);
    if (!match) continue;

    const values = params?.(match) ?? {};
    if (values.date) {
      const referencedField = values.date.toLowerCase().replace(/\s+/g, "_");
      values.date = fieldLabel(translator, referencedField, values.date);
    }
    return translator.t(key, {
      field: fieldLabel(translator, field, match[1]),
      ...values,
    });
  }

  warnUntranslated(text, field);
  return translator.t("errors.validation.invalid", {
    field: fieldLabel(translator, field),
  });
}

/**
 * Traduz a `message` de topo da resposta (401/403/404/409/422 sem `errors`).
 * Mensagem desconhecida vira `errors.api.unknown` (o original vai para o
 * console em dev) — a tela nunca mostra inglês.
 */
export function translateApiMessage(
  translator: Translator,
  message?: string | null,
): string {
  const text = message?.trim() ?? "";
  if (!text) return "";

  const key = API_MESSAGE_KEYS[text];
  if (key) return translator.t(key);

  warnUntranslated(text);
  return translator.t("errors.api.unknown");
}

export interface ApiErrorLike {
  response?: {
    status?: number;
    data?: {
      code?: string;
      message?: string;
      errors?: Record<string, unknown> | unknown[];
    };
  };
}

function collectValidationErrors(
  errors?: Record<string, unknown> | unknown[],
): Array<[string, string]> {
  if (!errors) return [];

  if (Array.isArray(errors)) {
    return errors.map((message): [string, string] => ["", String(message)]);
  }

  return Object.entries(errors).flatMap(([field, value]) => {
    const messages = Array.isArray(value) ? value : [value];
    return messages.map((message): [string, string] => [field, String(message)]);
  });
}

/**
 * Equivalente i18n-aware de `extractApiError`, para quem está num componente
 * e tem `useI18n()` à mão. Os erros de campo (422) saem traduzidos e
 * concatenados; sem `errors`, cai na `message` traduzida ou no `fallbackKey`.
 */
export function extractApiErrorLocalized(
  translator: Translator,
  err: unknown,
  fallbackKey: string,
): string {
  const data = (err as ApiErrorLike | undefined)?.response?.data;

  if (data) {
    const fieldErrors = collectValidationErrors(data.errors).map(
      ([field, message]) =>
        field
          ? translateValidationMessage(translator, field, message)
          : translateApiMessage(translator, message),
    );

    if (fieldErrors.length > 0) return fieldErrors.join(" ");
  }

  const apiMessage = translateApiMessage(translator, data?.message);
  return apiMessage || translator.t(fallbackKey);
}
