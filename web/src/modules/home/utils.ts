import { roleLabelKey } from "@/shared/composables/usePermission";
import type { DashboardActivity, HistoryFilters } from "./api";

export const MODEL_LABELS: Record<string, string> = {
  "App\\Models\\NursingNote": "Evolução",
  "App\\Models\\HealthRecord": "Histórico de saúde",
  "App\\Models\\Resident": "Residente",
  "App\\Models\\Allergy": "Alergia",
  "App\\Models\\MedicationSchedule": "Medicação",
  "App\\Models\\Medication": "Medicamento",
  "App\\Models\\Prescription": "Prescrição",
  "App\\Models\\Employee": "Funcionário",
  "App\\Models\\User": "Usuário",
  "App\\Models\\Facility": "Instituição",
};

export const ACTION_LABELS: Record<string, { label: string; preposition: string }> = {
  create: { label: "Registro", preposition: "de" },
  update: { label: "Atualização", preposition: "de" },
  delete: { label: "Remoção", preposition: "de" },
  view: { label: "Acesso", preposition: "a" },
};

/**
 * Chave de catálogo do role exibido na atividade. O rótulo vem de
 * `common.roles.*` (via `roleLabelKey`) — role desconhecido volta cru, e a view
 * decide com `te()` se traduz ou mostra o valor da API.
 */
export function userRoleLabelKey(role: string | null | undefined): string {
  if (!role) return "";
  return roleLabelKey(role);
}

export function formatActivityTitle(item: DashboardActivity): string {
  const model = MODEL_LABELS[item.model_type] ?? "Registro";
  const action = ACTION_LABELS[item.action];
  if (!action) return `${model} (${item.action})`;
  return `${action.label} ${action.preposition} ${model}`;
}

export function formatActivityTime(createdAt: string | null): string {
  if (!createdAt) return "";
  return new Intl.DateTimeFormat("pt-BR", {
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(createdAt));
}

const NURSING_NOTE_MODEL = "App\\Models\\NursingNote";
const HEALTH_RECORD_MODEL = "App\\Models\\HealthRecord";
const ALLERGY_MODEL = "App\\Models\\Allergy";
const MEDICATION_MODELS = [
  "App\\Models\\Medication",
  "App\\Models\\MedicationSchedule",
  "App\\Models\\Prescription",
];

export interface ActivityCategory {
  label: string;
  chipClass: string;
  dotClass: string;
}

const CLINICAL_CATEGORY: ActivityCategory = {
  label: "Evolução Clínica",
  chipClass: "bg-emerald-100 text-primary",
  dotClass: "bg-primary ring-2 ring-primary/20",
};

const MEDICATION_CATEGORY: ActivityCategory = {
  label: "Medicamentos",
  chipClass: "bg-amber-100 text-amber-700",
  dotClass: "bg-amber-500 ring-2 ring-amber-500/20",
};

const REGISTRY_CATEGORY: ActivityCategory = {
  label: "Cadastro / Dados",
  chipClass: "bg-blue-50 text-blue-700",
  dotClass: "bg-cyan-600 ring-2 ring-cyan-500/20",
};

export function formatActivityCategory(item: DashboardActivity): ActivityCategory {
  switch (item.model_type) {
    case NURSING_NOTE_MODEL:
    case HEALTH_RECORD_MODEL:
    case ALLERGY_MODEL:
      return CLINICAL_CATEGORY;
    case MEDICATION_MODELS[0]:
    case MEDICATION_MODELS[1]:
    case MEDICATION_MODELS[2]:
      return MEDICATION_CATEGORY;
    default:
      return REGISTRY_CATEGORY;
  }
}

export function formatAuthorIcon(role: string | null | undefined): string {
  return role === "admin" ? "admin_panel_settings" : "badge";
}

export interface HistoryFilterOption {
  key: string;
  label: string;
  action?: string;
  modelType?: string[];
}

export const HISTORY_FILTER_OPTIONS: HistoryFilterOption[] = [
  { key: "all", label: "Todos" },
  { key: "evolutions", label: "Evoluções", modelType: [NURSING_NOTE_MODEL] },
  { key: "updates", label: "Atualizações", action: "update" },
  { key: "medications", label: "Medicamentos", modelType: MEDICATION_MODELS },
];

export function historyFilterParams(key: string): HistoryFilters | undefined {
  const option = HISTORY_FILTER_OPTIONS.find((f) => f.key === key);
  if (!option || option.key === "all") return undefined;
  return { action: option.action, modelType: option.modelType };
}