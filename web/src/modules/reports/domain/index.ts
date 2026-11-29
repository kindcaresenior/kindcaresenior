/**
 * Regras de apresentação do módulo de Relatórios (TASK-312).
 *
 * Regra do AGENTS.md: `.ts` puro não tem `t()`, então estas funções devolvem
 * CHAVES de catálogo (o valor cru do enum, ver TASK-600) e quem tem componente
 * traduz na chamada. Valores vindos da API nunca são traduzidos — só os
 * rótulos.
 *
 * As chaves seguem o enum do backend: `reports.stockLevel.out`,
 * `reports.residentStatus.active`, etc.
 */

import type { NamedCount, StockLevel, StockMovementType } from "../api";

/** `StockMovementType` (enum PHP, TASK-733a): a chave é o valor da API. */
export function stockMovementTypeLabelKey(type: StockMovementType): string {
  return `reports.stockMovements.types.${type}`;
}

// ─── Chaves de rótulo (valor do enum → chave do catálogo) ────────────

const STOCK_LEVEL_KEY = "reports.stockLevel";
const RESIDENT_STATUS_KEY = "reports.residentStatus";
const CARE_STATUS_KEY = "reports.careStatus";
const AGE_RANGE_KEY = "reports.ageRange";
const MEAL_TYPE_KEY = "reports.mealType";
const DIET_TYPE_KEY = "reports.dietType";

/** `stock_level` é um campo derivado (`out`/`low`/`regular`), não um enum da API. */
export function stockLevelLabelKey(level: StockLevel | null | undefined): string {
  return level ? `${STOCK_LEVEL_KEY}.${level}` : "";
}

/** `ResidentStatus` (enum PHP): `active`, `discharged`, `hospitalized`... */
export function residentStatusLabelKey(
  status: string | null | undefined,
): string {
  return status ? `${RESIDENT_STATUS_KEY}.${status}` : "";
}

/** `ResidentCareStatus` (enum PHP): `stable`, `under_observation`... */
export function careStatusLabelKey(status: string | null | undefined): string {
  return status ? `${CARE_STATUS_KEY}.${status}` : "";
}

/** Faixas etárias: `0-59`, `60-69`, `70-79`, `80-89`, `90+`. */
export function ageRangeLabelKey(range: string): string {
  return `${AGE_RANGE_KEY}.${range.replace("+", "_plus")}`;
}

/** `MealType` (enum PHP): `breakfast`, `lunch`, `dinner`... */
export function mealTypeLabelKey(type: string | null | undefined): string {
  return type ? `${MEAL_TYPE_KEY}.${type}` : "";
}

/** `DietType` (enum PHP): `general`, `soft`, `pureed`, `liquid`, `enteral`. */
export function dietTypeLabelKey(type: string | null | undefined): string {
  return type ? `${DIET_TYPE_KEY}.${type}` : "";
}

// ─── Valores de enum (para `<option>` de filtros) ────────────────────

/**
 * Espelham os `values()` dos enums PHP correspondentes. Servem para montar as
 * opções dos filtros; o backend revalida e rejeita qualquer coisa fora daqui.
 */
export const RESIDENT_STATUSES = [
  "active",
  "leave",
  "hospitalized",
  "pre_admission",
  "discharged",
  "transferred",
  "deceased",
] as const;

export const MEDICATION_SCHEDULE_STATUSES = [
  "pending",
  "administered",
  "late",
  "cancelled",
] as const;

export const MEAL_TYPES = [
  "breakfast",
  "morning_snack",
  "lunch",
  "afternoon_snack",
  "dinner",
  "supper",
] as const;

export const DIET_TYPES = ["general", "soft", "pureed", "liquid", "enteral"] as const;

// ─── Regras de negócio de apresentação ──────────────────────────────

/** Faixas de adesão usadas para colorir a barra/percentual. */
export type AdherenceBand = "good" | "attention" | "critical";

/**
 * Bandas de adesão à medicação. A meta operacional é ≥ 95% (boa), ≥ 80%
 * (atenção), abaixo disso é crítico. `null` (sem doses no denominador) não
 * produz banda — quem formata decide o que mostrar.
 */
export function adherenceBand(rate: number | null | undefined): AdherenceBand | null {
  if (rate === null || rate === undefined) return null;
  if (rate >= 95) return "good";
  if (rate >= 80) return "attention";
  return "critical";
}

/** Classes Tailwind por banda de adesão (usado junto com o rótulo traduzido). */
export const ADHERENCE_BAND_CLASSES: Record<AdherenceBand, string> = {
  good: "bg-tertiary/10 text-tertiary",
  attention: "bg-secondary/10 text-secondary",
  critical: "bg-error/10 text-error",
};

/** `stock_level` por linha, para ordenar/acentuar sem repetir a regra. */
export const STOCK_LEVEL_ORDER: Record<StockLevel, number> = {
  out: 0,
  low: 1,
  regular: 2,
};

/** Linhas já vêm ordenadas do backend; aqui só acentua a severidade. */
export function stockLevelClasses(level: StockLevel): string {
  if (level === "out") return "bg-error/10 text-error";
  if (level === "low") return "bg-secondary/10 text-secondary";
  return "bg-tertiary/10 text-tertiary";
}

/** Percentuais de aceitação/hidratação abaixo disto são "atenção". */
export const LOW_ACCEPTANCE_THRESHOLD = 60;

/** Normaliza `NamedCount[]` vindo do backend para exibição em tabela/barras. */
export function countOf(rows: NamedCount[], key: string, value: string): number {
  return (
    rows.find((row) => (row as unknown as Record<string, unknown>)[key] === value)
      ?.count ?? 0
  );
}

/**
 * Altura de barra (0–100%) para uma contagem relativa ao maior valor do
 * conjunto. Sem biblioteca de gráficos: só CSS.
 */
export function barWidth(count: number, max: number): string {
  if (max <= 0 || count <= 0) return "0%";
  return `${Math.round((count / max) * 100)}%`;
}
