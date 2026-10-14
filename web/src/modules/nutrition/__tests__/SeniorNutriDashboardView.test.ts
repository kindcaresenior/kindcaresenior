import { describe, expect, it, vi, beforeEach } from "vitest";
import { mount, flushPromises } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { createRouter, createMemoryHistory, type Router } from "vue-router";
import { setUser } from "@/shared/stores/auth";

const getNutritionDashboard = vi.fn();

vi.mock("../api", () => ({
  getNutritionDashboard: (...args: unknown[]) => getNutritionDashboard(...args),
}));

import SeniorNutriDashboardView from "../views/SeniorNutriDashboardView.vue";

const kpis = {
  total_active_residents: 12,
  prescriptions_active_count: 4,
  meals_served_today: 18,
  average_acceptance_percentage: 56.25,
};

const dashboardPayload = {
  kpis,
  alerts: {
    low_intake: [
      {
        resident_id: 1,
        resident_name: "Maria Oliveira",
        room: "101",
        qualifying_records: 3,
      },
      {
        resident_id: 2,
        resident_name: "João Pereira",
        room: null,
        qualifying_records: 2,
      },
    ],
    hydration_risk: [
      { resident_id: 3, resident_name: "Ana Souza", room: "103", percentage: 40 },
    ],
    incidents: [
      {
        meal_ingestion_log_id: 10,
        resident_id: 4,
        resident_name: "Carlos Lima",
        room: "104",
        incident_type: "Tosse",
        notes: "Tosse acompanhada de engasgo no almoço",
        recorded_at: "2026-10-07T12:30:00.000000Z",
      },
    ],
  },
};

const emptyDashboard = {
  kpis: {
    total_active_residents: 0,
    prescriptions_active_count: 0,
    meals_served_today: 0,
    average_acceptance_percentage: 0,
  },
  alerts: { low_intake: [], hydration_risk: [], incidents: [] },
};

// `withQuickRoutes` controla a existência das rotas futuras do módulo
// (TASK-307/308/309): ausentes → atalhos desabilitados; presentes → navegam.
const createTestRouter = (withQuickRoutes: boolean) => {
  const routes = [
    { path: "/", name: "root", component: { template: "<div />" } },
    {
      path: "/nutrition/dashboard",
      name: "nutrition-dashboard",
      component: { template: "<div>dashboard</div>" },
    },
  ];
  if (withQuickRoutes) {
    routes.push(
      {
        path: "/nutrition/prescricao/nova",
        name: "nutrition-prescription-new",
        component: { template: "<div>nova-prescricao</div>" },
      },
      {
        path: "/nutrition/cozinha",
        name: "nutrition-kitchen-map",
        component: { template: "<div>mapa-cozinha</div>" },
      },
      {
        path: "/nutrition/ingestao",
        name: "nutrition-intake-register",
        component: { template: "<div>registrar-ingestao</div>" },
      },
    );
  }
  return createRouter({
    history: createMemoryHistory(),
    routes,
  });
};

const mountWithUser = async (
  userRoles: string[],
  options: { withQuickRoutes?: boolean } = {},
) => {
  const pinia = createPinia();
  setActivePinia(pinia);
  setUser({
    id: 1,
    name: "User",
    email: "user@test.com",
    facility_id: 1,
    status: "active",
    roles: userRoles,
  });

  const router: Router = createTestRouter(options.withQuickRoutes ?? true);
  const wrapper = mount(SeniorNutriDashboardView, {
    global: { plugins: [pinia, router] },
  });
  await router.push("/nutrition/dashboard");
  await router.isReady();
  await flushPromises();
  return { wrapper, pinia, router };
};

describe("SeniorNutriDashboardView", () => {
  beforeEach(() => {
    getNutritionDashboard.mockReset();
  });

  it("renderiza os KPIs e os alertas retornados pela API", async () => {
    getNutritionDashboard.mockResolvedValue(dashboardPayload);

    const { wrapper } = await mountWithUser(["nutritionist"]);

    // KPIs
    expect(wrapper.find("[data-test='kpi-active-residents']").text()).toContain("12");
    expect(wrapper.find("[data-test='kpi-active-prescriptions']").text()).toContain("4");
    expect(wrapper.find("[data-test='kpi-meals-served']").text()).toContain("18");
    expect(wrapper.find("[data-test='kpi-average-acceptance']").text()).toContain("56,25");

    // Baixa ingestão
    const lowIntake = wrapper.find("[data-test='low-intake-block']");
    expect(lowIntake.text()).toContain("Maria Oliveira");
    expect(lowIntake.text()).toContain("Quarto 101");
    expect(lowIntake.text()).toContain("3 refeições qualificadas nas últimas 24h");
    expect(lowIntake.text()).toContain("João Pereira");

    // Risco de desidratação
    const hydration = wrapper.find("[data-test='hydration-block']");
    expect(hydration.text()).toContain("Ana Souza");
    expect(hydration.text()).toContain("40% da meta diária");

    // Intercorrências
    const incidents = wrapper.find("[data-test='incidents-block']");
    expect(incidents.text()).toContain("Carlos Lima");
    expect(incidents.text()).toContain("Tosse");
    expect(incidents.text()).toContain("Tosse acompanhada de engasgo no almoço");
    expect(incidents.text()).toContain("Quarto 104");
  });

  it("exibe o estado de carregamento enquanto a API não responde", async () => {
    getNutritionDashboard.mockImplementation(() => new Promise(() => {}));

    const { wrapper } = await mountWithUser(["nurse"]);

    expect(wrapper.find("[data-test='dashboard-loading']").exists()).toBe(true);
    expect(wrapper.find("[data-test='kpi-cards']").exists()).toBe(false);
    expect(wrapper.find("[data-test='dashboard-error']").exists()).toBe(false);
  });

  it("exibe banner de erro e permite tentar novamente", async () => {
    getNutritionDashboard
      .mockRejectedValueOnce(new Error("network down"))
      .mockResolvedValueOnce(dashboardPayload);

    const { wrapper } = await mountWithUser(["admin"]);

    const error = wrapper.find("[data-test='dashboard-error']");
    expect(error.exists()).toBe(true);
    expect(error.attributes("role")).toBe("alert");
    expect(error.text()).toContain("Não foi possível carregar o painel de nutrição.");
    expect(wrapper.find("[data-test='kpi-cards']").exists()).toBe(false);

    await wrapper.find("[data-test='dashboard-retry']").trigger("click");
    await flushPromises();

    expect(wrapper.find("[data-test='dashboard-error']").exists()).toBe(false);
    expect(wrapper.find("[data-test='kpi-cards']").exists()).toBe(true);
    expect(getNutritionDashboard).toHaveBeenCalledTimes(2);
  });

  it("exibe os empty states quando não há alertas nem registros no dia", async () => {
    getNutritionDashboard.mockResolvedValue(emptyDashboard);

    const { wrapper } = await mountWithUser(["caregiver"]);

    expect(wrapper.find("[data-test='kpi-active-residents']").text()).toContain("0");
    expect(wrapper.find("[data-test='kpi-meals-served']").text()).toContain("0");
    expect(wrapper.find("[data-test='kpi-average-acceptance']").text()).toContain("0");

    expect(wrapper.find("[data-test='low-intake-empty']").text()).toBe(
      "Nenhuma recusa recorrente nas últimas 24h.",
    );
    expect(wrapper.find("[data-test='hydration-empty']").text()).toBe(
      "Nenhum residente abaixo da meta hoje.",
    );
    expect(wrapper.find("[data-test='incidents-empty']").text()).toBe(
      "Nenhuma intercorrência registrada hoje.",
    );
  });

  it("exibe os três atalhos com as rotas do módulo registradas e navega por eles", async () => {
    getNutritionDashboard.mockResolvedValue(dashboardPayload);

    const { wrapper, router } = await mountWithUser(["admin"]);

    const prescription = wrapper.find(
      "[data-test='quick-action-nutrition-prescription-new']",
    );
    expect(prescription.attributes("disabled")).toBeUndefined();
    expect(prescription.text()).toContain("Nova Prescrição");
    expect(
      wrapper.find("[data-test='quick-action-nutrition-kitchen-map']").text(),
    ).toContain("Mapa de Copa & Cozinha");
    expect(
      wrapper.find("[data-test='quick-action-nutrition-intake-register']").text(),
    ).toContain("Registrar Ingestão");

    await prescription.trigger("click");
    await flushPromises();
    expect(router.currentRoute.value.name).toBe("nutrition-prescription-new");
  });

  it("desabilita os atalhos enquanto as rotas de destino não existem", async () => {
    getNutritionDashboard.mockResolvedValue(dashboardPayload);

    const { wrapper, router } = await mountWithUser(["admin"], {
      withQuickRoutes: false,
    });

    const prescription = wrapper.find(
      "[data-test='quick-action-nutrition-prescription-new']",
    );
    expect(prescription.attributes("disabled")).toBeDefined();
    expect(wrapper.find("[data-test='quick-action-coming-soon']").exists()).toBe(true);

    await prescription.trigger("click");
    await flushPromises();
    expect(router.currentRoute.value.name).toBe("nutrition-dashboard");
  });

  it("desabilita o atalho de nova prescrição para papel sem permissão mesmo com a rota registrada", async () => {
    getNutritionDashboard.mockResolvedValue(dashboardPayload);

    // nurse acessa o dashboard, mas a rota da prescrição é admin/nutritionist.
    const { wrapper } = await mountWithUser(["nurse"]);

    const prescription = wrapper.find(
      "[data-test='quick-action-nutrition-prescription-new']",
    );
    expect(prescription.attributes("disabled")).toBeDefined();
    expect(
      prescription.find("[data-test='quick-action-no-permission']").exists(),
    ).toBe(true);
    expect(
      prescription.find("[data-test='quick-action-coming-soon']").exists(),
    ).toBe(false);

    await prescription.trigger("click");
    expect(prescription.attributes("disabled")).toBeDefined();
  });

  it("desabilita o atalho do mapa da cozinha para cuidador (papel não permitido) mesmo com a rota registrada", async () => {
    getNutritionDashboard.mockResolvedValue(dashboardPayload);

    // caregiver acessa o dashboard, mas o KDS é admin/nutritionist/kitchen/nurse.
    const { wrapper } = await mountWithUser(["caregiver"]);

    const kitchen = wrapper.find(
      "[data-test='quick-action-nutrition-kitchen-map']",
    );
    expect(kitchen.attributes("disabled")).toBeDefined();
    expect(
      kitchen.find("[data-test='quick-action-no-permission']").exists(),
    ).toBe(true);
    expect(
      kitchen.find("[data-test='quick-action-coming-soon']").exists(),
    ).toBe(false);

    await kitchen.trigger("click");
    expect(kitchen.attributes("disabled")).toBeDefined();
  });

  it("habilita o atalho do mapa da cozinha para nurse (papel permitido)", async () => {
    getNutritionDashboard.mockResolvedValue(dashboardPayload);

    const { wrapper, router } = await mountWithUser(["nurse"]);

    const kitchen = wrapper.find(
      "[data-test='quick-action-nutrition-kitchen-map']",
    );
    expect(kitchen.attributes("disabled")).toBeUndefined();

    await kitchen.trigger("click");
    await flushPromises();
    expect(router.currentRoute.value.name).toBe("nutrition-kitchen-map");
  });

  it("habilita o atalho de registrar ingestão para caregiver (papel permitido)", async () => {
    getNutritionDashboard.mockResolvedValue(dashboardPayload);

    // O caregiver é justamente o público da visão mobile (TASK-309).
    const { wrapper, router } = await mountWithUser(["caregiver"]);

    const intake = wrapper.find(
      "[data-test='quick-action-nutrition-intake-register']",
    );
    expect(intake.attributes("disabled")).toBeUndefined();

    await intake.trigger("click");
    await flushPromises();
    expect(router.currentRoute.value.name).toBe("nutrition-intake-register");
  });

  it("desabilita o atalho de registrar ingestão para kitchen (papel não permitido)", async () => {
    getNutritionDashboard.mockResolvedValue(dashboardPayload);

    // kitchen acessa o KDS, mas não as polícias de ingestão/hidratação.
    const { wrapper } = await mountWithUser(["kitchen"]);

    const intake = wrapper.find(
      "[data-test='quick-action-nutrition-intake-register']",
    );
    expect(intake.attributes("disabled")).toBeDefined();
    expect(
      intake.find("[data-test='quick-action-no-permission']").exists(),
    ).toBe(true);
  });
});
