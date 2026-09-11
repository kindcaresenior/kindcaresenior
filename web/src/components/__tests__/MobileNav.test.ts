import { describe, expect, it, beforeEach, vi } from "vitest";
import { defineComponent, h } from "vue";
import { mount, flushPromises } from "@vue/test-utils";
import { createRouter, createMemoryHistory } from "vue-router";
import { createPinia, setActivePinia } from "pinia";
import AppTopbar from "../AppTopbar.vue";
import AppBottomNav from "../AppBottomNav.vue";
import MobileSecondaryMenu from "../MobileSecondaryMenu.vue";
import { setUser, logout } from "@/shared/stores/auth";
import { useMobileMenu } from "@/shared/composables/useMobileMenu";

vi.mock("@/modules/auth/api", () => ({
  login: vi.fn(),
  logout: vi.fn().mockResolvedValue({}),
  fetchMe: vi.fn(),
}));

const Harness = defineComponent({
  components: { AppTopbar, AppBottomNav, MobileSecondaryMenu },
  setup() {
    return () =>
      h("div", [h(AppTopbar), h(AppBottomNav), h(MobileSecondaryMenu)]);
  },
});

function buildRouter() {
  return createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: "/dashboard", name: "dashboard", component: { template: "<div />" } },
      { path: "/residentes", name: "resident-list", component: { template: "<div />" } },
      { path: "/medicamentos", name: "medications-hub", component: { template: "<div />" } },
      { path: "/medicamentos/agenda", name: "medications-schedule", component: { template: "<div />" } },
      { path: "/instituicoes", name: "facilities", component: { template: "<div />" } },
      { path: "/funcionarios", name: "funcionarios-list", component: { template: "<div />" } },
      { path: "/usuarios", name: "users", component: { template: "<div />" } },
      { path: "/login", name: "login", component: { template: "<div />" } },
    ],
  });
}

const flushTransition = () => new Promise((resolve) => setTimeout(resolve, 50));

describe("Mobile navigation (hamburger + Mais + secondary menu)", () => {
  let pinia: ReturnType<typeof createPinia>;

  beforeEach(() => {
    pinia = createPinia();
    setActivePinia(pinia);
    logout();
    useMobileMenu().close();
    setUser({
      id: 1,
      name: "Ana Souza",
      email: "ana@test.com",
      facility_id: 1,
      status: "active",
      roles: ["admin"],
    });
  });

  async function mountNav(routePath = "/dashboard") {
    const router = buildRouter();
    const wrapper = mount(Harness, {
      global: { plugins: [router, pinia] },
    });
    await router.isReady();
    await router.push(routePath);
    await flushPromises();
    return { wrapper, router };
  }

  function drawer(wrapper: ReturnType<typeof mount>) {
    return wrapper.find("[data-test='more-drawer']");
  }

  it("mostra a Bottom Navigation com cinco itens", async () => {
    const { wrapper } = await mountNav();

    const nav = wrapper.find("[data-test='bottom-nav']");
    const buttons = nav.findAll("button");
    expect(buttons).toHaveLength(5);
    expect(nav.text()).toContain("Início");
    expect(nav.text()).toContain("Residentes");
    expect(nav.text()).toContain("Medicamentos");
    expect(nav.text()).toContain("Escalas");
    expect(nav.text()).toContain("Mais");
  });

  it("não mostra o menu secundário por padrão", async () => {
    const { wrapper } = await mountNav();

    expect(drawer(wrapper).exists()).toBe(false);
  });

  it("o hamburger abre o menu secundário", async () => {
    const { wrapper } = await mountNav();

    await wrapper.find("button[aria-label='Abrir menu']").trigger("click");
    await flushPromises();

    expect(drawer(wrapper).exists()).toBe(true);
  });

  it("o item Mais abre o mesmo menu secundário", async () => {
    const { wrapper } = await mountNav();

    // Abre pelo hamburger e fecha.
    await wrapper.find("button[aria-label='Abrir menu']").trigger("click");
    await flushPromises();
    expect(drawer(wrapper).exists()).toBe(true);
    await wrapper.find("[data-test='more-drawer-close']").trigger("click");
    await flushTransition();
    expect(drawer(wrapper).exists()).toBe(false);

    // Abre pelo "Mais" — um único drawer, mesmo estado compartilhado.
    await wrapper.find("[data-test='bottom-nav-more']").trigger("click");
    await flushPromises();

    expect(drawer(wrapper).exists()).toBe(true);
    expect(wrapper.findAll("[data-test='more-drawer']")).toHaveLength(1);
  });

  it("fecha menu pelo botão de fechar", async () => {
    const { wrapper } = await mountNav();
    await wrapper.find("button[aria-label='Abrir menu']").trigger("click");
    await flushPromises();
    expect(drawer(wrapper).exists()).toBe(true);

    await wrapper.find("[data-test='more-drawer-close']").trigger("click");
    await flushTransition();

    expect(drawer(wrapper).exists()).toBe(false);
  });

  it("fecha menu ao tocar no overlay", async () => {
    const { wrapper } = await mountNav();
    await wrapper.find("[data-test='bottom-nav-more']").trigger("click");
    await flushPromises();
    expect(drawer(wrapper).exists()).toBe(true);

    await wrapper.find("[data-test='more-drawer-backdrop']").trigger("click");
    await flushTransition();

    expect(drawer(wrapper).exists()).toBe(false);
  });

  it("fecha menu com Escape", async () => {
    const { wrapper } = await mountNav();
    await wrapper.find("button[aria-label='Abrir menu']").trigger("click");
    await flushPromises();
    expect(drawer(wrapper).exists()).toBe(true);

    window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
    await flushTransition();

    expect(drawer(wrapper).exists()).toBe(false);
  });

  it("fecha menu após navegação", async () => {
    const { wrapper, router } = await mountNav();
    await wrapper.find("[data-test='bottom-nav-more']").trigger("click");
    await flushPromises();
    expect(drawer(wrapper).exists()).toBe(true);

    await wrapper.find("[data-test='more-item-funcionarios']").trigger("click");
    await flushPromises();
    await flushTransition();

    expect(router.currentRoute.value.name).toBe("funcionarios-list");
    expect(drawer(wrapper).exists()).toBe(false);
  });

  it("contém o botão SOS compacto com acessibilidade", async () => {
    const { wrapper } = await mountNav();
    await wrapper.find("button[aria-label='Abrir menu']").trigger("click");
    await flushPromises();

    const sos = wrapper.find("[data-test='sos-button']");
    expect(sos.exists()).toBe(true);
    expect(sos.attributes("aria-label")).toBe("Botão de Emergência");
    expect(sos.attributes("title")).toBe("Botão de Emergência");
    expect(sos.text()).toContain("SOS");
  });

  it("exibe todos os itens administrativos para admin", async () => {
    const { wrapper } = await mountNav();
    await wrapper.find("button[aria-label='Abrir menu']").trigger("click");
    await flushPromises();

    expect(wrapper.find("[data-test='more-item-funcionarios']").exists()).toBe(true);
    expect(wrapper.find("[data-test='more-item-users']").exists()).toBe(true);
    expect(wrapper.find("[data-test='more-item-facilities']").exists()).toBe(true);
    expect(wrapper.find("[data-test='more-item-reports']").exists()).toBe(true);
    expect(wrapper.find("[data-test='more-item-settings']").exists()).toBe(true);
    expect(wrapper.find("[data-test='more-item-logout']").exists()).toBe(true);
  });

  it("respeita permissões: enfermeiro não vê Usuários/Instituição, mas vê Funcionários", async () => {
    setUser({
      id: 2,
      name: "Bruno",
      email: "bruno@test.com",
      facility_id: 1,
      status: "active",
      roles: ["nurse"],
    });
    const { wrapper } = await mountNav();
    await wrapper.find("button[aria-label='Abrir menu']").trigger("click");
    await flushPromises();

    expect(wrapper.find("[data-test='more-item-funcionarios']").exists()).toBe(true);
    expect(wrapper.find("[data-test='more-item-users']").exists()).toBe(false);
    expect(wrapper.find("[data-test='more-item-facilities']").exists()).toBe(false);
  });

  it("respeita permissões: cuidador não vê itens administrativos", async () => {
    setUser({
      id: 3,
      name: "Carla",
      email: "carla@test.com",
      facility_id: 1,
      status: "active",
      roles: ["caregiver"],
    });
    const { wrapper } = await mountNav();
    await wrapper.find("button[aria-label='Abrir menu']").trigger("click");
    await flushPromises();

    expect(wrapper.find("[data-test='more-item-funcionarios']").exists()).toBe(false);
    expect(wrapper.find("[data-test='more-item-users']").exists()).toBe(false);
    expect(wrapper.find("[data-test='more-item-facilities']").exists()).toBe(false);
    expect(wrapper.find("[data-test='more-item-reports']").exists()).toBe(true);
    expect(wrapper.find("[data-test='more-item-settings']").exists()).toBe(true);
  });

  it("o hamburger reflete o estado do menu via aria-expanded", async () => {
    const { wrapper } = await mountNav();

    const hamburger = () => wrapper.find("button[aria-label='Abrir menu']");
    expect(hamburger().attributes("aria-expanded")).toBe("false");

    await hamburger().trigger("click");
    await flushPromises();
    expect(hamburger().attributes("aria-expanded")).toBe("true");
  });

  it("o item Mais fica ativo quando o menu está aberto", async () => {
    const { wrapper } = await mountNav();

    const more = wrapper.find("[data-test='bottom-nav-more']");
    expect(more.classes()).not.toContain("text-primary");

    await more.trigger("click");
    await flushPromises();
    expect(more.classes()).toContain("text-primary");
    expect(wrapper.find("[data-test='more-drawer']").exists()).toBe(true);
  });
});