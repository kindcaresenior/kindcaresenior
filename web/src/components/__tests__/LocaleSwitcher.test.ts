// Seletor de idioma do AppTopbar (TASK-600, Fase 1).
import { describe, expect, it, beforeEach } from "vitest";
import { nextTick } from "vue";
import { mount } from "@vue/test-utils";
import { createRouter, createMemoryHistory } from "vue-router";
import { createPinia, setActivePinia } from "pinia";
import AppTopbar from "../AppTopbar.vue";
import { setUser } from "@/shared/stores/auth";
import AppSidebar from "../AppSidebar.vue";
import { setTestLocale } from "@/test/i18n";

const stub = { template: "<div />" };

function buildRouter() {
  return createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: "/dashboard", name: "dashboard", component: stub },
      { path: "/reports", name: "reports", component: stub },
      { path: "/residentes", name: "resident-list", component: stub },
      { path: "/evolucoes", name: "daily-evolution", component: stub },
      { path: "/medicamentos", name: "medications-hub", component: stub },
      { path: "/medicamentos/agenda", name: "medications-schedule", component: stub },
      { path: "/medicamentos/farmacia", name: "medications-pharmacy", component: stub },
      { path: "/medicamentos/novo", name: "medication-new", component: stub },
      { path: "/medicamentos/:id/editar", name: "medication-edit", component: stub },
      { path: "/medicamentos/agendamento/novo", name: "medication-schedule-new", component: stub },
      { path: "/medicamentos/agendamento/:residentId/:id/editar", name: "medication-schedule-edit", component: stub },
      { path: "/nutrition", name: "nutrition", component: stub },
      { path: "/nutrition/dashboard", name: "nutrition-dashboard", component: stub },
      { path: "/instituicoes", name: "facilities", component: stub },
      { path: "/funcionarios", name: "funcionarios-list", component: stub },
      { path: "/usuarios", name: "users", component: stub },
      { path: "/sos", name: "emergency-sos", component: stub },
    ],
  });
}

async function mountTopbar(initialPath = "/residentes") {
  const router = buildRouter();
  await router.push(initialPath);
  await router.isReady();

  // O i18n já vem instalado pelo setup global dos testes (src/test/setup.ts),
  // sempre em PT-BR — por isso este arquivo não cria outra instância.
  const wrapper = mount(AppTopbar, { global: { plugins: [router] } });

  return wrapper;
}

describe("seletor de idioma (AppTopbar)", () => {
  beforeEach(() => {
    localStorage.clear();
    // Sidebar expandido: sem isso o componente abre colapsado e não renderiza
    // os rótulos de "Administração"/"EMERGÊNCIA".
    localStorage.setItem("sidebar-collapsed", "false");
  });

  it("traduz o breadcrumb conforme o idioma escolhido", async () => {
    const wrapper = await mountTopbar();

    expect(wrapper.text()).toContain("Residentes");
    expect(wrapper.text()).toContain("Listagem");

    await wrapper.find("[data-test='locale-select']").setValue("en");

    expect(wrapper.text()).toContain("Residents");
    expect(wrapper.text()).toContain("List");
  });

  it("mantém o valor do select sincronizado com o idioma ativo", async () => {
    const wrapper = await mountTopbar("/dashboard");
    const select = wrapper.find("[data-test='locale-select']");

    expect((select.element as HTMLSelectElement).value).toBe("pt-BR");

    await select.setValue("en");

    expect((select.element as HTMLSelectElement).value).toBe("en");
  });

  it("traduz os títulos das ações do topo", async () => {
    const wrapper = await mountTopbar();

    const titles = () =>
      wrapper.findAll("button").map((button) => button.attributes("title"));

    expect(titles()).toEqual(
      expect.arrayContaining(["Buscar", "Notificações", "Ajuda", "Modo Escuro"]),
    );

    await wrapper.find("[data-test='locale-select']").setValue("en");

    expect(titles()).toEqual(
      expect.arrayContaining(["Search", "Notifications", "Help", "Dark mode"]),
    );
  });

  it("oferece as opções de idioma suportadas", async () => {
    const wrapper = await mountTopbar();
    const options = wrapper
      .find("[data-test='locale-select']")
      .findAll("option")
      .map((option) => option.attributes("value"));

    expect(options).toEqual(["pt-BR", "en"]);
  });

  it("traduz a navegação do shell (sidebar) sem remontar o componente", async () => {
    const router = buildRouter();
    await router.push("/dashboard");
    await router.isReady();

    const pinia = createPinia();
    setActivePinia(pinia);
    // O botão de emergência só aparece para quem pode ver esses dados.
    setUser({ id: 1, name: "Ana", email: "a@test.com", facility_id: 1, status: "active", roles: ["caregiver"] });
    const wrapper = mount(AppSidebar, {
      global: { plugins: [router, pinia] },
    });

    expect(wrapper.text()).toContain("Residentes");
    expect(wrapper.text()).toContain("Administração");
    expect(wrapper.text()).toContain("EMERGÊNCIA");

    const before = wrapper.findAll("li").length;

    // Mesma troca que o seletor do topbar faz, agora na instância que o
    // setup global instalou.
    setTestLocale("en");
    await nextTick();

    expect(wrapper.text()).toContain("Residents");
    expect(wrapper.text()).toContain("Administration");
    expect(wrapper.text()).toContain("EMERGENCY");
    // Mesma quantidade de itens: é reatividade de texto, não remount.
    expect(wrapper.findAll("li").length).toBe(before);
  });
});
