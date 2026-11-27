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
      { path: "/evolucoes", name: "daily-evolution", component: { template: "<div />" } },
      { path: "/medicamentos", name: "medications-hub", component: { template: "<div />" } },
      { path: "/medicamentos/agenda", name: "medications-schedule", component: { template: "<div />" } },
      { path: "/medicamentos/farmacia", name: "medications-pharmacy", component: { template: "<div />" } },
      { path: "/medicamentos/locais-armazenamento", name: "storage-locations", component: { template: "<div />" } },
      { path: "/medicamentos/novo", name: "medication-new", component: { template: "<div />" } },
      { path: "/medicamentos/:id/editar", name: "medication-edit", component: { template: "<div />" } },
      { path: "/medicamentos/agendamento/novo", name: "medication-schedule-new", component: { template: "<div />" } },
      { path: "/medicamentos/agendamento/:residentId/:id/editar", name: "medication-schedule-edit", component: { template: "<div />" } },
      { path: "/nutrition", name: "nutrition", component: { template: "<div />" } },
      { path: "/nutrition/dashboard", name: "nutrition-dashboard", component: { template: "<div />" } },
      { path: "/nutrition/kitchen", name: "nutrition-kitchen-map", component: { template: "<div />" } },
      { path: "/nutrition/clinical/residents/1/prescriptions/new", name: "nutrition-prescription-create", component: { template: "<div />" } },
      { path: "/reports", name: "reports", component: { template: "<div />" } },
      { path: "/escalas", name: "staff-schedule-list", component: { template: "<div />" } },
      { path: "/escalas/:userId", name: "staff-schedule", component: { template: "<div />" } },
      { path: "/sos", name: "emergency-sos", component: { template: "<div />" } },
      { path: "/sos/contatos", name: "emergency-contacts", component: { template: "<div />" } },
      { path: "/sos/plantoes", name: "on-call-list", component: { template: "<div />" } },
      { path: "/alas", name: "wings", component: { template: "<div />" } },
      { path: "/alas/nova", name: "wings-new", component: { template: "<div />" } },
      { path: "/alas/:id/editar", name: "wings-edit", component: { template: "<div />" } },
      { path: "/instituicoes", name: "facilities", component: { template: "<div />" } },
      { path: "/funcionarios", name: "funcionarios-list", component: { template: "<div />" } },
      { path: "/usuarios", name: "users", component: { template: "<div />" } },
      { path: "/configuracoes", name: "settings", component: { template: "<div />" } },
      { path: "/login", name: "login", component: { template: "<div />" } },
    ],
  });
}

describe("AppSidebar", () => {
  let pinia: ReturnType<typeof createPinia>;
  // Mantido no escopo do describe para que `afterEach` desmonte o componente
  // antes de limpar o `body` — os tooltips/flyouts são teleportados para o
  // `body`, e apagar o DOM com o componente montado gera erros de patch.
  let mounted: ReturnType<typeof mount> | null = null;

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
    mounted?.unmount();
    mounted = null;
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
    mounted = wrapper;
    await router.isReady();
    await router.push(routePath);
    await flushPromises();
    return { wrapper, router };
  }

  it("mostra Relatórios para cuidador", async () => {
    setUser({ id: 3, name: "Cuidador", email: "c@test.com", facility_id: 1, status: "active", roles: ["caregiver"] });
    const { wrapper } = await mountSidebar();
    expect(wrapper.find("a[href='/reports']").exists()).toBe(true);
  });

  it.each(["caregiver", "kitchen"])("mostra o link de Nutrição para %s", async (role) => {
    setUser({ id: 3, name: "Ana", email: "a@test.com", facility_id: 1, status: "active", roles: [role] });
    const { wrapper } = await mountSidebar();
    expect(wrapper.get("a[href='/nutrition']").text()).toContain("Nutrição");
  });

  it.each(["familiar", "doctor"])("oculta Nutrição para %s", async (role) => {
    setUser({ id: 3, name: "Ana", email: "a@test.com", facility_id: 1, status: "active", roles: [role] });
    const { wrapper } = await mountSidebar();
    expect(wrapper.find("a[href='/nutrition']").exists()).toBe(false);
  });

  it.each(["/nutrition/kitchen", "/nutrition/clinical/residents/1/prescriptions/new"])("destaca Nutrição em %s", async (path) => {
    const { wrapper } = await mountSidebar(path);
    expect(wrapper.get("a[href='/nutrition']").classes()).toContain("bg-primary");
  });

  // Tooltip e flyout são renderizados via `<Teleport to="body">` (para
  // escapar do `overflow-y-auto` do `#sidebar-menu`), portanto não fazem
  // parte da árvore do `wrapper`.
  function teleported<T extends HTMLElement>(selector: string): T | null {
    return document.body.querySelector<T>(selector);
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
    expect(links.find((l) => l.text().includes("Alas"))?.attributes("href")).toBe("/alas");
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
        expect.arrayContaining(["flex-1", "min-h-0", "overflow-y-auto", "scrollbar-thin"]),
      );
      // `overflow-x-visible` com `overflow-y-auto` é computado como `auto`
      // pelo CSS — mantê-lo só criava a barra horizontal. Tooltips e flyouts
      // agora são teleportados, então não dependem mais dele.
      expect(collapsedMenu.classes()).not.toContain("overflow-x-visible");

      await wrapper.find("[data-test='sidebar-toggle']").trigger("click");
      await flushPromises();

      const expandedMenu = wrapper.find("#sidebar-menu");
      // Modo expandido intocado (o submenu é inline, sem o padrão de
      // clipping do trilho colapsado).
      expect(expandedMenu.classes()).toEqual(
        expect.arrayContaining(["flex-1", "overflow-y-auto", "scrollbar-thin"]),
      );
    });

    it("centraliza o trilho sem cortar o topo quando a janela é baixa", async () => {
      const { wrapper } = await mountSidebar("/dashboard");

      const collapsible = wrapper.find("#sidebar-menu > div");
      expect(collapsible.classes()).toContain("min-h-full");
      // `justify-center` cortava o primeiro item em janelas baixas; `my-auto`
      // no grupo interno centraliza quando sobra espaço e resolve para 0
      // quando o conteúdo excede a altura (mantendo o topo alcançável).
      expect(collapsible.classes()).not.toContain("justify-center");
      expect(collapsible.find(":scope > div").classes()).toContain("my-auto");
    });

    it("não corta o indicador do item ativo (sem offset negativo)", async () => {
      const { wrapper } = await mountSidebar("/residentes");

      const indicator = wrapper.find("a[aria-label='Residentes'] .rounded-r-full");
      expect(indicator.exists()).toBe(true);
      expect(indicator.classes()).toContain("left-0");
      expect(indicator.classes()).not.toContain("-left-2.5");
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
      expect(residentesLink.find(".rounded-r-full").exists()).toBe(true);
      expect(residentesLink.classes()).toContain("ring-1");

      // O sufixo "(Ativo)" passou a viver no tooltip teleportado.
      await residentesLink.trigger("mouseenter");
      await flushPromises();
      expect(teleported("[data-test='nav-tooltip']")?.textContent).toContain("(Ativo)");

      expect(wrapper.find("a[aria-label='Dashboard']").exists()).toBe(true);
      // Escalas ganhou a lista de profissionais, então também é link.
      expect(wrapper.find("a[aria-label='Escalas']").exists()).toBe(true);
      expect(wrapper.find("button[aria-label='Escalas']").exists()).toBe(false);
      // Relatórios ganhou rota real (TASK-312), então vira link — não mais
      // button placeholder.
      expect(wrapper.find("a[aria-label='Relatórios']").exists()).toBe(true);
    });

    function triggerByLabel(wrapper: ReturnType<typeof mount>, ariaLabel: string) {
      return wrapper
        .findAll("[data-test='nav-parent']")
        .find((el) => el.attributes("aria-label") === ariaLabel)!;
    }

    function flyout(): HTMLElement | null {
      return teleported<HTMLElement>("[data-test='nav-flyout']");
    }

    function tooltip(): HTMLElement | null {
      return teleported<HTMLElement>("[data-test='nav-tooltip']");
    }

    function flyoutLink(href: string): HTMLAnchorElement | undefined {
      return Array.from(flyout()?.querySelectorAll<HTMLAnchorElement>("a") ?? []).find(
        (a) => a.getAttribute("href") === href,
      );
    }

    it("mostra o tooltip completo no hover e o esconde no mouseleave", async () => {
      const { wrapper } = await mountSidebar("/dashboard");

      expect(tooltip()).toBeNull();

      await wrapper.find("a[aria-label='Dashboard']").trigger("mouseenter");
      await flushPromises();

      const shown = tooltip();
      expect(shown).not.toBeNull();
      expect(shown!.textContent).toContain("Dashboard");
      expect(shown!.getAttribute("aria-hidden")).toBe("true");
      // Posicionamento fora do contêiner de rolagem: `fixed` + teleportado.
      expect(shown!.className).toContain("fixed");
      expect(shown!.style.position === "" || shown!.style.position === "fixed").toBe(true);

      await wrapper.find("a[aria-label='Dashboard']").trigger("mouseleave");
      await flushPromises();
      expect(tooltip()).toBeNull();
    });

    it("mostra a contagem de submódulos no tooltip do item com filhos", async () => {
      const { wrapper } = await mountSidebar("/dashboard");

      await triggerByLabel(wrapper, "Medicamentos").trigger("mouseenter");
      await flushPromises();

      expect(tooltip()?.textContent).toContain("Medicamentos");
      expect(tooltip()?.textContent).toContain("4 submódulos");
    });

    it("mostra o tooltip ao receber foco por teclado e esconde no blur", async () => {
      const { wrapper } = await mountSidebar("/dashboard");

      const dashboard = wrapper.find("a[aria-label='Dashboard']");
      const dashboardEl = dashboard.element as HTMLElement;
      dashboardEl.focus();
      await flushPromises();

      expect(document.activeElement).toBe(dashboardEl);
      expect(tooltip()?.textContent).toContain("Dashboard");

      dashboardEl.blur();
      await flushPromises();
      expect(tooltip()).toBeNull();
    });

    it("esconde o tooltip com Escape", async () => {
      const { wrapper } = await mountSidebar("/dashboard");

      await wrapper.find("a[aria-label='Dashboard']").trigger("mouseenter");
      await flushPromises();
      expect(tooltip()).not.toBeNull();

      document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
      await flushPromises();
      expect(tooltip()).toBeNull();
    });

    it("abre o flyout de Medicamentos ao clicar e mostra os submódulos", async () => {
      const { wrapper } = await mountSidebar("/dashboard");

      expect(flyout()).toBeNull();

      const parent = triggerByLabel(wrapper, "Medicamentos");
      expect(parent.attributes("aria-label")).toBe("Medicamentos");
      expect(parent.attributes("aria-expanded")).toBe("false");

      await parent.trigger("click");
      await flushPromises();

      const opened = triggerByLabel(wrapper, "Medicamentos");
      expect(opened.attributes("aria-expanded")).toBe("true");
      // O id do submenu vem da CHAVE de tradução (`common.nav.medications`),
      // não do texto exibido — por isso continua "medications" em qualquer
      // idioma (TASK-600).
      expect(opened.attributes("aria-controls")).toBe("sidebar-submenu-medications");

      const panel = flyout();
      expect(panel).not.toBeNull();
      expect(panel!.id).toBe("sidebar-submenu-medications");
      expect(panel!.getAttribute("role")).toBe("menu");
      expect(panel!.className).toContain("fixed");
      // O painel fica fora do `#sidebar-menu` (teleportado para o `body`),
      // que é justamente o que evita o corte horizontal.
      expect(wrapper.find("#sidebar-submenu-medications").exists()).toBe(false);
      expect(panel!.closest("#sidebar-menu")).toBeNull();

      expect(flyoutLink("/medicamentos/agenda")?.textContent).toContain(
        "Agenda de Medicamentos",
      );
      expect(flyoutLink("/medicamentos")?.textContent).toContain("Visão Geral");
      expect(flyoutLink("/medicamentos/farmacia")?.textContent).toContain("Farmácia");
    });

    it("não mostra o tooltip enquanto o flyout está aberto", async () => {
      const { wrapper } = await mountSidebar("/dashboard");

      const parent = triggerByLabel(wrapper, "Medicamentos");
      await parent.trigger("mouseenter");
      await flushPromises();
      expect(tooltip()).not.toBeNull();

      await parent.trigger("click");
      await flushPromises();
      expect(flyout()).not.toBeNull();
      expect(tooltip()).toBeNull();
    });

    it("fecha o flyout com Escape e devolve o foco ao gatilho", async () => {
      const { wrapper } = await mountSidebar("/dashboard");

      const parent = triggerByLabel(wrapper, "Medicamentos");
      await parent.trigger("click");
      await flushPromises();
      expect(flyout()).not.toBeNull();

      document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
      await flushPromises();

      expect(triggerByLabel(wrapper, "Medicamentos").attributes("aria-expanded")).toBe(
        "false",
      );
      expect(flyout()).toBeNull();
      expect(document.activeElement).toBe(parent.element);
    });

    it("fecha o flyout ao clicar fora da sidebar", async () => {
      const { wrapper } = await mountSidebar("/dashboard");

      await triggerByLabel(wrapper, "Medicamentos").trigger("click");
      await flushPromises();
      expect(flyout()).not.toBeNull();

      document.body.dispatchEvent(new MouseEvent("click", { bubbles: true }));
      await flushPromises();

      expect(flyout()).toBeNull();
    });

    it("mantém o flyout aberto ao clicar dentro do painel", async () => {
      const { wrapper } = await mountSidebar("/dashboard");

      await triggerByLabel(wrapper, "Medicamentos").trigger("click");
      await flushPromises();
      expect(flyout()).not.toBeNull();

      flyout()!.dispatchEvent(new MouseEvent("click", { bubbles: true }));
      await flushPromises();

      expect(flyout()).not.toBeNull();
    });

    it("fecha o flyout ao rolar o menu lateral", async () => {
      const { wrapper } = await mountSidebar("/dashboard");

      await triggerByLabel(wrapper, "Medicamentos").trigger("click");
      await flushPromises();
      expect(flyout()).not.toBeNull();

      wrapper.find("#sidebar-menu").element.dispatchEvent(new Event("scroll"));
      await flushPromises();

      expect(flyout()).toBeNull();
    });

    it("fecha o flyout ao redimensionar a janela", async () => {
      const { wrapper } = await mountSidebar("/dashboard");

      await triggerByLabel(wrapper, "Medicamentos").trigger("click");
      await flushPromises();
      expect(flyout()).not.toBeNull();

      window.dispatchEvent(new Event("resize"));
      await flushPromises();

      expect(flyout()).toBeNull();
    });

    it("fecha o flyout ao trocar de rota", async () => {
      const { wrapper, router } = await mountSidebar("/dashboard");

      await triggerByLabel(wrapper, "Medicamentos").trigger("click");
      await flushPromises();
      expect(flyout()).not.toBeNull();

      await router.push("/residentes");
      await flushPromises();

      expect(flyout()).toBeNull();
    });

    it("fecha o flyout ao expandir a sidebar", async () => {
      const { wrapper } = await mountSidebar("/dashboard");

      await triggerByLabel(wrapper, "Medicamentos").trigger("click");
      await flushPromises();
      expect(flyout()).not.toBeNull();

      await wrapper.find("[data-test='sidebar-toggle']").trigger("click");
      await flushPromises();

      expect(wrapper.classes()).toContain("w-64");
      expect(flyout()).toBeNull();
    });

    it("abre o flyout de Cadastros com sub-links do módulo admin", async () => {
      const { wrapper } = await mountSidebar("/dashboard");

      await triggerByLabel(wrapper, "Cadastros").trigger("click");
      await flushPromises();

      expect(flyout()?.id).toBe("sidebar-submenu-records");
      expect(flyoutLink("/funcionarios")?.textContent).toContain("Funcionários");
      expect(flyoutLink("/usuarios")?.textContent).toContain("Usuários");

      document.body.dispatchEvent(new MouseEvent("click", { bubbles: true }));
      await flushPromises();
      expect(flyout()).toBeNull();
    });

    it("exibe rodapé colapsado com emergência, avatar e logout acessíveis", async () => {
      const { wrapper } = await mountSidebar("/dashboard");

      const emergency = wrapper.find("a[aria-label='Emergência médica']");
      expect(emergency.exists()).toBe(true);
      expect(emergency.find(".emergency-pulse").exists() || emergency.classes().includes("emergency-pulse")).toBe(true);

      const logout = wrapper.find("button[aria-label='Sair']");
      expect(logout.exists()).toBe(true);

      const avatar = wrapper.find("[role='img'][aria-label='Ana Souza']");
      expect(avatar.exists()).toBe(true);
      expect(avatar.text()).toBe("AS");
    });
  });

  describe("botão de emergência", () => {
    const asRole = (role: string) =>
      setUser({ id: 2, name: "Pessoa", email: "p@test.com", facility_id: 1, status: "active", roles: [role] });

    describe.each(["true", "false"])("com sidebar-collapsed=%s", (collapsed) => {
      beforeEach(() => localStorage.setItem("sidebar-collapsed", collapsed));

      it.each(["admin", "head_nurse", "nurse", "caregiver", "doctor"])("abre /sos para %s", async (role) => {
        asRole(role);
        const { wrapper } = await mountSidebar();

        expect(wrapper.find("[data-test='sidebar-sos']").attributes("href")).toBe("/sos");
      });

      it.each(["nutritionist", "kitchen", "familiar"])("fica oculto para %s", async (role) => {
        asRole(role);
        const { wrapper } = await mountSidebar();

        expect(wrapper.find("[data-test='sidebar-sos']").exists()).toBe(false);
      });
    });
  });

  describe("subitem Contatos de emergência em Cadastros", () => {
    const link = (wrapper: ReturnType<typeof mount>) => wrapper.find("a[href='/sos/contatos']");
    const asRole = (role: string) =>
      setUser({ id: 2, name: "Pessoa", email: "p@test.com", facility_id: 1, status: "active", roles: [role] });

    async function openRecords(routePath = "/dashboard") {
      const { wrapper } = await mountSidebar(routePath);
      await cadastrosParent(wrapper).trigger("click");
      await flushPromises();
      return wrapper;
    }

    it("fica dentro do grupo, e não no primeiro nível do menu", async () => {
      const { wrapper } = await mountSidebar();

      expect(link(wrapper).exists()).toBe(false);

      await cadastrosParent(wrapper).trigger("click");
      await flushPromises();

      expect(wrapper.find("#sidebar-submenu-records a[href='/sos/contatos']").exists()).toBe(true);
    });

    it.each(["admin", "head_nurse", "nurse", "caregiver", "doctor"])("aparece para %s", async (role) => {
      asRole(role);

      expect(link(await openRecords()).text()).toContain("Contatos de emergência");
    });

    it.each(["head_nurse", "nurse", "caregiver", "doctor"])("%s não vê Funcionários nem Usuários", async (role) => {
      asRole(role);
      const wrapper = await openRecords();

      expect(wrapper.find("a[href='/funcionarios']").exists()).toBe(false);
      expect(wrapper.find("a[href='/usuarios']").exists()).toBe(false);
    });

    // A rota /instituicoes é só de admin: o item não pode levar outro papel
    // a um redirecionamento silencioso.
    it.each(["head_nurse", "nurse", "caregiver", "doctor"])("%s não vê Instituição", async (role) => {
      asRole(role);
      const { wrapper } = await mountSidebar();

      expect(wrapper.find("a[href='/instituicoes']").exists()).toBe(false);
    });

    it("admin vê Instituição", async () => {
      const { wrapper } = await mountSidebar();

      expect(wrapper.find("a[href='/instituicoes']").exists()).toBe(true);
    });

    it.each([
      [["admin"], true],
      [["head_nurse", "nurse"], true],
      [["nurse"], true],
      [["caregiver"], false],
      [["doctor"], false],
    ])("Alas em Cadastros para %j: %s", async (roles, visible) => {
      setUser({ id: 2, name: "Pessoa", email: "p@test.com", facility_id: 1, status: "active", roles });
      const wrapper = await openRecords();

      expect(wrapper.find("a[href='/alas']").exists()).toBe(visible);
    });

    it.each([
      [["admin"], true],
      [["nurse"], true],
      [["caregiver"], true],
      [["kitchen"], true],
    ])("item Configurações para %j: %s", async (roles, visible) => {
      setUser({ id: 2, name: "Pessoa", email: "p@test.com", facility_id: 1, status: "active", roles });
      const { wrapper } = await mountSidebar();

      expect(wrapper.find("a[href='/configuracoes']").exists()).toBe(visible);
    });

    it.each(["nutritionist", "kitchen", "familiar"])("oculta o grupo Cadastros vazio para %s", async (role) => {
      asRole(role);
      const { wrapper } = await mountSidebar();

      expect(wrapper.text()).not.toContain("Cadastros");
    });

    it("continua destacado na lista de plantão", async () => {
      const wrapper = await openRecords("/sos/plantoes");

      expect(cadastrosParent(wrapper).classes()).toContain("text-primary");
      expect(link(wrapper).classes()).toContain("bg-primary/5");
    });

    it("aparece destacado no flyout do menu recolhido", async () => {
      localStorage.setItem("sidebar-collapsed", "true");
      const { wrapper } = await mountSidebar("/sos/plantoes");
      const parent = wrapper.find("[data-test='nav-parent'][aria-label='Cadastros']");

      expect(parent.classes()).toContain("ring-1");

      await parent.trigger("click");
      await flushPromises();

      const flyoutLink = document.querySelector("[data-test='nav-flyout'] a[href='/sos/contatos']");
      expect(flyoutLink?.classList.contains("bg-primary/5")).toBe(true);
    });
  });

  describe("item Escalas", () => {
    // Os rótulos acessíveis (`aria-label`) existem no trilho (modo colapsado).
    beforeEach(() => localStorage.setItem("sidebar-collapsed", "true"));

    const scalesLink = (wrapper: ReturnType<typeof mount>) => wrapper.find("a[aria-label='Escalas']");

    it("abre a lista de profissionais", async () => {
      const { wrapper, router } = await mountSidebar();

      expect(scalesLink(wrapper).attributes("href")).toBe("/escalas");

      await scalesLink(wrapper).trigger("click");
      await flushPromises();

      expect(router.currentRoute.value.name).toBe("staff-schedule-list");
    });

    it("aparece para o enfermeiro", async () => {
      setUser({ id: 2, name: "Enf", email: "e@test.com", facility_id: 1, status: "active", roles: ["nurse"] });
      const { wrapper } = await mountSidebar();

      expect(scalesLink(wrapper).exists()).toBe(true);
    });

    it.each(["caregiver", "nutritionist", "kitchen", "familiar"])("fica oculto para %s", async (role) => {
      setUser({ id: 3, name: "Outro", email: "o@test.com", facility_id: 1, status: "active", roles: [role] });
      const { wrapper } = await mountSidebar();

      expect(scalesLink(wrapper).exists()).toBe(false);
      expect(wrapper.find("button[aria-label='Escalas']").exists()).toBe(false);
    });

    it("fica destacado na lista e dentro da grade de um funcionário", async () => {
      const onList = await mountSidebar("/escalas");
      expect(scalesLink(onList.wrapper).attributes("aria-current")).toBe("page");
      onList.wrapper.unmount();
      mounted = null;

      // Na grade a rota do link (/escalas) não é a atual, então o destaque vem do
      // estado do item (anel + indicador), não do `aria-current` do RouterLink.
      const onGrid = await mountSidebar("/escalas/7");
      const gridLink = scalesLink(onGrid.wrapper);
      expect(gridLink.classes()).toContain("ring-1");
      expect(gridLink.find(".rounded-r-full").exists()).toBe(true);
    });

    it("não fica destacado em outras páginas", async () => {
      const { wrapper } = await mountSidebar("/residentes");

      expect(scalesLink(wrapper).attributes("aria-current")).toBeUndefined();
      expect(scalesLink(wrapper).classes()).not.toContain("ring-1");
    });
  });
  describe("Evoluções (TASK-719)", () => {
    const link = (wrapper: Awaited<ReturnType<typeof mountSidebar>>["wrapper"]) =>
      wrapper.find("a[href='/evolucoes']");

    it.each(["admin", "nurse", "head_nurse", "caregiver"])("aparece para %s", async (role) => {
      setUser({ id: 3, name: "Outro", email: "o@test.com", facility_id: 1, status: "active", roles: role === "head_nurse" ? ["head_nurse", "nurse"] : [role] });
      const { wrapper } = await mountSidebar();
      expect(link(wrapper).exists()).toBe(true);
    });

    it.each(["nutritionist", "kitchen", "familiar", "doctor"])("fica oculto para %s", async (role) => {
      setUser({ id: 3, name: "Outro", email: "o@test.com", facility_id: 1, status: "active", roles: [role] });
      const { wrapper } = await mountSidebar();
      expect(link(wrapper).exists()).toBe(false);
    });

    it("vem logo depois de Residentes", async () => {
      const { wrapper } = await mountSidebar();
      const hrefs = wrapper.findAll("a").map((a) => a.attributes("href"));
      expect(hrefs.indexOf("/evolucoes")).toBe(hrefs.indexOf("/residentes") + 1);
    });
  });
});
