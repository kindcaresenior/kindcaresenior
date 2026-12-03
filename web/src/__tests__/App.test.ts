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

    expect(wrapper.text()).toContain("Cuidado em dia");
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

  it("abre a redefinição sem o menu com sessão ativa", async () => {
    setUser({ id: 1, name: "Ana Souza", email: "ana@test.com", facility_id: 1, status: "active", roles: ["nurse"] });
    const r = buildRouter();
    await r.push("/redefinir-senha?token=example&email=ana%40test.com");
    const wrapper = mount(App, { global: { plugins: [r, pinia] } });

    expect(wrapper.get("h1").text()).toBe("Redefinir senha");
    expect(wrapper.find(".app-shell").exists()).toBe(false);
    expect(wrapper.find(".app-sidebar").exists()).toBe(false);
    wrapper.unmount();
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

  it("deixa o main como container de rolagem no desktop e o topbar fora do fluxo sticky", async () => {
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

    // O shell precisa caber na viewport em md+ para o main ter altura definida
    // e ser o único container de rolagem (o documento fica preso).
    expect(wrapper.find(".app-shell").classes()).toEqual(
      expect.arrayContaining(["md:h-screen", "md:overflow-hidden", "md:min-h-0"]),
    );

    expect(wrapper.find("main").classes()).toEqual(
      expect.arrayContaining([
        "min-h-0",
        "md:overflow-y-auto",
        "md:scrollbar-thin",
        "pb-20",
        "md:pb-0",
      ]),
    );

    // No desktop o topbar não deve ser sticky (evita rolagem dupla/descolamento).
    expect(wrapper.find(".app-topbar").classes()).toEqual(
      expect.arrayContaining(["md:static", "shrink-0"]),
    );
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
