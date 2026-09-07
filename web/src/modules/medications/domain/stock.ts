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
 * Formata um horário em formato ISO para 'HH:mm' (pt-BR).
 */
export function timeLabel(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
}

export type Shift = "manha" | "tarde" | "noite";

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
 * Rótulo descritivo do pico do turno baseado no horário agendado.
 */
export function peakShiftLabel(iso: string): string {
  const d = new Date(iso);
  const h = d.getHours() + d.getMinutes() / 60;
  if (h >= 6 && h < 12) return "Pico do Turno Matutino";
  if (h >= 12 && h < 18) return "Pico do Turno Vespertino";
  return "Pico do Turno Noturno";
}

/**
 * Formata uma lista de nomes com pontuação adequada ("A, B & C" ou "A & B").
 */
export function formatNamesList(names: string[]): string {
  if (names.length === 0) return "";
  if (names.length === 1) return names[0];
  if (names.length === 2) return `${names[0]} & ${names[1]}`;
  return `${names.slice(0, -1).join(", ")} & ${names[names.length - 1]}`;
}
