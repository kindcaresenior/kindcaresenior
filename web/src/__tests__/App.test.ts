import { describe, expect, it, beforeEach, afterEach, vi } from "vitest";
import { enableAutoUnmount, flushPromises, mount } from "@vue/test-utils";
import { createRouter, createMemoryHistory, onBeforeRouteLeave } from "vue-router";
import { createPinia, setActivePinia } from "pinia";
import App from "@/App.vue";
import { logout, setUser, useAuthStore } from "@/shared/stores/auth";
import * as authApi from "@/modules/auth/api";
import * as legalApi from "@/modules/legal/api";
import { TERMS_REVISION } from "@/modules/legal/constants";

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

enableAutoUnmount(afterEach);

function buildRouter() {
  return createRouter({
    history: createMemoryHistory(),
    routes: router.getRoutes(),
  });
}

describe("App + router-view", () => {
  let pinia: ReturnType<typeof createPinia>;

  beforeEach(() => {
    localStorage.clear();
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

  it("leva ao login com aviso e destino quando a sessão vence, sem pedir confirmação de saída", async () => {
    const confirmLeave = vi.fn(() => false);
    const r = createRouter({
      history: createMemoryHistory(),
      routes: [
        ...router.getRoutes(),
        {
          path: "/rascunho",
          component: {
            template: "<div>rascunho</div>",
            setup: () => onBeforeRouteLeave(confirmLeave),
          },
          meta: { requiresAuth: true },
        },
      ],
    });
    setUser({ id: 1, name: "Ana", email: "ana@test.com", facility_id: 1, status: "active", roles: ["nurse"] });
    await r.push("/rascunho?dia=2");
    const wrapper = mount(App, { global: { plugins: [r, pinia] } });
    await flushPromises();
    expect(wrapper.text()).toContain("rascunho");

    useAuthStore().expireSession();
    await vi.waitFor(() => expect(wrapper.find("[data-test='session-expired']").exists()).toBe(true));

    expect(confirmLeave).not.toHaveBeenCalled();
    expect(r.currentRoute.value.name).toBe("login");
    expect(r.currentRoute.value.query.redirect).toBe("/rascunho?dia=2");
    expect(wrapper.get("[data-test='session-expired']").text()).toBe("Sessão expirada. Faça login novamente.");
  });

  it("leva uma sessão aberta ao primeiro acesso quando o aceite passa a ser exigido", async () => {
    const terms = vi.spyOn(legalApi, "fetchPublishedTerms").mockResolvedValue({ revision: TERMS_REVISION, final: true });
    try {
      setUser({ id: 1, name: "Ana", email: "ana@test.com", facility_id: 1, status: "active", roles: ["nurse"] });
      const r = buildRouter();
      await r.push("/dashboard?dia=2");
      const wrapper = mount(App, { global: { plugins: [r, pinia] } });
      expect(wrapper.find(".app-shell").exists()).toBe(true);

      useAuthStore().requireTermsAcceptance();
      await vi.waitFor(() => expect(wrapper.find("[data-test='first-access-terms-checkbox']").exists()).toBe(true));

      expect(r.currentRoute.value.name).toBe("first-access");
      expect(r.currentRoute.value.query.redirect).toBe("/dashboard?dia=2");
      expect(wrapper.find(".app-shell").exists()).toBe(false);
    } finally {
      terms.mockRestore();
    }
  });

  it("sai da tela protegida quando outra aba remove a sessão", async () => {
    localStorage.setItem("token", "1|antigo");
    setUser({ id: 1, name: "Ana", email: "ana@test.com", facility_id: 1, status: "active", roles: ["nurse"] });
    const r = buildRouter();
    await r.push("/dashboard");
    mount(App, { global: { plugins: [r, pinia] } });
    await flushPromises();

    localStorage.removeItem("token");
    window.dispatchEvent(new StorageEvent("storage", { key: "token", newValue: null }));
    await vi.waitFor(() => expect(r.currentRoute.value.name).toBe("login"));

    expect(useAuthStore().isAuthenticated).toBe(false);
    expect(localStorage.getItem("token")).toBeNull();
  });

  it("recarrega a aba sem adotar o token novo no estado da sessão anterior", async () => {
    localStorage.setItem("token", "1|antigo");
    setUser({ id: 1, name: "Ana", email: "ana@test.com", facility_id: 1, status: "active", roles: ["nurse"] });
    const r = buildRouter();
    const reload = vi.spyOn(r, "go").mockImplementation(() => {});
    await r.push("/dashboard");
    const wrapper = mount(App, { global: { plugins: [r, pinia] } });

    localStorage.setItem("token", "2|novo");
    window.dispatchEvent(new StorageEvent("storage", { key: "token", newValue: "2|novo" }));
    await flushPromises();

    expect(reload).toHaveBeenCalledWith(0);
    expect(wrapper.find(".app-shell").exists()).toBe(false);
    expect(useAuthStore().getSessionToken()).toBe("1|antigo");
    reload.mockRestore();
  });

  it("fecha o formulário de login quando outra aba entra", async () => {
    const incoming = { id: 2, name: "Bruno", email: "bruno@test.com", facility_id: 2, status: "active", roles: ["nurse"] };
    const fetchMe = vi.spyOn(authApi, "fetchMe").mockResolvedValue(incoming);
    const r = buildRouter();
    await r.push("/login");
    const wrapper = mount(App, { global: { plugins: [r, pinia] } });
    expect(wrapper.find("[data-test='login-form']").exists()).toBe(true);

    localStorage.setItem("token", "2|novo");
    window.dispatchEvent(new StorageEvent("storage", { key: "token", newValue: "2|novo" }));

    await vi.waitFor(() => expect(r.currentRoute.value.name).toBe("dashboard"));
    expect(wrapper.find("[data-test='login-form']").exists()).toBe(false);
    expect(fetchMe).toHaveBeenCalledOnce();
    fetchMe.mockRestore();
  });

  it("não sai de uma página pública quando a sessão vence", async () => {
    const r = buildRouter();
    await r.push("/");
    mount(App, { global: { plugins: [r, pinia] } });
    useAuthStore().expireSession();
    await flushPromises();

    expect(r.currentRoute.value.name).toBe("landing");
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
