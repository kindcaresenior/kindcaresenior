// Localização de mensagens de erro da API.
//
// O backend é English-only por decisão (ver AGENTS.md): todos os enums,
// mensagens de erro e validação vêm em inglês. O frontend é a camada que
// localiza para PT-BR. Este módulo centraliza a tradução das mensagens
// conhecidas retornadas pela API e a extração normalizada de erro a partir
// de exceções do Axios.

const API_MESSAGE_TRANSLATIONS: Record<string, string> = {
  "Unauthenticated.": "Sessão expirada. Faça login novamente.",
  "This operation is not authorized.":
    "Você não tem permissão para realizar esta ação.",
  "This action is unauthorized.":
    "Você não tem permissão para realizar esta ação.",
  "Resource not found.": "Registro não encontrado.",
  "These credentials do not match our records.":
    "Credenciais inválidas. Verifique e-mail e senha.",
};

const VALIDATION_FALLBACK =
  "Verifique os campos informados e tente novamente.";

export function localizeApiMessage(message?: string | null): string {
  if (!message) return "";
  return API_MESSAGE_TRANSLATIONS[message] ?? message;
}

export interface ApiErrorLike {
  response?: {
    data?: {
      message?: string;
      errors?: Record<string, unknown> | unknown[];
    };
  };
}

function hasValidationErrors(
  errors?: Record<string, unknown> | unknown[],
): boolean {
  if (!errors) return false;
  if (Array.isArray(errors)) return errors.length > 0;
  return Object.keys(errors).length > 0;
}

// Extrai uma mensagem de erro localizada a partir de uma exceção de
// requisição. Prioriza erros de validação (422) com uma mensagem genérica
// PT-BR, depois a mensagem de erro da API (traduzida) e, por fim, o
// fallback informado pelo chamador.
export function extractApiError(err: unknown, fallback: string): string {
  const data = (err as ApiErrorLike | undefined)?.response?.data;

  if (data && hasValidationErrors(data.errors)) {
    return VALIDATION_FALLBACK;
  }

  return localizeApiMessage(data?.message) || fallback;
}
