import { createRouter, createWebHistory, type RouteLocationNormalized, type RouteLocationNormalizedLoaded } from "vue-router";
import HomeView from "@/modules/home/views/Home.vue";
import { useAuthStore } from "@/shared/stores/auth";
import { usePermission } from "@/shared/composables/usePermission";
import { metaAllowsUser } from "./access";
import { HISTORY_ROLES, REPORTS_HUB_ROLES } from "@/modules/reports/constants";
import { NUTRITION_DASHBOARD_ROLES, NUTRITION_ENTRY_PATH, NUTRITION_ENTRY_ROLES, NUTRITION_ROUTES } from "@/modules/nutrition/constants";
import LoginView from "@/modules/auth/views/LoginView.vue";
import LandingView from "@/modules/landing/views/LandingView.vue";

// Exported so tests can build a router with the real names and `meta.roles`.
export const routes = [
  {
    path: "/primeiro-acesso",
    name: "first-access",
    component: () => import("@/modules/auth/views/FirstAccessView.vue"),
    meta: { requiresAuth: true, hideShell: true },
  },
  // User guide (TASK-755): public page, open with or without a session.
  { path: "/documentacao", name: "documentation", component: () => import("@/modules/help/views/DocumentationView.vue"), meta: { requiresAuth: false, allowAuthenticated: true } },
  // Terms of Use (TASK-754a): public page, open with or without a session.
  { path: "/termos", name: "terms", component: () => import("@/modules/legal/views/TermsView.vue"), meta: { requiresAuth: false, allowAuthenticated: true } },
  // Privacy Policy (TASK-754b): public page, open with or without a session.
  { path: "/privacidade", name: "privacy", component: () => import("@/modules/legal/views/PrivacyView.vue"), meta: { requiresAuth: false, allowAuthenticated: true } },
  // The same guide inside the app. Any signed-in user reaches it from the topbar.
  { path: "/ajuda", name: "help", component: () => import("@/modules/help/views/HelpView.vue"), meta: { requiresAuth: true } },
  // Settings: every signed-in user sets the language there; the global
  // parameters inside the page stay admin-only (view and API).
  { path: "/configuracoes", name: "settings", component: () => import("@/modules/settings/SettingsView.vue"), meta: { requiresAuth: true } },
  {
    path: "/",
    name: "landing",
    component: LandingView,
    meta: { requiresAuth: false },
  },
  {
    path: "/dashboard",
    name: "dashboard",
    component: HomeView,
    meta: { requiresAuth: true },
  },
  {
    path: "/dashboard/history",
    name: "dashboard-history",
    component: () => import("@/modules/home/views/HistoryView.vue"),
    // Same roles as the AuditLogPolicy behind its data (TASK-763).
    meta: { requiresAuth: true, roles: HISTORY_ROLES },
  },
  {
    path: "/esqueci-senha",
    name: "forgot-password",
    component: () => import("@/modules/auth/views/PasswordRecoveryView.vue"),
    meta: { requiresAuth: false },
  },
  {
    path: "/redefinir-senha",
    name: "reset-password",
    component: () => import("@/modules/auth/views/PasswordRecoveryView.vue"),
    meta: { requiresAuth: false, allowAuthenticated: true },
  },
  // E-mail invitation (TASK-781c): public, also with a session open, so the
  // token after `#` is not lost to a redirect.
  {
    path: "/criar-senha",
    name: "accept-invitation",
    component: () => import("@/modules/auth/views/AcceptInvitationView.vue"),
    meta: { requiresAuth: false, allowAuthenticated: true },
  },
  {
    path: "/login",
    name: "login",
    component: LoginView,
    meta: { requiresAuth: false },
  },
  // Instituições (TASK-714): rotas de admin, como exigido no AGENTS.md —
  // os papéis espelham a `FacilityPolicy` do backend.
  {
    path: "/instituicoes",
    name: "facilities",
    component: () => import("@/modules/facilities/views/FacilityListView.vue"),
    meta: { requiresAuth: true, roles: ["admin"] },
  },
  {
    path: "/instituicoes/nova",
    name: "facilities-new",
    component: () => import("@/modules/facilities/views/FacilityFormView.vue"),
    meta: { requiresAuth: true, roles: ["admin"] },
  },
  {
    path: "/instituicoes/:id/editar",
    name: "facilities-edit",
    component: () => import("@/modules/facilities/views/FacilityFormView.vue"),
    meta: { requiresAuth: true, roles: ["admin"] },
  },
  {
    path: "/usuarios",
    name: "users",
    component: () => import("@/modules/users/views/UserListView.vue"),
    // Same role as `UserPolicy::viewAny`.
    meta: { requiresAuth: true, roles: ["admin"] },
  },
  {
    path: "/usuarios/novo",
    name: "user-new",
    component: () => import("@/modules/users/views/UserFormView.vue"),
    meta: { requiresAuth: true, roles: ["admin"] },
  },
  {
    path: "/usuarios/:id/editar",
    name: "user-edit",
    component: () => import("@/modules/users/views/UserFormView.vue"),
    meta: { requiresAuth: true, roles: ["admin"] },
  },
  {
    path: "/residentes",
    name: "resident-list",
    component: () => import("@/modules/residentes/views/ResidentListView.vue"),
    // `topbarSearch`: the view teleports its search box into the topbar, so
    // the topbar shows the mobile search button only on this route.
    meta: { requiresAuth: true, roles: ["admin", "nurse", "caregiver"], topbarSearch: true },
  },
  {
    path: "/residentes/novo",
    name: "resident-new",
    component: () => import("@/modules/residentes/views/ResidentFormView.vue"),
    meta: { requiresAuth: true, roles: ["admin", "nurse"] },
  },
  {
    path: "/residentes/:id/editar",
    name: "resident-edit",
    component: () => import("@/modules/residentes/views/ResidentFormView.vue"),
    meta: { requiresAuth: true, roles: ["admin", "nurse"] },
  },
  {
    path: "/residentes/:id",
    name: "resident-detail",
    component: () => import("@/modules/residentes/views/ResidentDetailView.vue"),
    meta: { requiresAuth: true, roles: ["admin", "nurse", "caregiver"] },
  },
  {
    path: "/evolucoes",
    name: "daily-evolution",
    component: () => import("@/modules/nursing-notes/views/DailyEvolutionView.vue"),
    meta: { requiresAuth: true, roles: ["admin", "nurse", "caregiver"] },
  },
  {
    path: "/medicamentos",
    name: "medications-hub",
    component: () => import("@/modules/medications/views/MedicationsHubView.vue"),
    meta: { requiresAuth: true, roles: ["admin", "nurse", "caregiver"] },
  },
  {
    path: "/medicamentos/agenda",
    name: "medications-schedule",
    component: () => import("@/modules/medications/views/MedicationsView.vue"),
    meta: { requiresAuth: true, roles: ["admin", "nurse", "caregiver"] },
  },
  {
    path: "/medicamentos/farmacia",
    name: "medications-pharmacy",
    component: () => import("@/modules/medications/views/MedicationPharmacyView.vue"),
    meta: { requiresAuth: true, roles: ["admin", "nurse", "caregiver"] },
  },
  {
    path: "/medicamentos/entrada-estoque",
    name: "medications-stock-entry",
    component: () => import("@/modules/medications/views/StockEntryView.vue"),
    meta: { requiresAuth: true, roles: ["admin", "nurse"] },
  },
  {
    path: "/medicamentos/locais-armazenamento",
    name: "storage-locations",
    component: () => import("@/modules/medications/views/StorageLocationListView.vue"),
    meta: { requiresAuth: true, roles: ["admin", "nurse"] },
  },
  {
    path: "/medicamentos/novo",
    name: "medication-new",
    component: () => import("@/modules/medications/views/MedicationCreateView.vue"),
    meta: { requiresAuth: true, roles: ["admin", "nurse"] },
  },
  {
    path: "/medicamentos/:id/editar",
    name: "medication-edit",
    component: () => import("@/modules/medications/views/MedicationEditView.vue"),
    meta: { requiresAuth: true, roles: ["admin", "nurse"] },
  },
  {
    path: "/medicamentos/agendamento/novo",
    name: "medication-schedule-new",
    component: () => import("@/modules/medications/views/ScheduleCreateView.vue"),
    meta: { requiresAuth: true, roles: ["admin", "nurse"] },
  },
  {
    path: "/medicamentos/agendamento/:residentId/:id/editar",
    name: "medication-schedule-edit",
    component: () => import("@/modules/medications/views/ScheduleEditView.vue"),
    meta: { requiresAuth: true, roles: ["admin", "nurse"] },
  },
  // Relatórios (TASK-312). Somente leitura; os `roles` espelham a
  // `ReportPolicy` do backend. O hub exige viewAny;
  // cada relatório tem a sua própria capacidade.
  {
    path: "/reports",
    name: "reports",
    component: () => import("@/modules/reports/views/ReportsHubView.vue"),
    meta: { requiresAuth: true, roles: REPORTS_HUB_ROLES },
  },
  {
    path: "/reports/resident-evolution",
    name: "resident-evolution-report",
    component: () => import("@/modules/reports/views/ResidentEvolutionReportView.vue"),
    meta: { requiresAuth: true, roles: ["admin", "head_nurse", "nurse", "caregiver"] },
  },
  {
    path: "/reports/nursing-evolutions",
    name: "reports-nursing-evolutions",
    component: () => import("@/modules/reports/views/NursingEvolutionReportView.vue"),
    meta: { requiresAuth: true, roles: ["admin", "nurse", "caregiver"] },
  },
  {
    path: "/reports/occupancy",
    name: "reports-occupancy",
    component: () => import("@/modules/reports/views/OccupancyReportView.vue"),
    meta: { requiresAuth: true, roles: ["admin", "nurse"] },
  },
  {
    path: "/reports/medication-adherence",
    name: "reports-medication-adherence",
    component: () =>
      import("@/modules/reports/views/MedicationAdherenceReportView.vue"),
    meta: { requiresAuth: true, roles: ["admin", "nurse"] },
  },
  {
    path: "/reports/stock",
    name: "reports-stock",
    component: () => import("@/modules/reports/views/StockReportView.vue"),
    meta: { requiresAuth: true, roles: ["admin", "nurse"] },
  },
  // Histórico de movimentações (TASK-733c): `viewStock` da ReportPolicy.
  {
    path: "/reports/stock-movements",
    name: "reports-stock-movements",
    component: () => import("@/modules/reports/views/StockMovementReportView.vue"),
    meta: { requiresAuth: true, roles: ["admin", "nurse"] },
  },
  {
    path: "/reports/nutrition",
    name: "reports-nutrition",
    component: () => import("@/modules/reports/views/NutritionReportView.vue"),
    meta: { requiresAuth: true, roles: ["admin", "nutritionist", "nurse"] },
  },
  {
    path: NUTRITION_ENTRY_PATH,
    name: NUTRITION_ROUTES.entry,
    // The guard chooses a destination after the user's roles have loaded.
    component: { render: () => null },
    meta: { requiresAuth: true, roles: NUTRITION_ENTRY_ROLES },
  },
  {
    path: "/nutrition/dashboard",
    name: "nutrition-dashboard",
    component: () => import("@/modules/nutrition/views/SeniorNutriDashboardView.vue"),
    meta: { requiresAuth: true, roles: NUTRITION_DASHBOARD_ROLES },
  },
  // Visão Clínica (TASK-307). O NOME é `nutrition-prescription-new` de
  // propósito: é o destino do atalho "Nova Prescrição" do dashboard
  // (NUTRITION_ROUTES.prescriptionNew) — `router.hasRoute()` nele habilita
  // o atalho. Escrita na API só para admin/nutritionist (NutritionalPrescriptionPolicy).
  {
    path: "/nutrition/clinical",
    name: "nutrition-prescription-new",
    component: () => import("@/modules/nutrition/views/ClinicalNutritionView.vue"),
    meta: { requiresAuth: true, roles: ["admin", "nutritionist"] },
  },
  // Nova Prescrição Dietética (TASK-725c): página do wizard. Papéis de escrita
  // da `NutritionalPrescriptionPolicy` (create: admin e nutritionist).
  {
    path: "/nutrition/clinical/residents/:residentId/prescriptions/new",
    name: "nutrition-prescription-create",
    component: () => import("@/modules/nutrition/views/PrescriptionCreateView.vue"),
    meta: { requiresAuth: true, roles: ["admin", "nutritionist"] },
  },
  {
    path: "/nutrition/clinical/residents/:residentId/prescriptions/:prescriptionId(\\d+)?",
    name: "nutrition-prescription-view",
    component: () => import("@/modules/nutrition/views/PrescriptionView.vue"),
    meta: { requiresAuth: true, roles: ["admin", "nutritionist"] },
  },
  // Cozinha & Produção / KDS (TASK-308). NOME `nutrition-kitchen-map` de
  // propósito: é o destino do atalho "Mapa de Substituições" do dashboard
  // (NUTRITION_ROUTES.kitchenMap) — `router.hasRoute()` nele habilita o atalho.
  // Papéis iguais à KitchenProductionPolicy do backend (admin/nutritionist/
  // kitchen/nurse). O papel `kitchen` NÃO acessa `/nutrition/dashboard`.
  {
    path: "/nutrition/kitchen",
    name: "nutrition-kitchen-map",
    component: () => import("@/modules/nutrition/views/KitchenProductionView.vue"),
    meta: { requiresAuth: true, roles: ["admin", "nutritionist", "kitchen", "nurse"] },
  },
  // Registro do Cuidador mobile (TASK-309). O NOME `nutrition-intake-register`
  // é de propósito: é o destino do atalho "Registrar Ingestão" do dashboard
  // (NUTRITION_ROUTES.intakeRegister). Papéis iguais às polícias de escrita
  // do backend (MealIngestionLogPolicy/HydrationLogPolicy): admin/nurse/
  // caregiver/nutritionist — o papel `kitchen` fica de fora.
  {
    path: "/nutrition/caregiver",
    name: "nutrition-intake-register",
    component: () => import("@/modules/nutrition/views/CaregiverMobileView.vue"),
    meta: { requiresAuth: true, roles: ["admin", "nutritionist", "nurse", "caregiver"] },
  },
  {
    path: "/funcionarios",
    name: "funcionarios-list",
    component: () => import("@/modules/funcionarios/views/EmployeeListView.vue"),
    meta: { requiresAuth: true, roles: ["admin"] },
  },
  {
    path: "/funcionarios/novo",
    name: "funcionarios-new",
    component: () => import("@/modules/funcionarios/views/EmployeeFormView.vue"),
    meta: { requiresAuth: true, roles: ["admin"] },
  },
  {
    path: "/funcionarios/:id",
    name: "funcionarios-detail",
    component: () => import("@/modules/funcionarios/views/EmployeeDetailView.vue"),
    meta: { requiresAuth: true, roles: ["admin", "nurse"] },
  },
  {
    path: "/funcionarios/:id/editar",
    name: "funcionarios-edit",
    component: () => import("@/modules/funcionarios/views/EmployeeFormView.vue"),
    meta: { requiresAuth: true, roles: ["admin"] },
  },
  // Alas da unidade (TASK-711): mesmos papéis de `WingPolicy` (admin e nurse).
  {
    path: "/alas",
    name: "wings",
    component: () => import("@/modules/wings/views/WingListView.vue"),
    meta: { requiresAuth: true, roles: ["admin", "nurse"] },
  },
  {
    path: "/alas/nova",
    name: "wings-new",
    component: () => import("@/modules/wings/views/WingFormView.vue"),
    meta: { requiresAuth: true, roles: ["admin", "nurse"] },
  },
  {
    path: "/alas/:id/editar",
    name: "wings-edit",
    component: () => import("@/modules/wings/views/WingFormView.vue"),
    meta: { requiresAuth: true, roles: ["admin", "nurse"] },
  },
  // Lista de profissionais para abrir a escala (item "Escalas" do menu).
  {
    path: "/escalas",
    name: "staff-schedule-list",
    component: () => import("@/modules/staff-schedule/views/StaffScheduleListView.vue"),
    meta: { requiresAuth: true, roles: ["admin", "nurse"] },
  },
  // Escala semanal de um profissional (TASK-703). `:userId` é o id do USUÁRIO
  // (a API de escala é por usuário); quem não tem cadastro de funcionário
  // também pode ter escala.
  {
    path: "/escalas/:userId",
    name: "staff-schedule",
    component: () => import("@/modules/staff-schedule/views/StaffWeeklyScheduleView.vue"),
    meta: { requiresAuth: true, roles: ["admin", "nurse"] },
  },
  // Contatos de emergência e lista de plantão (TASK-706). Os papéis espelham a
  // `EmergencyAccessPolicy`.
  {
    path: "/sos",
    name: "emergency-sos",
    component: () => import("@/modules/emergency/views/EmergencySosView.vue"),
    meta: { requiresAuth: true, roles: ["admin", "head_nurse", "nurse", "caregiver", "doctor"] },
  },
  {
    path: "/sos/contatos",
    name: "emergency-contacts",
    component: () => import("@/modules/emergency/views/EmergencyContactsView.vue"),
    meta: { requiresAuth: true, roles: ["admin", "head_nurse", "nurse", "caregiver", "doctor"] },
  },
  {
    path: "/sos/contatos/novo",
    name: "emergency-contact-new",
    component: () => import("@/modules/emergency/views/EmergencyContactFormView.vue"),
    meta: { requiresAuth: true, roles: ["admin", "head_nurse"] },
  },
  {
    path: "/sos/contatos/:id/editar",
    name: "emergency-contact-edit",
    component: () => import("@/modules/emergency/views/EmergencyContactFormView.vue"),
    meta: { requiresAuth: true, roles: ["admin", "head_nurse"] },
  },
  {
    path: "/sos/plantoes",
    name: "on-call-list",
    component: () => import("@/modules/emergency/views/OnCallListView.vue"),
    meta: { requiresAuth: true, roles: ["admin", "head_nurse", "nurse", "caregiver", "doctor"] },
  },
  {
    path: "/:pathMatch(.*)*",
    name: "not-found",
    component: () => import("@/modules/not-found/views/NotFoundView.vue"),
    meta: { requiresAuth: false, allowAuthenticated: true },
  },
];

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes,
});

router.beforeEach(
  async (
    to: RouteLocationNormalized,
    _from: RouteLocationNormalizedLoaded,
  ) => {
    const authStore = useAuthStore();
    const { hasRole } = usePermission();

    // Aguarda hidratação antes de qualquer decisão de navegação.
    // Se o token existir, valida via /me; caso contrário resolve
    // imediatamente. Idempotente — não duplica chamadas.
    await authStore.hydrate();

    // Se já estiver autenticado e tentar acessar login,
    // redireciona para o dashboard
    if (authStore.isAuthenticated && to.name === "login") {
      return "/dashboard";
    }

    // Se a rota requer autenticação
    if (to.meta.requiresAuth) {
      if (!authStore.isAuthenticated) {
        return {
          name: "login",
          query: {
            redirect: to.name === "first-access" ? to.query.redirect : to.fullPath,
          },
        };
      }

      if (to.name === "first-access") {
        return authStore.pendingAccountActions || { name: "dashboard" };
      }

      // Primeiro acesso: senha própria (781a) e aceite dos Termos (781b)
      // vêm antes de qualquer rota do app.
      if (authStore.pendingAccountActions) {
        return { name: "first-access", query: { redirect: to.fullPath } };
      }

      if (!metaAllowsUser(to.meta, hasRole)) {
        return "/dashboard";
      }

      if (to.name === NUTRITION_ROUTES.entry) {
        return {
          name: hasRole(NUTRITION_DASHBOARD_ROLES)
            ? NUTRITION_ROUTES.dashboard
            : NUTRITION_ROUTES.kitchenMap,
        };
      }
    }

    // Se a rota não requer autenticação
    if (!to.meta.requiresAuth && !to.meta.allowAuthenticated && authStore.isAuthenticated) {
      return "/dashboard";
    }

    // Permite a navegação
    return true;
  },
);

export const useRouter = router;

export default router;
