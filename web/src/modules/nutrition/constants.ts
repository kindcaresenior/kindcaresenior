// Nomes de rota do módulo de Nutrição (SeniorNutri).
//
// `dashboard` existe desde a TASK-306; os demais são os destinos dos
// atalhos do dashboard e serão registrados pelas tasks seguintes
// (TASK-307 prescrição, TASK-308 mapa da cozinha, TASK-309 ingestão).
// Enquanto não existirem, `SeniorNutriDashboardView` exibe o atalho
// desabilitado ("Em breve") — ver `views/components/NutritionQuickActions.vue`.
export const NUTRITION_ROUTES = {
  dashboard: "nutrition-dashboard",
  prescriptionNew: "nutrition-prescription-new",
  kitchenMap: "nutrition-kitchen-map",
  intakeRegister: "nutrition-intake-register",
} as const;
