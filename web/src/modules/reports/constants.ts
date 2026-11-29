/**
 * Constantes do módulo de Relatórios (TASK-312).
 *
 * Os `roles` espelham a `ReportPolicy` do backend (viewOccupancy,
 * viewMedicationAdherence, viewStock, viewNutrition). A visibilidade no hub é
 * decidida por `usePermission().hasRole()` — a policy continua sendo a única
 * autoridade: esconder o card é conveniência de UI, não segurança.
 */
import type { ReportSlug } from "./api";

export interface ReportCard {
  slug: ReportSlug;
  routeName: string;
  icon: string;
  /** Papéis que podem abrir o relatório (mesmo conjunto da policy). */
  roles: string[];
}

/** Papéis que enxergam o hub (`ReportPolicy::viewAny`). */
export const REPORTS_HUB_ROLES = ["admin", "nurse", "nutritionist", "caregiver"];

/** Papéis aceitos pela `AuditLogPolicy` para o link de histórico do hub. */
export const HISTORY_ROLES = ["admin", "nurse", "caregiver"];

export const REPORT_CARDS: ReportCard[] = [
  { slug: "resident-evolution", routeName: "resident-evolution-report", icon: "monitor_heart", roles: ["admin", "head_nurse", "nurse", "caregiver"] },
  { slug: "nursing-evolutions", routeName: "reports-nursing-evolutions", icon: "clinical_notes", roles: ["admin", "nurse", "caregiver"] },
  {
    slug: "occupancy",
    routeName: "reports-occupancy",
    icon: "groups",
    roles: ["admin", "nurse"],
  },
  {
    slug: "medication-adherence",
    routeName: "reports-medication-adherence",
    icon: "medication",
    roles: ["admin", "nurse"],
  },
  {
    slug: "stock",
    routeName: "reports-stock",
    icon: "inventory_2",
    roles: ["admin", "nurse"],
  },
  {
    slug: "stock-movements",
    routeName: "reports-stock-movements",
    icon: "swap_vert",
    roles: ["admin", "nurse"],
  },
  {
    slug: "nutrition",
    routeName: "reports-nutrition",
    icon: "restaurant",
    roles: ["admin", "nutritionist", "nurse"],
  },
];

/** Atalhos de período (em dias) oferecidos no topo de cada relatório. */
export const QUICK_PERIOD_DAYS = [7, 30, 90] as const;

/** Período padrão, alinhado ao default do `DateRangeRequest`. */
export const DEFAULT_PERIOD_DAYS = 30;

/** Chave do rótulo de um atalho de período (plural usa `{count}`). */
export function quickPeriodLabelKey(days: number): string {
  if (days === 7) return "reports.period.quick7";
  if (days === 30) return "reports.period.quick30";
  if (days === 90) return "reports.period.quick90";
  return "reports.period.quick30";
}
