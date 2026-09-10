import { describe, expect, it, beforeEach } from "vitest";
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
      { path: "/medicamentos/novo", name: "medication-new", component: { template: "<div />" } },
      { path: "/medicamentos/:id/editar", name: "medication-edit", component: { template: "<div />" } },
      { path: "/medicamentos/agendamento/novo", name: "medication-schedule-new", component: { template: "<div />" } },
      { path: "/medicamentos/agendamento/:residentId/:id/editar", name: "medication-schedule-edit", component: { template: "<div />" } },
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

  async function mountSidebar(routePath = "/dashboard") {
    const router = buildRouter();
    const wrapper = mount(AppSidebar, {
      global: { plugins: [router, pinia] },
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
});