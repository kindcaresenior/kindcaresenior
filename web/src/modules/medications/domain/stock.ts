import type { Medication } from "../api";

export type StockLevel = "regular" | "low" | "out";

/**
 * Determina o nível de estoque de um medicamento.
 * - 'out': quantidade zerada ou negativa
 * - 'low': quantidade menor ou igual à cota mínima
 * - 'regular': estoque adequado acima da cota mínima
 */
export function stockLevelOf(
  m: Pick<Medication, "stock_quantity" | "minimum_stock_threshold">,
): StockLevel {
  if (m.stock_quantity <= 0) return "out";
  if (m.stock_quantity <= m.minimum_stock_threshold) return "low";
  return "regular";
}

export const CONTROLLED_PRESCRIPTION_TYPES = new Set<string>([
  "special_control",
  "psychotropic",
  "narcotic",
]);

/**
 * Verifica se o medicamento exige receita controlada (Portaria 344/98 / Anvisa).
 */
export function isControlled(
  m: Pick<Medication, "prescription_type">,
): boolean {
  return CONTROLLED_PRESCRIPTION_TYPES.has(m.prescription_type ?? "");
}

/**
 * Filtra medicamentos que não estão descontinuados.
 */
export function isActiveMedication(
  m: Pick<Medication, "status">,
): boolean {
  return m.status !== "discontinued";
}

/**
 * Só a lógica de regra de negócio mora aqui (TASK-604): nível de estoque, uso
 * controlado, atividade e faixa de turno. FORMATAÇÃO DE DATA/HORA E RÓTULO
 * traduzido não entram neste arquivo — o componente formata com `d()` do
 * `useLocale()` e traduz com `t()`, senão a troca de idioma não repinta nada.
 * Para o horário: `d(parseDate(iso), { hour: "2-digit", minute: "2-digit" })`.
 */

export type Shift = "manha" | "tarde" | "noite";

export const SHIFTS: Shift[] = ["manha", "tarde", "noite"];

/**
 * Identifica o turno clínico com base no horário do aprazamento.
 */
export function shiftOf(iso: string): Shift {
  const d = new Date(iso);
  const h = d.getHours() + d.getMinutes() / 60;
  if (h >= 6 && h < 12) return "manha";
  if (h >= 12 && h < 18) return "tarde";
  return "noite";
}

/**
 * O rótulo do pico do turno é `SHIFT_PEAK_LABEL_KEYS[shiftOf(iso)]` no
 * componente — a frase é traduzida, não devolvida daqui.
 */
