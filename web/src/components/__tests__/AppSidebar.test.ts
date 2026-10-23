import { describe, expect, it, beforeEach, afterEach } from "vitest";
import { mount, flushPromises } from "@vue/test-utils";
import { createRouter, createMemoryHistory } from "vue-router";
import { createPinia, setActivePinia } from "pinia";
import AppSidebar from "../AppSidebar.vue";
import { setUser } from "@/shared/stores/auth";

function buildRouter() {
  return createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: "/dashboard", name: "dashboard", component: { template: "<div />" } },
      { path: "/residentes", name: "resident-list", component: { template: "<div />" } },
      { path: "/medicamentos", name: "medications-hub", component: { template: "<div />" } },
      { path: "/medicamentos/agenda", name: "medications-schedule", component: { template: "<div />" } },
      { path: "/medicamentos/farmacia", name: "medications-pharmacy", component: { template: "<div />" } },
      { path: "/medicamentos/locais-armazenamento", name: "storage-locations", component: { template: "<div />" } },
      { path: "/medicamentos/novo", name: "medication-new", component: { template: "<div />" } },
      { path: "/medicamentos/:id/editar", name: "medication-edit", component: { template: "<div />" } },
      { path: "/medicamentos/agendamento/novo", name: "medication-schedule-new", component: { template: "<div />" } },
      { path: "/medicamentos/agendamento/:residentId/:id/editar", name: "medication-schedule-edit", component: { template: "<div />" } },
      { path: "/nutrition/dashboard", name: "nutrition-dashboard", component: { template: "<div />" } },
      { path: "/reports", name: "reports", component: { template: "<div />" } },
      { path: "/instituicoes", name: "facilities", component: { template: "<div />" } },
      { path: "/funcionarios", name: "funcionarios-list", component: { template: "<div />" } },
      { path: "/usuarios", name: "users", component: { template: "<div />" } },
      { path: "/login", name: "login", component: { template: "<div />" } },
    ],
  });
}

describe("AppSidebar", () => {
  let pinia: ReturnType<typeof createPinia>;

  beforeEach(() => {
    localStorage.setItem("sidebar-collapsed", "false");
    pinia = createPinia();
    setActivePinia(pinia);
    setUser({
      id: 1,
      name: "Ana Souza",
      email: "ana@test.com",
      facility_id: 1,
      status: "active",
      roles: ["admin"],
    });
  });

  afterEach(() => {
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
    document.body.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    document.body.innerHTML = "";
    localStorage.removeItem("sidebar-collapsed");
  });

  async function mountSidebar(routePath = "/dashboard") {
    const router = buildRouter();
    const host = document.createElement("div");
    document.body.appendChild(host);
    const wrapper = mount(AppSidebar, {
      global: { plugins: [router, pinia] },
      attachTo: host,
    });
    await router.isReady();
    await router.push(routePath);
    await flushPromises();
    return { wrapper, router };
  }

  it("exibe o submenu de Medicamentos colapsado por padrão em rotas não-medicamentos", async () => {
    const { wrapper } = await mountSidebar("/dashboard");

    expect(wrapper.find("[data-test='nav-parent']").text()).toContain("Medicamentos");
    expect(wrapper.text()).not.toContain("Visão Geral");
    expect(wrapper.text()).not.toContain("Agenda de Medicamentos");
    expect(wrapper.text()).not.toContain("Farmácia");
  });

  it("expande o submenu ao clicar no item pai", async () => {
    const { wrapper } = await mountSidebar("/dashboard");

    await wrapper.find("[data-test='nav-parent']").trigger("click");
    await flushPromises();

    expect(wrapper.text()).toContain("Visão Geral");
    expect(wrapper.text()).toContain("Agenda de Medicamentos");
    expect(wrapper.text()).toContain("Farmácia");
  });

  it("recolhe o submenu ao clicar novamente no item pai", async () => {
    const { wrapper } = await mountSidebar("/dashboard");

    await wrapper.find("[data-test='nav-parent']").trigger("click");
    await flushPromises();
    expect(wrapper.text()).toContain("Agenda de Medicamentos");

    await wrapper.find("[data-test='nav-parent']").trigger("click");
    await flushPromises();
    expect(wrapper.text()).not.toContain("Agenda de Medicamentos");
  });

  it("mantém o submenu expandido automaticamente em /medicamentos (rota hub)", async () => {
    const { wrapper } = await mountSidebar("/medicamentos");
    await flushPromises();

    expect(wrapper.text()).toContain("Visão Geral");
    expect(wrapper.text()).toContain("Agenda de Medicamentos");
    expect(wrapper.text()).toContain("Farmácia");
  });

  it("mantém o submenu expandido automaticamente em /medicamentos/agenda", async () => {
    const { wrapper } = await mountSidebar("/medicamentos/agenda");

    expect(wrapper.text()).toContain("Agenda de Medicamentos");
  });

  it("mantém o submenu expandido automaticamente em /medicamentos/farmacia", async () => {
    const { wrapper } = await mountSidebar("/medicamentos/farmacia");

    expect(wrapper.text()).toContain("Farmácia");
  });

  it("mantém o submenu expandido nas telas de criação/edição do módulo", async () => {
    const { wrapper } = await mountSidebar("/medicamentos/novo");

    expect(wrapper.text()).toContain("Agenda de Medicamentos");
    expect(wrapper.text()).toContain("Farmácia");
  });

  it("destaca o subitem ativo 'Agenda de Medicamentos' em /medicamentos/agenda", async () => {
    const { wrapper } = await mountSidebar("/medicamentos/agenda");

    const links = wrapper.findAll("a");
    const activeLink = links.find(
      (l) => l.text().includes("Agenda de Medicamentos") && l.classes().includes("text-primary"),
    );
    expect(activeLink).toBeDefined();
  });

  it("destaca o subitem ativo 'Visão Geral' em /medicamentos", async () => {
    const { wrapper } = await mountSidebar("/medicamentos");

    const links = wrapper.findAll("a");
    const activeLink = links.find(
      (l) => l.text().includes("Visão Geral") && l.classes().includes("text-primary"),
    );
    expect(activeLink).toBeDefined();
  });

  it("destaca o item pai 'Medicamentos' na própria rota hub /medicamentos", async () => {
    const { wrapper } = await mountSidebar("/medicamentos");

    const parent = wrapper.find("[data-test='nav-parent']");
    expect(parent.classes()).toContain("text-primary");
    expect(parent.classes()).toContain("font-bold");
  });

  it("destaca o item pai 'Medicamentos' quando em rota filha", async () => {
    const { wrapper } = await mountSidebar("/medicamentos/agenda");

    const parent = wrapper.find("[data-test='nav-parent']");
    expect(parent.classes()).toContain("text-primary");
    expect(parent.classes()).toContain("font-bold");
  });

  it("os sub-links apontam para as rotas corretas", async () => {
    const { wrapper } = await mountSidebar("/medicamentos");

    const links = wrapper.findAll("a");
    const visaoGeralLink = links.find((l) => l.text().includes("Visão Geral"));
    const agendaLink = links.find((l) => l.text().includes("Agenda de Medicamentos"));
    const farmaciaLink = links.find((l) => l.text().includes("Farmácia"));

    expect(visaoGeralLink?.attributes("href")).toBe("/medicamentos");
    expect(agendaLink?.attributes("href")).toBe("/medicamentos/agenda");
    expect(farmaciaLink?.attributes("href")).toBe("/medicamentos/farmacia");
  });

  it("não destaca o item pai quando em rota fora do módulo de medicamentos", async () => {
    const { wrapper } = await mountSidebar("/dashboard");

    const parent = wrapper.find("[data-test='nav-parent']");
    expect(parent.classes()).not.toContain("text-primary");
  });

  function cadastrosParent(wrapper: ReturnType<typeof mount>) {
    return wrapper
      .findAll("[data-test='nav-parent']")
      .find((el) => el.text().includes("Cadastros"))!;
  }

  it("exibe o submenu de Cadastros colapsado por padrão", async () => {
    const { wrapper } = await mountSidebar("/dashboard");

    expect(wrapper.text()).toContain("Cadastros");
    expect(wrapper.text()).not.toContain("Funcionários");
    expect(wrapper.text()).not.toContain("Usuários");
  });

  it("expande o submenu de Cadastros ao clicar no item pai (admin)", async () => {
    const { wrapper } = await mountSidebar("/dashboard");

    await cadastrosParent(wrapper).trigger("click");
    await flushPromises();

    expect(wrapper.text()).toContain("Funcionários");
    expect(wrapper.text()).toContain("Usuários");
  });

  it("os sub-links de Cadastros apontam para rotas existentes", async () => {
    const { wrapper } = await mountSidebar("/dashboard");
    await cadastrosParent(wrapper).trigger("click");
    await flushPromises();

    const links = wrapper.findAll("a");
    const funcionariosLink = links.find((l) => l.text().includes("Funcionários"));
    const usuariosLink = links.find((l) => l.text().includes("Usuários"));

    expect(funcionariosLink?.attributes("href")).toBe("/funcionarios");
    expect(usuariosLink?.attributes("href")).toBe("/usuarios");
  });

  describe("modo colapsado", () => {
    beforeEach(() => {
      localStorage.removeItem("sidebar-collapsed");
    });

    it("inicia recolhido por padrão com trilho w-20 e sem rótulos de texto", async () => {
      const { wrapper } = await mountSidebar("/dashboard");

      expect(wrapper.classes()).toContain("w-20");
      expect(wrapper.classes()).not.toContain("w-64");
      expect(wrapper.text()).not.toContain("Administração");
      expect(wrapper.text()).not.toContain("EMERGÊNCIA");
      expect(wrapper.find("#sidebar-menu").exists()).toBe(true);
    });

    it("mantém a navegação rolável nos dois modos para não cortar itens em telas baixas", async () => {
      const { wrapper } = await mountSidebar("/dashboard");
      const collapsedMenu = wrapper.find("#sidebar-menu");
      expect(collapsedMenu.classes()).toEqual(
        expect.arrayContaining(["flex-1", "overflow-y-auto", "scrollbar-thin"]),
      );

      await wrapper.find("[data-test='sidebar-toggle']").trigger("click");
      await flushPromises();

      const expandedMenu = wrapper.find("#sidebar-menu");
      expect(expandedMenu.classes()).toEqual(
        expect.arrayContaining(["flex-1", "overflow-y-auto", "scrollbar-thin"]),
      );
    });

    it("expande, persiste no localStorage e recolhe novamente", async () => {
      const { wrapper } = await mountSidebar("/dashboard");

      const toggle = wrapper.find("[data-test='sidebar-toggle']");
      expect(toggle.attributes("aria-expanded")).toBe("false");
      expect(toggle.attributes("aria-label")).toBe("Expandir barra de navegação");
      expect(toggle.attributes("aria-controls")).toBe("sidebar-menu");

      await toggle.trigger("click");
      await flushPromises();

      expect(wrapper.classes()).toContain("w-64");
      expect(localStorage.getItem("sidebar-collapsed")).toBe("false");
      const expandedToggle = wrapper.find("[data-test='sidebar-toggle']");
      expect(expandedToggle.attributes("aria-expanded")).toBe("true");
      expect(expandedToggle.attributes("aria-label")).toBe("Recolher barra de navegação");

      await expandedToggle.trigger("click");
      await flushPromises();

      expect(wrapper.classes()).toContain("w-20");
      expect(localStorage.getItem("sidebar-collapsed")).toBe("true");
    });

    it("exibe itens do trilho com aria-label, indicador ativo e pill em /residentes", async () => {
      const { wrapper } = await mountSidebar("/residentes");

      const residentesLink = wrapper.find("a[aria-label='Residentes']");
      expect(residentesLink.exists()).toBe(true);
      expect(residentesLink.attributes("aria-current")).toBe("page");
      expect(residentesLink.text()).toContain("(Ativo)");
      expect(residentesLink.find(".rounded-r-full").exists()).toBe(true);
      expect(residentesLink.classes()).toContain("ring-1");

      expect(wrapper.find("a[aria-label='Dashboard']").exists()).toBe(true);
      expect(wrapper.find("button[aria-label='Escalas']").exists()).toBe(true);
      // Relatórios ganhou rota real (TASK-312), então vira link — não mais
      // button placeholder.
      expect(wrapper.find("a[aria-label='Relatórios']").exists()).toBe(true);
    });

    it("abre o flyout de Medicamentos ao clicar e mostra os submódulos", async () => {
      const { wrapper } = await mountSidebar("/dashboard");

      expect(wrapper.text()).not.toContain("Agenda de Medicamentos");

      const parent = wrapper.find("[data-test='nav-parent']");
      expect(parent.attributes("aria-label")).toBe("Medicamentos");
      expect(parent.attributes("aria-expanded")).toBe("false");

      await parent.trigger("click");
      await flushPromises();

      const opened = wrapper.find("[data-test='nav-parent']");
      expect(opened.attributes("aria-expanded")).toBe("true");
      // O id do submenu vem da CHAVE de tradução (`common.nav.medications`),
      // não do texto exibido — por isso continua "medications" em qualquer
      // idioma (TASK-600).
      expect(opened.attributes("aria-controls")).toBe("sidebar-submenu-medications");
      expect(wrapper.find("#sidebar-submenu-medications").exists()).toBe(true);

      const links = wrapper.findAll("a");
      const agendaLink = links.find((l) => l.text().includes("Agenda de Medicamentos"));
      expect(agendaLink?.attributes("href")).toBe("/medicamentos/agenda");
      expect(wrapper.text()).toContain("Visão Geral");
      expect(wrapper.text()).toContain("Farmácia");
    });

    it("fecha o flyout com Escape e devolve o foco ao gatilho", async () => {
      const { wrapper } = await mountSidebar("/dashboard");

      const parent = wrapper.find("[data-test='nav-parent']");
      await parent.trigger("click");
      await flushPromises();
      expect(wrapper.text()).toContain("Agenda de Medicamentos");

      document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
      await flushPromises();

      expect(wrapper.find("[data-test='nav-parent']").attributes("aria-expanded")).toBe(
        "false",
      );
      expect(wrapper.text()).not.toContain("Agenda de Medicamentos");
      expect(document.activeElement).toBe(
        wrapper.find("[data-test='nav-parent']").element,
      );
    });

    it("fecha o flyout ao clicar fora da sidebar", async () => {
      const { wrapper } = await mountSidebar("/dashboard");

      await wrapper.find("[data-test='nav-parent']").trigger("click");
      await flushPromises();
      expect(wrapper.text()).toContain("Agenda de Medicamentos");

      document.body.dispatchEvent(new MouseEvent("click", { bubbles: true }));
      await flushPromises();

      expect(wrapper.text()).not.toContain("Agenda de Medicamentos");
    });

    it("abre o flyout de Cadastros com sub-links do módulo admin", async () => {
      const { wrapper } = await mountSidebar("/dashboard");

      const cadastros = wrapper
        .findAll("[data-test='nav-parent']")
        .find((el) => el.attributes("aria-label") === "Cadastros")!;
      await cadastros.trigger("click");
      await flushPromises();

      const links = wrapper.findAll("a");
      expect(
        links.find((l) => l.text().includes("Funcionários"))?.attributes("href"),
      ).toBe("/funcionarios");
      expect(
        links.find((l) => l.text().includes("Usuários"))?.attributes("href"),
      ).toBe("/usuarios");

      document.body.dispatchEvent(new MouseEvent("click", { bubbles: true }));
      await flushPromises();
      expect(wrapper.text()).not.toContain("Funcionários");
    });

    it("exibe rodapé colapsado com emergência, avatar e logout acessíveis", async () => {
      const { wrapper } = await mountSidebar("/dashboard");

      const emergency = wrapper.find("button[aria-label='Emergência médica']");
      expect(emergency.exists()).toBe(true);
      expect(emergency.find(".emergency-pulse").exists() || emergency.classes().includes("emergency-pulse")).toBe(true);

      const logout = wrapper.find("button[aria-label='Sair']");
      expect(logout.exists()).toBe(true);

      const avatar = wrapper.find("[role='img'][aria-label='Ana Souza']");
      expect(avatar.exists()).toBe(true);
      expect(avatar.text()).toBe("AS");
    });
  });
});