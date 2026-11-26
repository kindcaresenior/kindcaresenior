// Regra de domínio do CNPJ (alfanumérico, com dígitos verificadores).
// Não fica em `shared/`: é uma regra do módulo de instituições.

const FIRST_WEIGHTS = [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
const SECOND_WEIGHTS = [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];

export function normalizeCnpj(value: string | null | undefined): string {
  return (value ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "");
}

function checkDigit(value: string, weights: number[]): number {
  const sum = weights.reduce((total, weight, index) =>
    total + (value.charCodeAt(index) - 48) * weight, 0);
  const remainder = sum % 11;
  return remainder < 2 ? 0 : 11 - remainder;
}

export function isValidCnpj(value: string | null | undefined): boolean {
  // O campo é opcional somente quando o valor bruto, após trim, está vazio.
  if ((value ?? "").trim() === "") return true;

  const cnpj = normalizeCnpj(value);
  // Qualquer outro valor que normaliza vazio (ex.: "--") é inválido.
  if (!cnpj) return false;
  if (!/^[A-Z0-9]{12}\d{2}$/.test(cnpj) || /^(.)\1{13}$/.test(cnpj)) return false;

  const base = cnpj.slice(0, 12);
  const first = checkDigit(base, FIRST_WEIGHTS);
  return Number(cnpj[12]) === first
    && Number(cnpj[13]) === checkDigit(base + first, SECOND_WEIGHTS);
}

/**
 * Formata para exibição (12345678000195 → 12.345.678/0001-95). A coluna é
 * gravada sem pontuação desde a TASK-712; o que não tem 14 caracteres volta
 * normalizado para não exibir lixo.
 */
export function formatCnpj(value: string | null | undefined): string | null {
  const cnpj = normalizeCnpj(value);
  if (!cnpj) return null;
  return cnpj.replace(/^(\w{2})(\w{3})(\w{3})(\w{4})(\w{2})$/, "$1.$2.$3/$4-$5");
}
