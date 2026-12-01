// Testes do motor de tradução de erros. O `Translator` é um stub de propósito:
// `shared/errors.ts` é puro (nunca importa o singleton do vue-i18n), então dá
// para testar o casamento mensagem→chave sem montar componente.
import { describe, expect, it } from "vitest";
import { createI18nInstance } from "@/i18n";
import {
  extractApiErrorLocalized,
  translateApiMessage,
  translateValidationMessage,
  type Translator,
} from "@/shared/errors";

function makeTranslator(locale: "pt-BR" | "en"): Translator {
  const instance = createI18nInstance(locale);
  const { t, te } = instance.global;
  return { t, te };
}

const pt = makeTranslator("pt-BR");
const en = makeTranslator("en");

describe("TASK-716 API messages", () => {
  const cases = [
    ["status", "This status change is not allowed for the current schedule status.", "scheduleTransition"],
    ["notes", "The notes field is required when status is cancelled.", "cancellationNotes"],
    ["stock_unit", "The stock unit cannot change while prescriptions or open doses of this medication have a dose quantity.", "stockUnitLocked"],
    ["dose_quantity", "The dose quantity must be reviewed when the medication changes.", "reviewDoseQuantity"],
    ["medication_id", "The medication must be active and belong to the same facility as the resident.", "medicationNotEligible"],
    ["", "PRN administration is only allowed for active SOS prescriptions.", "prnRequiresActiveSos"],
    ["", "The stock unit changed. Reload the medication and review the quantity.", "stockUnitChanged"],
    ["", "The medication data changed. Reload and try again.", "medicationDataChanged"],
    ["", "A PRN dose for this prescription was already registered at this time.", "duplicatePrn"],
    // TASK-730: initial stock and storage location rules.
    ["status", "A medication with initial stock cannot be created as discontinued.", "initialStockDiscontinued"],
    ["storage_location_id", "The storage location must be active.", "storageLocationInactive"],
    ["storage_location_id", "The storage location must belong to the same facility as the user.", "storageLocationOtherFacility"],
  ];
  it.each(cases)("localizes %s: %s", (field, message, key) => {
    const error = field ? { response: { data: { errors: { [field]: [message] } } } } : { response: { data: { message } } };
    expect(extractApiErrorLocalized(pt, error, "errors.api.unknown")).toBe(pt.t(`errors.api.${key}`));
    expect(extractApiErrorLocalized(en, error, "errors.api.unknown")).toBe(en.t(`errors.api.${key}`));
    expect(extractApiErrorLocalized(pt, error, "errors.api.unknown")).not.toBe(message);
  });
});

describe("translateValidationMessage", () => {
  it.each([
    ["An employee with this email already exists.", "employeeEmailExists"],
    ["Choose the facility of the wing.", "wingFacilityRequired"],
    ["You cannot link your own user. Ask another administrator.", "linkOwnUser"],
    ["This email belongs to a deleted user.", "linkDeletedUser"],
    ["This email belongs to a user from another facility.", "linkOtherFacility"],
    ["This email is already linked to another employee.", "linkAlreadyLinked"],
    ["The selected user does not match this email.", "linkMismatch"],
    ["An inactive employee cannot be linked to an active user.", "linkInactiveEmployee"],
  ])("translates the link error %s", (message, key) => {
    expect(translateValidationMessage(pt, "email", message)).toBe(pt.t(`errors.api.${key}`));
    expect(translateValidationMessage(en, "email", message)).toBe(en.t(`errors.api.${key}`));
  });
  it.each(["after", "before", "after or equal to", "before or equal to"])(
    "localizes date references to known fields for %s",
    (relation) => {
      expect(translateValidationMessage(pt, "discharge_date", `The discharge date field must be a date ${relation} admission date.`))
        .toContain("Data de admissão");
      expect(translateValidationMessage(pt, "discharge_date", `The discharge date field must be a date ${relation} 2026-11-25.`))
        .toContain("2026-11-25");
    },
  );

  it("traduz o caso real do CPF (regex do Laravel)", () => {
    // Bug reportado: a tela mostrava "The cpf field format is invalid."
    expect(translateValidationMessage(pt, "cpf", "The cpf format is invalid.")).toBe(
      "O campo CPF tem formato inválido.",
    );
    expect(translateValidationMessage(en, "cpf", "The cpf format is invalid.")).toBe(
      "The CPF field format is invalid.",
    );
  });

  it("traduz required usando o rótulo do catálogo", () => {
    expect(translateValidationMessage(pt, "birth_date", "The birth date field is required.")).toBe(
      "O campo Data de nascimento é obrigatório.",
    );
    expect(translateValidationMessage(pt, "email", "The email field is required.")).toBe(
      "O campo E-mail é obrigatório.",
    );
  });

  it("reusa os parâmetros interpolados pela API (max, min, date, values)", () => {
    expect(translateValidationMessage(pt, "name", "The name field must not be greater than 255 characters.")).toBe(
      "O campo Nome deve ter no máximo 255 caracteres.",
    );
    expect(translateValidationMessage(pt, "password", "The password field must be at least 8 characters.")).toBe(
      "O campo Senha deve ter ao menos 8 caracteres.",
    );
    expect(translateValidationMessage(pt, "birth_date", "The birth date field must be a date before or equal to today.")).toBe(
      "O campo Data de nascimento deve conter uma data anterior ou igual a today.",
    );
    expect(translateValidationMessage(pt, "photo", "The photo field must be a file of type: jpeg,png,webp.")).toBe(
      "O campo Foto deve ser um arquivo do tipo: jpeg,png,webp.",
    );
  });

  it("cobre email, unique, in/exists, integer, boolean e prohibited", () => {
    expect(translateValidationMessage(pt, "email", "The email field must be a valid email address.")).toBe(
      "O campo E-mail deve conter um e-mail válido.",
    );
    expect(translateValidationMessage(pt, "email", "The email has already been taken.")).toBe(
      "Já existe outro cadastro com este E-mail.",
    );
    expect(translateValidationMessage(pt, "status", "The selected status is invalid.")).toBe(
      "O valor selecionado para Situação é inválido.",
    );
    expect(translateValidationMessage(pt, "interval_hours", "The interval hours field must be an integer.")).toBe(
      "O campo Intervalo em horas deve ser um número inteiro.",
    );
    expect(translateValidationMessage(pt, "access_enabled", "The access enabled field must be true or false.")).toBe(
      "O campo Acesso ao sistema deve ser verdadeiro ou falso.",
    );
    expect(translateValidationMessage(pt, "frequency_times", "The frequency times field is prohibited.")).toBe(
      "O campo Doses por dia não deve ser enviado.",
    );
  });

  it("traduz a mensagem da regra de CNPJ", () => {
    expect(translateValidationMessage(pt, "cnpj", "The cnpj must be a valid CNPJ.")).toBe(
      "O campo CNPJ deve conter um CNPJ válido.",
    );
    expect(translateValidationMessage(en, "cnpj", "The cnpj must be a valid CNPJ.")).toBe(
      "The CNPJ field must be a valid CNPJ.",
    );
  });

  it("cai no rótulo que o Laravel interpolou quando o campo não está no catálogo", () => {
    expect(translateValidationMessage(pt, "campo_inexistente", "The campo inexistente field is required.")).toBe(
      "O campo campo inexistente é obrigatório.",
    );
  });

  it("nunca devolve inglês para mensagem desconhecida", () => {
    const result = translateValidationMessage(pt, "cpf", "Something totally new.");

    expect(result).toBe("Verifique o campo CPF.");
    expect(result).not.toContain("Something totally new.");
  });

  it("trata mensagem vazia como campo inválido", () => {
    expect(translateValidationMessage(pt, "cpf", null)).toBe("Verifique o campo CPF.");
    expect(translateValidationMessage(pt, "cpf", "   ")).toBe("Verifique o campo CPF.");
  });
});

describe("translateApiMessage", () => {
  it("traduz as mensagens fixas conhecidas", () => {
    expect(translateApiMessage(pt, "Unauthenticated.")).toBe(
      "Sessão expirada. Faça login novamente.",
    );
    expect(translateApiMessage(pt, "The given data was invalid.")).toBe("Dados inválidos.");
    expect(translateApiMessage(en, "The given data was invalid.")).toBe("Invalid data.");
    expect(
      translateApiMessage(
        pt,
        "The interval hours must be one of: 4, 6, 8, 12, 24, 48.",
      ),
    ).toBe("O intervalo deve ser 4, 6, 8, 12, 24 ou 48 horas.");
  });

  it("usa o fallback genérico em vez de vazar a mensagem original", () => {
    expect(translateApiMessage(pt, "Brand new backend message.")).toBe(
      "Não foi possível concluir a operação.",
    );
  });

  it("devolve string vazia quando não há mensagem", () => {
    expect(translateApiMessage(pt, undefined)).toBe("");
  });
});

describe("extractApiErrorLocalized", () => {
  it("concatena os erros de campo já traduzidos", () => {
    const err = {
      response: {
        status: 422,
        data: {
          message: "The given data was invalid.",
          errors: {
            cpf: ["The cpf format is invalid."],
            email: ["The email has already been taken."],
          },
        },
      },
    };

    expect(extractApiErrorLocalized(pt, err, "errors.api.unknown")).toBe(
      "O campo CPF tem formato inválido. Já existe outro cadastro com este E-mail.",
    );
  });

  it("usa a mensagem de topo quando não há erros de campo", () => {
    const err = { response: { data: { message: "Unauthenticated." } } };

    expect(extractApiErrorLocalized(pt, err, "errors.api.unknown")).toBe(
      "Sessão expirada. Faça login novamente.",
    );
  });

  it("usa a chave de fallback informada quando a API não diz nada", () => {
    expect(extractApiErrorLocalized(pt, {}, "common.states.error")).toBe(
      "Ocorreu um erro inesperado.",
    );
    expect(extractApiErrorLocalized(pt, new Error("boom"), "common.states.error")).toBe(
      "Ocorreu um erro inesperado.",
    );
  });
});

describe("TASK-721 vital signs messages (real 422 text from TASK-720)", () => {
  const cases: [string, string, string, string][] = [
    [
      "vital_signs.systolic_pressure",
      "The vital signs.systolic pressure field must be between 40 and 300.",
      "O campo Pressão sistólica deve estar entre 40 e 300.",
      "The Systolic pressure field must be between 40 and 300.",
    ],
    [
      "vital_signs.heart_rate",
      "The vital signs.heart rate field must be between 20 and 250.",
      "O campo Frequência cardíaca deve estar entre 20 e 250.",
      "The Heart rate field must be between 20 and 250.",
    ],
    [
      "vital_signs.diastolic_pressure",
      "The vital signs.diastolic pressure field must be less than 120.",
      "O campo Pressão diastólica deve ser menor que 120.",
      "The Diastolic pressure field must be less than 120.",
    ],
    [
      "vital_signs.temperature",
      "The vital signs.temperature field must have 0-1 decimal places.",
      "O campo Temperatura deve ter 0-1 casas decimais.",
      "The Temperature field must have 0-1 decimal places.",
    ],
    [
      "vital_signs.heart_rate",
      "The vital signs.heart rate field must be an integer.",
      "O campo Frequência cardíaca deve ser um número inteiro.",
      "The Heart rate field must be an integer.",
    ],
    [
      "vital_signs.temperature",
      "The vital signs.temperature field must be a number.",
      "O campo Temperatura deve ser um número.",
      "The Temperature field must be a number.",
    ],
    [
      "vital_signs.diastolic_pressure",
      "The vital signs.diastolic pressure field is required when vital signs.systolic pressure is present.",
      "O campo Pressão diastólica é obrigatório nesta situação.",
      "The Diastolic pressure field is required in this case.",
    ],
  ];

  it.each(cases)("%s: %s", (field, message, ptText, enText) => {
    expect(translateValidationMessage(pt, field, message)).toBe(ptText);
    expect(translateValidationMessage(en, field, message)).toBe(enText);
    expect(translateValidationMessage(pt, field, message)).not.toContain("vital signs.");
  });

  it("covers the generic shapes with any field", () => {
    expect(translateValidationMessage(pt, "x", "The x field must be between 1 and 2.5.")).toContain("1 e 2.5");
    expect(translateValidationMessage(pt, "x", "The x field must be less than 7.")).toContain("menor que 7");
    expect(translateValidationMessage(pt, "x", "The x field must have 2 decimal places.")).toContain("2 casas");
  });

  it("extractApiErrorLocalized never lets the English text through", () => {
    const error = {
      response: {
        data: {
          errors: { "vital_signs.heart_rate": ["The vital signs.heart rate field must be between 20 and 250."] },
        },
      },
    };
    expect(extractApiErrorLocalized(pt, error, "errors.api.unknown")).toBe(
      "O campo Frequência cardíaca deve estar entre 20 e 250.",
    );
  });
});
