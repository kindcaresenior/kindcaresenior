import { describe, expect, it, beforeEach, vi } from "vitest";
import { defineComponent, h } from "vue";
import { mount, flushPromises } from "@vue/test-utils";
import { createAppTestRouter } from "@/test/appRouter";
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

const buildRouter = createAppTestRouter;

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

  function moreButton(wrapper: ReturnType<typeof mount>) {
    return wrapper.find("[data-test='bottom-nav-more']");
  }

  // Desde 898a44f ("remove hamburger menu topbar") o item "Mais" da bottom nav
  // é o ÚNICO gatilho do menu secundário: o hamburger do AppTopbar deixou de
  // existir. Os testes abaixo abrem o drawer por ele.
  async function openDrawer(wrapper: ReturnType<typeof mount>) {
    await moreButton(wrapper).trigger("click");
    await flushPromises();
  }

  it("mostra a Bottom Navigation com cinco itens para quem pode registrar evoluções", async () => {
    const { wrapper } = await mountNav();

    const nav = wrapper.find("[data-test='bottom-nav']");
    const buttons = nav.findAll("button");
    expect(buttons).toHaveLength(5);
    expect(nav.text()).toContain("Início");
    expect(nav.text()).toContain("Residentes");
    expect(nav.text()).toContain("Evoluções");
    expect(nav.text()).toContain("Medicamentos");
    // Escalas saiu da barra (TASK-719) e fica no menu "Mais".
    expect(nav.text()).not.toContain("Escalas");
    expect(nav.text()).toContain("Mais");
  });

  // TASK-735: "Escalas" é a escala de funcionários, como na sidebar.
  // `head_nurse` sempre vem com `nurse` (ver AGENTS.md).
  it.each([[["admin"]], [["nurse"]], [["head_nurse", "nurse"]]])("Escalas abre a escala de funcionários para %j", async (roles) => {
    setUser({ id: 2, name: "Pessoa", email: "p@test.com", facility_id: 1, status: "active", roles });
    const { wrapper, router } = await mountNav();
    await openDrawer(wrapper);

    await wrapper.find("[data-test='more-item-scales']").trigger("click");
    await flushPromises();
    expect(router.currentRoute.value.name).toBe("staff-schedule-list");
  });

  it.each(["caregiver", "kitchen", "nutritionist", "familiar", "doctor"])(
    "Escalas não aparece para %s, que não abre a escala",
    async (role) => {
      setUser({ id: 2, name: "Pessoa", email: "p@test.com", facility_id: 1, status: "active", roles: [role] });
      const { wrapper } = await mountNav();
      await openDrawer(wrapper);

      expect(wrapper.find("[data-test='more-item-scales']").exists()).toBe(false);
    },
  );

  it("Escalas fica destacado na grade semanal de um funcionário", async () => {
    const { wrapper } = await mountNav("/escalas/7");
    await openDrawer(wrapper);

    expect(wrapper.get("[data-test='more-item-scales']").classes()).toContain("text-primary");
  });

  it("nenhum item do Mais leva à agenda de medicação", async () => {
    const { wrapper, router } = await mountNav();
    await openDrawer(wrapper);

    const pushed: string[] = [];
    router.beforeEach((to) => {
      pushed.push(String(to.name));
      return false;
    });
    for (const button of wrapper.findAll("[data-test='more-drawer'] button")) {
      if (button.attributes("data-test") === "more-item-logout") continue;
      await button.trigger("click");
    }
    await flushPromises();
    expect(pushed).not.toContain("medications-schedule");
  });

  it("não mostra o menu secundário por padrão", async () => {
    const { wrapper } = await mountNav();

    expect(drawer(wrapper).exists()).toBe(false);
  });

  it("o menu secundário tem um único gatilho: o item Mais", async () => {
    const { wrapper } = await mountNav();

    // O hamburger foi removido do AppTopbar de propósito (898a44f): o drawer
    // não pode mais ser aberto por ele.
    expect(wrapper.find("button[aria-label='Abrir menu']").exists()).toBe(false);

    await openDrawer(wrapper);

    expect(drawer(wrapper).exists()).toBe(true);
    expect(wrapper.findAll("[data-test='more-drawer']")).toHaveLength(1);
  });

  it("o item Mais alterna o menu secundário", async () => {
    const { wrapper } = await mountNav();

    await openDrawer(wrapper);
    expect(drawer(wrapper).exists()).toBe(true);

    await wrapper.find("[data-test='more-drawer-close']").trigger("click");
    await flushTransition();
    expect(drawer(wrapper).exists()).toBe(false);

    // Reabre pelo mesmo botão — um único drawer, mesmo estado compartilhado.
    await openDrawer(wrapper);
    expect(drawer(wrapper).exists()).toBe(true);
    expect(wrapper.findAll("[data-test='more-drawer']")).toHaveLength(1);
  });

  it("fecha menu pelo botão de fechar", async () => {
    const { wrapper } = await mountNav();
    await openDrawer(wrapper);
    expect(drawer(wrapper).exists()).toBe(true);

    await wrapper.find("[data-test='more-drawer-close']").trigger("click");
    await flushTransition();

    expect(drawer(wrapper).exists()).toBe(false);
  });

  it("fecha menu ao tocar no overlay", async () => {
    const { wrapper } = await mountNav();
    await openDrawer(wrapper);
    expect(drawer(wrapper).exists()).toBe(true);

    await wrapper.find("[data-test='more-drawer-backdrop']").trigger("click");
    await flushTransition();

    expect(drawer(wrapper).exists()).toBe(false);
  });

  it("fecha menu com Escape", async () => {
    const { wrapper } = await mountNav();
    await openDrawer(wrapper);
    expect(drawer(wrapper).exists()).toBe(true);

    window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
    await flushTransition();

    expect(drawer(wrapper).exists()).toBe(false);
  });

  it("fecha menu após navegação", async () => {
    const { wrapper, router } = await mountNav();
    await openDrawer(wrapper);
    expect(drawer(wrapper).exists()).toBe(true);

    await wrapper.find("[data-test='more-item-funcionarios']").trigger("click");
    await flushPromises();
    await flushTransition();

    expect(router.currentRoute.value.name).toBe("funcionarios-list");
    expect(drawer(wrapper).exists()).toBe(false);
  });

  it("contém o botão SOS compacto com acessibilidade", async () => {
    const { wrapper } = await mountNav();
    await openDrawer(wrapper);

    const sos = wrapper.find("[data-test='sos-button']");
    expect(sos.exists()).toBe(true);
    expect(sos.attributes("aria-label")).toBe("Botão de Emergência");
    expect(sos.attributes("title")).toBe("Botão de Emergência");
    expect(sos.text()).toContain("SOS");
  });

  it("abre a página de emergência pelo botão SOS", async () => {
    const { wrapper, router } = await mountNav();
    await openDrawer(wrapper);

    await wrapper.find("[data-test='sos-button']").trigger("click");
    await flushPromises();
    await flushTransition();

    expect(router.currentRoute.value.name).toBe("emergency-sos");
    expect(drawer(wrapper).exists()).toBe(false);
  });

  it.each(["nutritionist", "kitchen", "familiar"])("oculta o botão SOS para %s", async (role) => {
    setUser({ id: 2, name: "Pessoa", email: "p@test.com", facility_id: 1, status: "active", roles: [role] });
    const { wrapper } = await mountNav();
    await openDrawer(wrapper);

    expect(wrapper.find("[data-test='sos-row']").exists()).toBe(false);
  });

  it("exibe todos os itens administrativos para admin", async () => {
    const { wrapper } = await mountNav();
    await openDrawer(wrapper);

    expect(wrapper.find("[data-test='more-item-funcionarios']").exists()).toBe(true);
    expect(wrapper.find("[data-test='more-item-users']").exists()).toBe(true);
    expect(wrapper.find("[data-test='more-item-facilities']").exists()).toBe(true);
    expect(wrapper.find("[data-test='more-item-reports']").exists()).toBe(true);
    expect(wrapper.find("[data-test='more-item-settings']").exists()).toBe(true);
    expect(wrapper.find("[data-test='more-item-logout']").exists()).toBe(true);
  });

  it.each(["admin", "head_nurse", "nurse", "caregiver", "doctor"])(
    "mostra Contatos de emergência para %s",
    async (role) => {
      setUser({ id: 2, name: "Pessoa", email: "p@test.com", facility_id: 1, status: "active", roles: [role] });
      const { wrapper } = await mountNav();
      await openDrawer(wrapper);

      expect(wrapper.find("[data-test='more-item-emergency-contacts']").exists()).toBe(true);
    },
  );

  it.each([
    [["admin"], true],
    [["head_nurse", "nurse"], true],
    [["nurse"], true],
    [["caregiver"], false],
    [["doctor"], false],
  ])("Alas no menu móvel para %j: %s", async (roles, visible) => {
    setUser({ id: 2, name: "Pessoa", email: "p@test.com", facility_id: 1, status: "active", roles });
    const { wrapper } = await mountNav();
    await openDrawer(wrapper);

    expect(wrapper.find("[data-test='more-item-wings']").exists()).toBe(visible);
  });

  it.each(["nutritionist", "kitchen", "familiar"])("oculta Contatos de emergência para %s", async (role) => {
    setUser({ id: 2, name: "Pessoa", email: "p@test.com", facility_id: 1, status: "active", roles: [role] });
    const { wrapper } = await mountNav();
    await openDrawer(wrapper);

    expect(wrapper.find("[data-test='more-item-emergency-contacts']").exists()).toBe(false);
  });

  it("respeita permissões: enfermeiro não vê Usuários, Instituição nem Funcionários (rota só admin)", async () => {
    setUser({
      id: 2,
      name: "Bruno",
      email: "bruno@test.com",
      facility_id: 1,
      status: "active",
      roles: ["nurse"],
    });
    const { wrapper } = await mountNav();
    await openDrawer(wrapper);

    expect(wrapper.find("[data-test='more-item-funcionarios']").exists()).toBe(false);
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
    await openDrawer(wrapper);

    expect(wrapper.find("[data-test='more-item-funcionarios']").exists()).toBe(false);
    expect(wrapper.find("[data-test='more-item-users']").exists()).toBe(false);
    expect(wrapper.find("[data-test='more-item-facilities']").exists()).toBe(false);
    // Cuidador tem acesso ao relatório de evoluções.
    expect(wrapper.find("[data-test='more-item-reports']").exists()).toBe(true);
    expect(wrapper.find("[data-test='more-item-settings']").exists()).toBe(true);
  });

  it("o item Configurações abre a página de Configurações", async () => {
    const { wrapper, router } = await mountNav();
    await openDrawer(wrapper);

    await wrapper.find("[data-test='more-item-settings']").trigger("click");
    await flushPromises();

    expect(router.currentRoute.value.name).toBe("settings");
  });

  it("o item Mais reflete o estado do menu via aria-expanded", async () => {
    const { wrapper } = await mountNav();

    const more = () => moreButton(wrapper);
    expect(more().attributes("aria-expanded")).toBe("false");

    await openDrawer(wrapper);
    expect(more().attributes("aria-expanded")).toBe("true");

    await wrapper.find("[data-test='more-drawer-close']").trigger("click");
    await flushTransition();
    expect(more().attributes("aria-expanded")).toBe("false");
  });

  it("o item Mais fica ativo quando o menu está aberto", async () => {
    const { wrapper } = await mountNav();

    const more = moreButton(wrapper);
    expect(more.classes()).not.toContain("text-primary");

    await more.trigger("click");
    await flushPromises();
    expect(more.classes()).toContain("text-primary");
    expect(wrapper.find("[data-test='more-drawer']").exists()).toBe(true);
  });
});