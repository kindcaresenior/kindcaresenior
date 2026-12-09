// Nomes de rota do módulo de Nutrição (SeniorNutri).
//
// `dashboard` existe desde a TASK-306; `prescriptionNew` foi registrado na
// TASK-307 (path `/nutrition/clinical` — a Visão Clínica é onde se cria a
// prescrição); `kitchenMap` foi registrado na TASK-308 (path
// `/nutrition/kitchen` — o KDS); `intakeRegister` foi registrado na TASK-309
// (path `/nutrition/caregiver` — visão mobile do cuidador). O nome do route
// `name` é o destino do atalho correspondente em
// `views/components/NutritionQuickActions.vue`, que checa a existência da rota
// (`router.hasRoute`) e o papel do usuário (`roles`).
export const NUTRITION_ROUTES = {
  entry: "nutrition",
  dashboard: "nutrition-dashboard",
  prescriptionNew: "nutrition-prescription-new",
  prescriptionCreate: "nutrition-prescription-create",
  prescriptionView: "nutrition-prescription-view",
  kitchenMap: "nutrition-kitchen-map",
  intakeRegister: "nutrition-intake-register",
} as const;

// Query of the intake screen that shows a single record (TASK-779): the dashboard
// quick access opens it with `?registro=meal` or `?registro=hydration`. Without
// it, or with another value, the screen shows both records.
export const INTAKE_KIND_QUERY = "registro";
export const INTAKE_KINDS = ["meal", "hydration"] as const;
export type IntakeKind = (typeof INTAKE_KINDS)[number];

export function intakeKindFrom(value: unknown): IntakeKind | null {
  return (INTAKE_KINDS as readonly unknown[]).includes(value) ? (value as IntakeKind) : null;
}

export const NUTRITION_DASHBOARD_ROLES = ["admin", "nutritionist", "nurse", "caregiver"];
export const NUTRITION_ENTRY_ROLES = [...NUTRITION_DASHBOARD_ROLES, "kitchen"];
export const NUTRITION_ENTRY_PATH = "/nutrition";

// Valores dos enums do backend (ver `api/app/Enums/{MealType,DietType,
// ThickeningLevel,AdministrationRoute}.php`) — fonte única no frontend.
// A CHAVE do rótulo é o valor (TASK-600), então um valor novo de enum exige
// um label correspondente em `messages.ts`; `__tests__/i18nKeys.test.ts`
// falha se algum valor ficar sem rótulo em pt-BR ou en.
export const MEAL_TYPES = [
  "breakfast",
  "morning_snack",
  "lunch",
  "afternoon_snack",
  "dinner",
  "supper",
] as const;

export const DIET_TYPES = [
  "general",
  "soft",
  "pureed",
  "liquid",
  "enteral",
] as const;

export const THICKENING_LEVELS = [
  "none",
  "level_1",
  "level_2",
  "level_3_honey",
  "level_4_pudding",
] as const;

export const ADMINISTRATION_ROUTES = [
  "oral",
  "enteral_tube",
  "nasogastric_tube",
] as const;

// `IngestionStatus` de `api/app/Enums/IngestionStatus.php` (TASK-309).
export const INGESTION_STATUSES = [
  "full_100",
  "partial_75",
  "half_50",
  "minimal_25",
  "refused",
] as const;

// `incident_type` é string livre (max 50) no backend — o frontend envia estes
// tokens estáveis para que o dashboard filtre intercorrências sem depender do
// idioma digitado pelo cuidador.
export const INCIDENT_TYPES = ["coughing", "choking", "drowsiness"] as const;
