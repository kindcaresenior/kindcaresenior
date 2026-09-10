import { describe, expect, it, beforeEach, vi } from "vitest";
import { mount } from "@vue/test-utils";
import { createRouter, createMemoryHistory } from "vue-router";
import { createPinia, setActivePinia } from "pinia";
import App from "@/App.vue";
import { logout, setUser } from "@/shared/stores/auth";

vi.mock("@/modules/facilities/views/FacilityListView.vue", () => ({
  default: { template: "<div>facilities</div>" },
}));

vi.mock("@/modules/medications/views/MedicationsHubView.vue", () => ({
  default: { template: "<div>medications-hub</div>" },
}));

vi.mock("@/modules/medications/views/MedicationsView.vue", () => ({
  default: { template: "<div>medications</div>" },
}));

vi.mock("@/modules/residentes/api", () => ({
  listResidents: vi.fn().mockResolvedValue({
    data: [],
    total: 0,
    per_page: 20,
    last_page: 1,
  }),
  createResident: vi.fn(),
  updateResident: vi.fn(),
  getResident: vi.fn(),
  deleteResident: vi.fn(),
}));

vi.mock("@/modules/funcionarios/views/EmployeeListView.vue", () => ({
  default: { template: "<div>funcionarios-list</div>" },
}));

vi.mock("@/modules/funcionarios/views/EmployeeFormView.vue", () => ({
  default: { template: "<div>funcionarios-form</div>" },
}));

vi.mock("@/modules/funcionarios/views/EmployeeDetailView.vue", () => ({
  default: { template: "<div>funcionarios-detail</div>" },
}));

import router from "@/router";

function buildRouter() {
  return createRouter({
    history: createMemoryHistory(),
    routes: router.getRoutes(),
  });
}

describe("App + router-view", () => {
  let pinia: ReturnType<typeof createPinia>;

  beforeEach(() => {
    pinia = createPinia();
    setActivePinia(pinia);
    logout();
  });

  it("renderiza a LandingView ao acessar / (sem shell do app)", async () => {
    const r = buildRouter();
    const wrapper = mount(App, {
      global: { plugins: [r, pinia] },
    });
    await r.push("/");
    await r.isReady();
    await wrapper.vm.$nextTick();

    expect(wrapper.text()).toContain("Cuidado humano");
    expect(wrapper.find(".app-sidebar").exists()).toBe(false);
  });

  it("renderiza o shell do app (sidebar + topbar) em rotas autenticadas (ex.: /dashboard)", async () => {
    setUser({
      id: 1,
      name: "Ana Souza",
      email: "ana@test.com",
      facility_id: 1,
      status: "active",
      roles: ["nurse"],
    });
    const r = buildRouter();
    const wrapper = mount(App, {
      global: { plugins: [r, pinia] },
    });
    await r.push("/dashboard");
    await r.isReady();
    await wrapper.vm.$nextTick();

    expect(wrapper.find(".app-shell").exists()).toBe(true);
    expect(wrapper.find(".app-sidebar").exists()).toBe(true);
  });

  it("oculta o shell quando o usuário não está autenticado (ex.: /login)", async () => {
    const r = buildRouter();
    const wrapper = mount(App, {
      global: { plugins: [r, pinia] },
    });
    await r.push("/login");
    await r.isReady();
    await wrapper.vm.$nextTick();

    expect(wrapper.find(".app-shell").exists()).toBe(false);
  });

  it("exibe a migalha de pão 'Medicamentos' no topbar em /medicamentos", async () => {
    setUser({
      id: 1,
      name: "Ana Souza",
      email: "ana@test.com",
      facility_id: 1,
      status: "active",
      roles: ["nurse"],
    });
    const r = buildRouter();
    const wrapper = mount(App, {
      global: { plugins: [r, pinia] },
    });
    await r.push("/medicamentos");
    await r.isReady();
    await wrapper.vm.$nextTick();

    expect(wrapper.find(".app-shell").exists()).toBe(true);
    expect(wrapper.find(".app-topbar").exists()).toBe(true);
    expect(wrapper.find(".app-topbar").text()).toContain("Medicamentos");
  });
});
