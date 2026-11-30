import { roleLabelKey } from "@/shared/composables/usePermission";
import { parseDate } from "@/shared/utils";
import type { DashboardActivity, HistoryFilters } from "./api";
import type { Translator } from "@/shared/errors";

type DateFormatter = (date: Date | number | string, opts?: Record<string, unknown>) => string;

/**
 * Chave de catálogo do role exibido na atividade. O rótulo vem de
 * `common.roles.*` (via `roleLabelKey`) — role desconhecido volta cru, e a view
 * decide com `te()` se traduz ou mostra o valor da API.
 */
export function userRoleLabelKey(role: string | null | undefined): string {
  if (!role) return "";
  return roleLabelKey(role);
}

/**
 * Chave de categoria da atividade (para o catálogo).
 */
export function activityCategoryKey(item: DashboardActivity): "clinical" | "medication" | "registry" {
  const medication = [
    "App\\Models\\Medication",
    "App\\Models\\MedicationSchedule",
    "App\\Models\\MedicationStockAlert",
    "App\\Models\\Prescription",
  ];
  const clinical = [
    "App\\Models\\NursingNote",
    "App\\Models\\HealthRecord",
    "App\\Models\\Allergy",
    "App\\Models\\NutritionalPrescription",
    "App\\Models\\HydrationLog",
    "App\\Models\\MealIngestionLog",
  ];

  if (clinical.includes(item.model_type)) return "clinical";
  if (medication.includes(item.model_type)) return "medication";
  return "registry";
}

/**
 * Classes CSS do chip/dot por categoria.
 */
export function activityCategoryClasses(category: "clinical" | "medication" | "registry"): {
  chipClass: string;
  dotClass: string;
} {
  switch (category) {
    case "clinical":
      return {
        chipClass: "bg-emerald-100 text-primary",
        dotClass: "bg-primary ring-2 ring-primary/20",
      };
    case "medication":
      return {
        chipClass: "bg-amber-100 text-amber-700",
        dotClass: "bg-amber-500 ring-2 ring-amber-500/20",
      };
    default:
      return {
        chipClass: "bg-blue-50 text-blue-700",
        dotClass: "bg-cyan-600 ring-2 ring-cyan-500/20",
      };
  }
}

export function formatAuthorIcon(role: string | null | undefined): string {
  return role === "admin" ? "admin_panel_settings" : "badge";
}

export interface HistoryFilterOption {
  key: string;
  action?: string;
  modelType?: string[];
}

export const HISTORY_FILTER_OPTIONS: HistoryFilterOption[] = [
  { key: "all" },
  { key: "evolutions", modelType: ["App\\Models\\NursingNote"] },
  { key: "updates", action: "update" },
  { key: "access", action: "view" },
  { key: "medications", modelType: [
    "App\\Models\\Medication",
    "App\\Models\\MedicationSchedule",
    "App\\Models\\Prescription",
  ] },
];

export function historyFilterParams(key: string): HistoryFilters | undefined {
  const option = HISTORY_FILTER_OPTIONS.find((f) => f.key === key);
  if (!option || option.key === "all") return undefined;
  return { action: option.action, modelType: option.modelType };
}

/**
 * Formata a hora da atividade usando o locale ativo. Uso no Histórico, onde
 * os itens já são agrupados sob um cabeçalho de dia — a hora pura basta.
 * Extraído de utils para evitar duplicação entre Home.vue e HistoryView.vue.
 */
export function formatTime(d: DateFormatter, value: string | null | undefined): string {
  if (!value) return "—";
  const date = parseDate(value);
  if (!date) return "—";
  return d(date, { hour: "2-digit", minute: "2-digit" });
}

const MS_PER_DAY = 24 * 60 * 60 * 1000;

/**
 * Data/hora da atividade no feed do dashboard (lista plana, sem agrupar por
 * dia): até 24 h mostra só a hora; passou de 24 h mostra data + hora, para o
 * registro não parecer que é de hoje. Tudo via `d()` do locale ativo — a data
 * é formato, não texto de catálogo.
 */
export function formatFeedTime(d: DateFormatter, value: string | null | undefined): string {
  if (!value) return "—";
  const date = parseDate(value);
  if (!date) return "—";

  if (Date.now() - date.getTime() >= MS_PER_DAY) {
    return d(date, {
      day: "2-digit",
      month: "short",
      year: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    });
  }

  return d(date, { hour: "2-digit", minute: "2-digit" });
}

/**
 * Título da atividade: uma chave por ação com {model} interpolado.
 * O model_label vem de `home.activity.models.<model_type>` (enum da API).
 */
export function activityTitle(translator: Translator, item: DashboardActivity): string {
  const { t, te } = translator;
  const action = item.action;
  const modelType = item.model_type;
  const baseKey = `home.activity.${action}`;
  const modelLabel = te(`home.activity.models.${modelType}`)
    ? t(`home.activity.models.${modelType}`)
    : modelType;

  if (te(baseKey)) {
    return t(baseKey, { model: modelLabel });
  }
  return t("home.activity.unknown", { model: modelLabel, action });
}

/**
 * Categoria da atividade (label key + classes).
 * Extraído de utils para evitar duplicação entre Home.vue e HistoryView.vue.
 */
export function activityCategory(item: DashboardActivity): {
  labelKey: string;
  chipClass: string;
  dotClass: string;
} {
  const cat = activityCategoryKey(item);
  const classes = activityCategoryClasses(cat);
  return {
    labelKey: `home.activity.categories.${cat}`,
    ...classes,
  };
}

/**
 * Papéis que recebem os dados do dashboard: os mesmos da `DashboardPolicy::view`
 * (`api/app/Policies/DashboardPolicy.php`). `head_nurse` entra por ter `nurse`.
 * Os outros papéis veem o cartão da própria área em vez de cartões com 403.
 */
export const DASHBOARD_DATA_ROLES = ["admin", "nurse", "caregiver"];

export type HomeArea = "nutrition" | "kitchen" | "emergency" | "none";

export interface HomeAreaCard {
  area: HomeArea;
  /** Rota do atalho; a view só o mostra se a rota existir. */
  routeName: string;
  icon: string;
}

const HOME_AREAS: Array<HomeAreaCard & { roles: string[] }> = [
  { area: "nutrition", roles: ["nutritionist"], routeName: "nutrition-dashboard", icon: "restaurant_menu" },
  { area: "kitchen", roles: ["kitchen"], routeName: "nutrition-kitchen-map", icon: "soup_kitchen" },
  { area: "emergency", roles: ["doctor"], routeName: "emergency-contacts", icon: "contact_phone" },
];

const NO_AREA: HomeAreaCard = { area: "none", routeName: "settings", icon: "settings" };

/**
 * Cartão "Sua área" da tela inicial (TASK-736). `null` quando o usuário vê o
 * dashboard completo: com qualquer papel da `DashboardPolicy`, vale a regra mais
 * ampla. Fora disso, o primeiro papel da lista decide; sem área, aponta para
 * Configurações.
 */
export function homeAreaFor(hasRole: (roles: string[]) => boolean): HomeAreaCard | null {
  if (hasRole(DASHBOARD_DATA_ROLES)) return null;
  const match = HOME_AREAS.find((a) => hasRole(a.roles));
  if (!match) return NO_AREA;
  return { area: match.area, routeName: match.routeName, icon: match.icon };
}
