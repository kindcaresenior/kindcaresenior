// Nomes de rota do módulo de Nutrição (SeniorNutri).
//
// `dashboard` existe desde a TASK-306; `prescriptionNew` foi registrado na
// TASK-307 (path `/nutrition/clinical` — a Visão Clínica é onde se cria a
// prescrição); `kitchenMap` foi registrado na TASK-308 (path
// `/nutrition/kitchen` — o KDS). `intakeRegister` é o destino restante, que
// será registrado pela TASK-309. Enquanto não existir, `SeniorNutriDashboardView`
// exibe o atalho desabilitado ("Em breve") — ver
// `views/components/NutritionQuickActions.vue`, que também checa o papel do
// usuário (`roles`) além da existência da rota.
export const NUTRITION_ROUTES = {
  dashboard: "nutrition-dashboard",
  prescriptionNew: "nutrition-prescription-new",
  kitchenMap: "nutrition-kitchen-map",
  intakeRegister: "nutrition-intake-register",
} as const;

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
