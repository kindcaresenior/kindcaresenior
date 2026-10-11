// Nomes de rota do módulo de Nutrição (SeniorNutri).
//
// `dashboard` existe desde a TASK-306; `prescriptionNew` foi registrado na
// TASK-307 (path `/nutrition/clinical` — a Visão Clínica é onde se cria a
// prescrição). Os demais são os destinos dos atalhos do dashboard e serão
// registrados pelas tasks seguintes (TASK-308 mapa da cozinha, TASK-309
// ingestão). Enquanto não existirem, `SeniorNutriDashboardView` exibe o
// atalho desabilitado ("Em breve") — ver
// `views/components/NutritionQuickActions.vue`, que também checa o papel do
// usuário (`roles`) além da existência da rota.
export const NUTRITION_ROUTES = {
  dashboard: "nutrition-dashboard",
  prescriptionNew: "nutrition-prescription-new",
  kitchenMap: "nutrition-kitchen-map",
  intakeRegister: "nutrition-intake-register",
} as const;
