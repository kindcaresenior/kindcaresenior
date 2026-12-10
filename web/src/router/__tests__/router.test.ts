import { describe, expect, it, beforeEach, vi } from "vitest";
import { createPinia, setActivePinia } from "pinia";
import { flushPromises, mount } from "@vue/test-utils";
import { RouterView } from "vue-router";
import { setUser, logout } from "@/shared/stores/auth";
import * as authApi from "@/modules/auth/api";
import LoginView from "@/modules/auth/views/LoginView.vue";

// Evita carregar o componente real ao navegar para /funcionarios
vi.mock("@/modules/funcionarios/views/EmployeeListView.vue", () => ({
  default: { template: "<div>funcionarios-list</div>" },
}));
vi.mock("@/modules/funcionarios/views/EmployeeFormView.vue", () => ({
  default: { template: "<div>funcionarios-form</div>" },
}));
vi.mock("@/modules/funcionarios/views/EmployeeDetailView.vue", () => ({
  default: { template: "<div>funcionarios-detail</div>" },
}));

vi.mock("@/modules/users/views/UserListView.vue", () => ({ default: { template: "<div>users</div>" } }));

// TASK-719: evita carregar a tela de Evolução Diária
vi.mock("@/modules/nursing-notes/views/DailyEvolutionView.vue", () => ({
  default: { template: "<div>daily-evolution</div>" },
}));
vi.mock("@/modules/reports/views/NursingEvolutionReportView.vue", () => ({ default: { template: "<div />" } }));
// The login redirect test lands here: loading the real report (four charts)
// under a busy full suite made the navigation slow (TASK-771).
vi.mock("@/modules/reports/views/ResidentEvolutionReportView.vue", () => ({ default: { template: "<div />" } }));

// Evita carregar o componente real (com store/api) na navegação ao /medicamentos
vi.mock("@/modules/medications/views/MedicationsHubView.vue", () => ({
  default: { template: "<div>medications-hub</div>" },
}));

// Agenda diária permanece na rota de agenda
vi.mock("@/modules/medications/views/MedicationsView.vue", () => ({
  default: { template: "<div>medications</div>" },
}));

// Evita carregar o componente real ao navegar para /medicamentos/novo
vi.mock("@/modules/medications/views/MedicationCreateView.vue", () => ({
  default: { template: "<div>medication-create</div>" },
}));

// Evita carregar o componente real ao navegar para /medicamentos/entrada-estoque
vi.mock("@/modules/medications/views/StockEntryView.vue", () => ({
  default: { template: "<div>stock-entry</div>" },
}));

// Evita carregar o componente real ao navegar para /medicamentos/agendamento/novo
vi.mock("@/modules/medications/views/ScheduleCreateView.vue", () => ({
  default: { template: "<div>schedule-create</div>" },
}));

// Evita carregar o componente real (com store/api) na navegação ao dashboard do SeniorNutri
vi.mock("@/modules/nutrition/views/SeniorNutriDashboardView.vue", () => ({
  default: { template: "<div>nutrition-dashboard</div>" },
}));

// Evita carregar o componente real (com store/api) na navegação à Visão Clínica
vi.mock("@/modules/nutrition/views/ClinicalNutritionView.vue", () => ({
  default: { template: "<div>nutrition-clinical</div>" },
}));

vi.mock("@/modules/nutrition/views/PrescriptionCreateView.vue", () => ({
  default: { template: "<div>nutrition-prescription-create</div>" },
}));

vi.mock("@/modules/nutrition/views/PrescriptionView.vue", () => ({
  default: { template: "<div>nutrition-prescription-view</div>" },
}));

// Evita carregar o componente real (com store/api) na navegação ao KDS/cozinha
vi.mock("@/modules/nutrition/views/KitchenProductionView.vue", () => ({
  default: { template: "<div>nutrition-kitchen</div>" },
}));

// Evita carregar o componente real (com store/api) na navegação à visão
// mobile do cuidador (TASK-309)
vi.mock("@/modules/nutrition/views/CaregiverMobileView.vue", () => ({
  default: { template: "<div>nutrition-caregiver</div>" },
}));

vi.mock("@/modules/settings/SettingsView.vue", () => ({
  default: { template: "<div>settings</div>" },
}));
vi.mock("@/modules/help/views/HelpView.vue", () => ({
  default: { template: "<div>help</div>" },
}));

import router from "../index";

function userWithRoles(roles: string[]) {
  return {
    id: 1,
    name: "Test User",
    email: "test@test.com",
    facility_id: 1,
    status: "active",
    roles,
  };
}

function loginAs(roles: string[]) {
  setUser(userWithRoles(roles));
}

describe("router navigation guards", () => {
  beforeEach(async () => {
    setActivePinia(createPinia());
    logout();
    await router.push("/login");
  });

  it.each([
    { roles: [], destination: "/" },
    { roles: ["caregiver"], destination: "/dashboard" },
  ])("shows the 404 page for an unknown URL with roles $roles", async ({ roles, destination }) => {
    if (roles.length) loginAs(roles);
    const url = "/reports/pagina-inexistente?origem=menu#detalhes";
    await router.push(url);

    expect(router.currentRoute.value.name).toBe("not-found");
    expect(router.currentRoute.value.fullPath).toBe(url);

    const wrapper = mount(RouterView, { global: { plugins: [router] } });
    try {
      expect(wrapper.get("h1").text()).toBe("Página não encontrada");
      expect(wrapper.get("a").attributes("href")).toBe(destination);
    } finally {
      wrapper.unmount();
    }
  });

  it("preserves the destination while requiring a temporary password change", async () => {
    setUser({ ...userWithRoles(["nurse"]), pending_actions: ["password_change"] });
    const nextPage = "/reports/resident-evolution?resident_id=3";
    await router.push(nextPage);

    expect(router.currentRoute.value.name).toBe("first-access");
    expect(router.currentRoute.value.meta.hideShell).toBe(true);
    expect(router.currentRoute.value.query.redirect).toBe(nextPage);

    await router.push("/termos");
    expect(router.currentRoute.value.name).toBe("terms");

    loginAs(["nurse"]);
    await router.push("/primeiro-acesso");
    expect(router.currentRoute.value.name).toBe("dashboard");
  });

  it("also routes a pending Terms acceptance through the first access", async () => {
    setUser({ ...userWithRoles(["nurse"]), pending_actions: ["terms_acceptance"] });
    const nextPage = "/reports/occupancy";
    await router.push(nextPage);

    expect(router.currentRoute.value.name).toBe("first-access");
    expect(router.currentRoute.value.query.redirect).toBe(nextPage);

    // Public pages stay reachable to read the Terms.
    await router.push("/termos");
    expect(router.currentRoute.value.name).toBe("terms");

    loginAs(["nurse"]);
    await router.push("/primeiro-acesso");
    expect(router.currentRoute.value.name).toBe("dashboard");
  });

  it("opens the reset link with an active session and keeps the request page public", async () => {
    await router.push("/esqueci-senha");
    expect(router.currentRoute.value.name).toBe("forgot-password");

    loginAs(["caregiver"]);
    await router.push("/redefinir-senha?token=example&email=test%40example.com");
    expect(router.currentRoute.value.name).toBe("reset-password");
    expect(router.currentRoute.value.meta.allowAuthenticated).toBe(true);

    await router.push("/esqueci-senha");
    expect(router.currentRoute.value.name).toBe("dashboard");
  });

  it("opens the invitation page with or without a session, keeping the hash", async () => {
    await router.push("/criar-senha#token=abc");
    expect(router.currentRoute.value.name).toBe("accept-invitation");

    loginAs(["admin"]);
    await router.push("/criar-senha#token=def");
    expect(router.currentRoute.value.name).toBe("accept-invitation");
    expect(router.currentRoute.value.hash).toBe("#token=def");
  });

  it.each(["admin", "nutritionist", "nurse", "caregiver"])("leva %s de /nutrition ao dashboard de Nutrição", async (role) => {
    loginAs([role]);
    await router.push("/nutrition");
    expect(router.currentRoute.value.name).toBe("nutrition-dashboard");
  });

  it("prioriza o dashboard de Nutrição quando kitchen também tem um papel elegível", async () => {
    loginAs(["kitchen", "nurse"]);
    await router.push("/nutrition");
    expect(router.currentRoute.value.name).toBe("nutrition-dashboard");
  });

  it("aguarda a hidratação da sessão antes de encaminhar kitchen à cozinha", async () => {
    setActivePinia(createPinia());
    localStorage.setItem("token", "existing-session");
    const fetchMe = vi.spyOn(authApi, "fetchMe").mockResolvedValue(userWithRoles(["kitchen"]));
    try {
      await router.push("/nutrition");
      expect(fetchMe).toHaveBeenCalledOnce();
      expect(router.currentRoute.value.name).toBe("nutrition-kitchen-map");
    } finally {
      fetchMe.mockRestore();
    }
  });

  it("retoma o destino /nutrition após login", async () => {
    await router.push("/nutrition");
    expect(router.currentRoute.value.name).toBe("login");
    expect(router.currentRoute.value.query.redirect).toBe("/nutrition");

    const login = vi.spyOn(authApi, "login").mockResolvedValue({
      message: "OK",
      token: "new-session",
      user: userWithRoles(["kitchen"]),
    });
    const wrapper = mount(LoginView, { global: { plugins: [router] } });
    try {
      await wrapper.get("[data-test='login-form']").trigger("submit");
      await flushPromises();
      expect(router.currentRoute.value.name).toBe("nutrition-kitchen-map");
    } finally {
      wrapper.unmount();
      login.mockRestore();
    }
  });

  async function loginFrom(redirect: string, roles: string[]) {
    await router.push({ name: "login", query: { redirect } });
    const login = vi.spyOn(authApi, "login").mockResolvedValue({
      message: "OK",
      token: "new-session",
      user: userWithRoles(roles),
    });
    // Wait for the real end of the navigation that leaves the login page, with
    // no short time limit: if it never ends, the test timeout stops it.
    // Registered before the submit so the navigation cannot be missed (TASK-771).
    const leftLogin = new Promise<void>((resolve) => {
      const stop = router.afterEach((to) => {
        if (to.name === "login") return;
        stop();
        resolve();
      });
    });
    const wrapper = mount(LoginView, { global: { plugins: [router] } });
    try {
      await wrapper.get("[data-test='login-form']").trigger("submit");
      await leftLogin;
      // Unmounting the last app resets the current route: read it first.
      return router.currentRoute.value.fullPath;
    } finally {
      wrapper.unmount();
      login.mockRestore();
    }
  }

  it("volta à tela anterior após o login, com os filtros", async () => {
    await router.push("/reports/resident-evolution?resident_id=3");
    const { redirect } = router.currentRoute.value.query;
    expect(redirect).toBe("/reports/resident-evolution?resident_id=3");

    expect(await loginFrom(redirect as string, ["nurse"])).toBe("/reports/resident-evolution?resident_id=3");
  });

  it.each([
    "https://evil.example.com",
    "//evil.example.com/dashboard",
    "/\\evil.example.com",
    "javascript:alert(1)",
    "/nao-existe",
    "/login",
    "/",
  ])("ignora o redirect %s e abre o dashboard", async (redirect) => {
    expect(await loginFrom(redirect, ["nurse"])).toBe("/dashboard");
  });

  it("mantém a permissão da rota ao voltar do login", async () => {
    expect(await loginFrom("/usuarios", ["caregiver"])).toBe("/dashboard");
  });

  it.each(["familiar", "doctor"])("mantém /nutrition restrita para %s", async (role) => {
    loginAs([role]);
    await router.push("/nutrition");
    expect(router.currentRoute.value.name).toBe("dashboard");
  });

  it.each(["admin", "head_nurse", "nurse", "caregiver"])("permite relatório do residente para %s", async (role) => {
    loginAs([role]);
    await router.push("/reports/resident-evolution?resident_id=3");
    expect(router.currentRoute.value.name).toBe("resident-evolution-report");
    expect(router.currentRoute.value.query.resident_id).toBe("3");
  });

  it.each(["familiar", "kitchen", "nutritionist"])("restringe relatório do residente para %s", async (role) => {
    loginAs([role]);
    await router.push("/reports/resident-evolution");
    expect(router.currentRoute.value.name).toBe("dashboard");
  });

  it("permite ao cuidador o hub e evoluções e restringe os demais relatórios", async () => {
    loginAs(["caregiver"]);
    await router.push("/reports");
    expect(router.currentRoute.value.name).toBe("reports");
    await router.push("/reports/nursing-evolutions");
    expect(router.currentRoute.value.name).toBe("reports-nursing-evolutions");
    for (const path of ["occupancy", "stock", "nutrition", "medication-adherence"]) {
      await router.push(`/reports/${path}`);
      expect(router.currentRoute.value.name).toBe("dashboard");
    }
  });

  it.each(["admin", "nurse"])("permite movimentações de estoque para %s", async (role) => {
    loginAs([role]);
    await router.push("/reports/stock-movements?type[]=entry");
    expect(router.currentRoute.value.name).toBe("reports-stock-movements");
  });

  it.each(["caregiver", "nutritionist", "kitchen", "familiar", "doctor"])("restringe movimentações de estoque para %s", async (role) => {
    loginAs([role]);
    await router.push("/reports/stock-movements");
    expect(router.currentRoute.value.name).toBe("dashboard");
  });

  // Same roles as the AuditLogPolicy behind the data (TASK-763).
  it.each([["admin"], ["nurse"], ["head_nurse", "nurse"], ["caregiver"]])("permite o histórico de atividades para %s", async (...roles) => {
    loginAs(roles);
    await router.push("/dashboard/history");
    expect(router.currentRoute.value.name).toBe("dashboard-history");
  });

  it.each(["nutritionist", "kitchen", "doctor", "familiar"])("restringe o histórico de atividades para %s", async (role) => {
    loginAs([role]);
    await router.push("/dashboard/history");
    expect(router.currentRoute.value.name).not.toBe("dashboard-history");
  });

  it("redireciona usuário não autenticado de /instituicoes para /login (rota de admin protegida)", async () => {
    await router.push("/instituicoes");
    expect(router.currentRoute.value.name).toBe("login");
  });

  it.each([
    ["nurse", "/instituicoes", "facilities"],
    ["caregiver", "/instituicoes", "facilities"],
    ["nurse", "/instituicoes/nova", "facilities-new"],
    ["caregiver", "/instituicoes/3/editar", "facilities-edit"],
  ])("redireciona %s de %s para /dashboard (rota restrita a admin)", async (role, path) => {
    loginAs([role]);
    await router.push(path);
    expect(router.currentRoute.value.name).toBe("dashboard");
  });

  it.each([
    ["admin", "/instituicoes", "facilities"],
    ["admin", "/instituicoes/nova", "facilities-new"],
    ["admin", "/instituicoes/3/editar", "facilities-edit"],
  ])("permite %s em %s", async (role, path, name) => {
    loginAs([role]);
    await router.push(path);
    expect(router.currentRoute.value.name).toBe(name);
  });

  // TASK-735: a lista de usuários segue a `UserPolicy::viewAny` (só admin).
  it.each(["head_nurse", "nurse", "caregiver", "kitchen", "nutritionist", "familiar", "doctor"])(
    "redireciona %s de /usuarios para /dashboard",
    async (role) => {
      loginAs([role]);
      await router.push("/usuarios");
      expect(router.currentRoute.value.name).toBe("dashboard");
    },
  );

  it("permite admin em /usuarios", async () => {
    loginAs(["admin"]);
    await router.push("/usuarios");
    expect(router.currentRoute.value.name).toBe("users");
  });

  it("redireciona não autenticado de /configuracoes para /login", async () => {
    await router.push("/configuracoes");
    expect(router.currentRoute.value.name).toBe("login");
  });

  it.each(["admin", "nurse", "head_nurse", "caregiver", "doctor", "kitchen", "familiar"])(
    "permite %s em /configuracoes (idioma para todos; parâmetros globais só para admin)",
    async (role) => {
      loginAs([role]);
      await router.push("/configuracoes");
      expect(router.currentRoute.value.name).toBe("settings");
    },
  );

  it("redireciona não autenticado de /ajuda para /login", async () => {
    await router.push("/ajuda");
    expect(router.currentRoute.value.name).toBe("login");
  });

  it.each(["admin", "nurse", "caregiver", "familiar", "kitchen"])(
    "permite %s em /ajuda",
    async (role) => {
      loginAs([role]);
      await router.push("/ajuda");
      expect(router.currentRoute.value.name).toBe("help");
    },
  );

  it("renderiza LandingView em / para usuário não autenticado, sem redirecionamento", async () => {
    await router.push("/");
    expect(router.currentRoute.value.name).toBe("landing");
  });

  it("redireciona usuário autenticado de / para /dashboard", async () => {
    loginAs(["admin"]);
    await router.push("/");
    expect(router.currentRoute.value.name).toBe("dashboard");
  });

  it("redireciona usuário não autenticado de /dashboard para /login com query.redirect", async () => {
    await router.push("/dashboard");
    expect(router.currentRoute.value.name).toBe("login");
    expect(router.currentRoute.value.query.redirect).toBe("/dashboard");
  });

  it("redireciona usuário autenticado de /login para /dashboard", async () => {
    await router.push("/");
    loginAs(["admin"]);
    await router.push("/login");
    expect(router.currentRoute.value.name).toBe("dashboard");
  });

  it("redireciona usuário não autenticado de /medicamentos para /login", async () => {
    await router.push("/medicamentos");
    expect(router.currentRoute.value.name).toBe("login");
  });

  it.each([
    ["admin", "/alas", "wings"],
    ["nurse", "/alas/nova", "wings-new"],
    ["nurse", "/alas/3/editar", "wings-edit"],
  ])("permite %s em %s", async (role, path, name) => {
    loginAs([role]);
    await router.push(path);
    expect(router.currentRoute.value.name).toBe(name);
  });

  it.each(["caregiver", "doctor"])("redireciona %s de /alas para /dashboard", async (role) => {
    loginAs([role]);
    await router.push("/alas");
    expect(router.currentRoute.value.name).toBe("dashboard");
  });

  it.each(["familiar", "kitchen", "nutritionist"])(
    "redireciona %s de /evolucoes para /dashboard (TASK-719)",
    async (role) => {
      loginAs([role]);
      await router.push("/evolucoes");
      expect(router.currentRoute.value.name).toBe("dashboard");
    },
  );

  it.each(["admin", "nurse", "caregiver"])("libera /evolucoes para %s (TASK-719)", async (role) => {
    loginAs([role]);
    await router.push("/evolucoes");
    expect(router.currentRoute.value.name).toBe("daily-evolution");
  });

  it("redireciona não autenticado de /evolucoes para /login", async () => {
    await router.push("/evolucoes");
    expect(router.currentRoute.value.name).toBe("login");
  });

  it("permite navegação de caregiver para /medicamentos", async () => {
    loginAs(["caregiver"]);
    await router.push("/medicamentos");
    expect(router.currentRoute.value.name).toBe("medications-hub");
  });

  it("permite navegação de nurse para /medicamentos", async () => {
    loginAs(["nurse"]);
    await router.push("/medicamentos");
    expect(router.currentRoute.value.name).toBe("medications-hub");
  });

  it("redireciona familiar de /medicamentos para /dashboard (papel não permitido)", async () => {
    loginAs(["familiar"]);
    await router.push("/medicamentos");
    expect(router.currentRoute.value.name).toBe("dashboard");
  });

  it("redireciona usuário não autenticado de /medicamentos/novo para /login", async () => {
    await router.push("/medicamentos/novo");
    expect(router.currentRoute.value.name).toBe("login");
  });

  it("redireciona caregiver de /medicamentos/novo para /dashboard (papel não permitido)", async () => {
    loginAs(["caregiver"]);
    await router.push("/medicamentos/novo");
    expect(router.currentRoute.value.name).toBe("dashboard");
  });

  it("permite navegação de admin para /medicamentos/novo", async () => {
    loginAs(["admin"]);
    await router.push("/medicamentos/novo");
    expect(router.currentRoute.value.name).toBe("medication-new");
  });

  it("permite navegação de nurse para /medicamentos/novo", async () => {
    loginAs(["nurse"]);
    await router.push("/medicamentos/novo");
    expect(router.currentRoute.value.name).toBe("medication-new");
  });

  it("redireciona usuário não autenticado de /medicamentos/agendamento/novo para /login", async () => {
    await router.push("/medicamentos/agendamento/novo");
    expect(router.currentRoute.value.name).toBe("login");
  });

  it("redireciona caregiver de /medicamentos/agendamento/novo para /dashboard (papel não permitido)", async () => {
    loginAs(["caregiver"]);
    await router.push("/medicamentos/agendamento/novo");
    expect(router.currentRoute.value.name).toBe("dashboard");
  });

  it("permite navegação de admin para /medicamentos/agendamento/novo", async () => {
    loginAs(["admin"]);
    await router.push("/medicamentos/agendamento/novo");
    expect(router.currentRoute.value.name).toBe("medication-schedule-new");
  });

  it("permite navegação de nurse para /medicamentos/agendamento/novo", async () => {
    loginAs(["nurse"]);
    await router.push("/medicamentos/agendamento/novo");
    expect(router.currentRoute.value.name).toBe("medication-schedule-new");
  });

  it("redireciona usuário não autenticado de /medicamentos/entrada-estoque para /login", async () => {
    await router.push("/medicamentos/entrada-estoque");
    expect(router.currentRoute.value.name).toBe("login");
    expect(router.currentRoute.value.query.redirect).toBe("/medicamentos/entrada-estoque");
  });

  it("redireciona caregiver de /medicamentos/entrada-estoque para /dashboard (papel não permitido)", async () => {
    loginAs(["caregiver"]);
    await router.push("/medicamentos/entrada-estoque");
    expect(router.currentRoute.value.name).toBe("dashboard");
  });

  it("permite navegação de admin para /medicamentos/entrada-estoque", async () => {
    loginAs(["admin"]);
    await router.push("/medicamentos/entrada-estoque");
    expect(router.currentRoute.value.name).toBe("medications-stock-entry");
  });

  it("permite navegação de nurse para /medicamentos/entrada-estoque", async () => {
    loginAs(["nurse"]);
    await router.push("/medicamentos/entrada-estoque");
    expect(router.currentRoute.value.name).toBe("medications-stock-entry");
  });

  it("redireciona usuário não autenticado de /funcionarios para /login", async () => {
    await router.push("/funcionarios");
    expect(router.currentRoute.value.name).toBe("login");
  });

  it("redireciona usuário não-admin autenticado de /funcionarios para /dashboard", async () => {
    loginAs(["nurse"]);
    await router.push("/funcionarios");
    expect(router.currentRoute.value.name).toBe("dashboard");
  });

  it("permite navegação de admin para /funcionarios", async () => {
    loginAs(["admin"]);
    await router.push("/funcionarios");
    expect(router.currentRoute.value.name).toBe("funcionarios-list");
  });

  it("permite navegação de admin para /funcionarios/novo", async () => {
    loginAs(["admin"]);
    await router.push("/funcionarios/novo");
    expect(router.currentRoute.value.name).toBe("funcionarios-new");
  });

  it("permite navegação de admin para /funcionarios/:id", async () => {
    loginAs(["admin"]);
    await router.push("/funcionarios/1");
    expect(router.currentRoute.value.name).toBe("funcionarios-detail");
  });

  it("permite navegação de admin para /funcionarios/:id/editar", async () => {
    loginAs(["admin"]);
    await router.push("/funcionarios/1/editar");
    expect(router.currentRoute.value.name).toBe("funcionarios-edit");
  });

  it("redireciona nurse de /funcionarios/novo para /dashboard (papel não permitido)", async () => {
    loginAs(["nurse"]);
    await router.push("/funcionarios/novo");
    expect(router.currentRoute.value.name).toBe("dashboard");
  });

  it("redireciona caregiver de /funcionarios/:id/editar para /dashboard (papel não permitido)", async () => {
    loginAs(["caregiver"]);
    await router.push("/funcionarios/1/editar");
    expect(router.currentRoute.value.name).toBe("dashboard");
  });

  it("permite navegação de nurse para /funcionarios/:id (rota de detalhe)", async () => {
    loginAs(["nurse"]);
    await router.push("/funcionarios/1");
    expect(router.currentRoute.value.name).toBe("funcionarios-detail");
  });

  it("redireciona caregiver de /funcionarios/:id", async () => {
    loginAs(["caregiver"]);
    await router.push("/funcionarios/1");
    expect(router.currentRoute.value.name).toBe("dashboard");
  });

  it("redireciona usuário não autenticado de /nutrition/dashboard para /login", async () => {
    await router.push("/nutrition/dashboard");
    expect(router.currentRoute.value.name).toBe("login");
    expect(router.currentRoute.value.query.redirect).toBe("/nutrition/dashboard");
  });

  it("permite navegação de nutritionist para /nutrition/dashboard (papel permitido)", async () => {
    loginAs(["nutritionist"]);
    await router.push("/nutrition/dashboard");
    expect(router.currentRoute.value.name).toBe("nutrition-dashboard");
  });

  it("permite navegação de caregiver para /nutrition/dashboard (papel permitido)", async () => {
    loginAs(["caregiver"]);
    await router.push("/nutrition/dashboard");
    expect(router.currentRoute.value.name).toBe("nutrition-dashboard");
  });

  it("redireciona familiar de /nutrition/dashboard para /dashboard (papel não permitido)", async () => {
    loginAs(["familiar"]);
    await router.push("/nutrition/dashboard");
    expect(router.currentRoute.value.name).toBe("dashboard");
  });

  it("redireciona usuário não autenticado de /nutrition/clinical para /login com query.redirect", async () => {
    await router.push("/nutrition/clinical");
    expect(router.currentRoute.value.name).toBe("login");
    expect(router.currentRoute.value.query.redirect).toBe("/nutrition/clinical");
  });

  it("permite navegação de nutritionist para /nutrition/clinical (papel permitido)", async () => {
    loginAs(["nutritionist"]);
    await router.push("/nutrition/clinical");
    expect(router.currentRoute.value.name).toBe("nutrition-prescription-new");
  });

  it("permite navegação de admin para /nutrition/clinical", async () => {
    loginAs(["admin"]);
    await router.push("/nutrition/clinical");
    expect(router.currentRoute.value.name).toBe("nutrition-prescription-new");
  });

  it.each(["admin", "nutritionist"])(
    "permite %s na página de nova prescrição (TASK-725c)",
    async (role) => {
      loginAs([role]);
      await router.push("/nutrition/clinical/residents/7/prescriptions/new");
      expect(router.currentRoute.value.name).toBe("nutrition-prescription-create");
      expect(router.currentRoute.value.params.residentId).toBe("7");
    },
  );

  it.each(["nurse", "caregiver", "kitchen"])(
    "redireciona %s da página de nova prescrição para /dashboard (TASK-725c)",
    async (role) => {
      loginAs([role]);
      await router.push("/nutrition/clinical/residents/7/prescriptions/new");
      expect(router.currentRoute.value.name).toBe("dashboard");
    },
  );

  it.each(["admin", "nutritionist"])(
    "permite %s consultar prescrição com ou sem ID sem interceptar a criação",
    async (role) => {
      loginAs([role]);
      const base = "/nutrition/clinical/residents/7/prescriptions";
      await router.push(base);
      expect(router.currentRoute.value.name).toBe("nutrition-prescription-view");
      expect(router.currentRoute.value.params.prescriptionId).toBeFalsy();
      await router.push(`${base}/12`);
      expect(router.currentRoute.value.name).toBe("nutrition-prescription-view");
      expect(router.currentRoute.value.params.prescriptionId).toBe("12");
      await router.push(`${base}/new`);
      expect(router.currentRoute.value.name).toBe("nutrition-prescription-create");
    },
  );

  it.each(["nurse", "caregiver", "kitchen", "familiar"])(
    "redireciona %s da página de visualização de prescrição",
    async (role) => {
      loginAs([role]);
      await router.push("/nutrition/clinical/residents/7/prescriptions/12");
      expect(router.currentRoute.value.name).toBe("dashboard");
    },
  );

  it("redireciona nurse de /nutrition/clinical para /dashboard (papel não permitido)", async () => {
    loginAs(["nurse"]);
    await router.push("/nutrition/clinical");
    expect(router.currentRoute.value.name).toBe("dashboard");
  });

  it("redireciona caregiver de /nutrition/clinical para /dashboard (papel não permitido)", async () => {
    loginAs(["caregiver"]);
    await router.push("/nutrition/clinical");
    expect(router.currentRoute.value.name).toBe("dashboard");
  });

  it("redireciona usuário não autenticado de /nutrition/kitchen para /login com query.redirect", async () => {
    await router.push("/nutrition/kitchen");
    expect(router.currentRoute.value.name).toBe("login");
    expect(router.currentRoute.value.query.redirect).toBe("/nutrition/kitchen");
  });

  it.each(["admin", "nutritionist", "kitchen", "nurse"])(
    "permite navegação de %s para /nutrition/kitchen (papel permitido)",
    async (role) => {
      loginAs([role]);
      await router.push("/nutrition/kitchen");
      expect(router.currentRoute.value.name).toBe("nutrition-kitchen-map");
    },
  );

  it.each(["caregiver", "familiar"])(
    "redireciona %s de /nutrition/kitchen para /dashboard (papel não permitido)",
    async (role) => {
      loginAs([role]);
      await router.push("/nutrition/kitchen");
      expect(router.currentRoute.value.name).toBe("dashboard");
    },
  );

  // -------------------------------------------------------------------------
  // Registro do Cuidador mobile (TASK-309) — papéis das polícias de escrita
  // MealIngestionLogPolicy/HydrationLogPolicy do backend.
  // -------------------------------------------------------------------------

  it("redireciona usuário não autenticado de /nutrition/caregiver para /login com query.redirect", async () => {
    await router.push("/nutrition/caregiver");
    expect(router.currentRoute.value.name).toBe("login");
    expect(router.currentRoute.value.query.redirect).toBe("/nutrition/caregiver");
  });

  it.each(["admin", "nutritionist", "nurse", "caregiver"])(
    "permite navegação de %s para /nutrition/caregiver (papel permitido)",
    async (role) => {
      loginAs([role]);
      await router.push("/nutrition/caregiver");
      expect(router.currentRoute.value.name).toBe("nutrition-intake-register");
    },
  );

  it.each(["kitchen", "familiar"])(
    "redireciona %s de /nutrition/caregiver para /dashboard (papel não permitido)",
    async (role) => {
      loginAs([role]);
      await router.push("/nutrition/caregiver");
      expect(router.currentRoute.value.name).toBe("dashboard");
    },
  );
});
