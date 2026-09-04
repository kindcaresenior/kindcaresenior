import { describe, expect, it, beforeEach } from "vitest";
import { mount, flushPromises } from "@vue/test-utils";
import { createRouter, createWebHistory } from "vue-router";

import ScheduleCreateView from "../views/ScheduleCreateView.vue";

const createTestRouter = () =>
  createRouter({
    history: createWebHistory(),
    routes: [
      {
        path: "/medicamentos",
        name: "medications",
        component: { template: "<div>medications</div>" },
      },
    ],
  });

describe("ScheduleCreateView", () => {
  let router: ReturnType<typeof createTestRouter>;

  beforeEach(() => {
    router = createTestRouter();
  });

  async function mountView() {
    const wrapper = mount(ScheduleCreateView, {
      global: { plugins: [router] },
    });
    await router.isReady();
    return wrapper;
  }

  it("renderiza o formulário com as quatro seções", async () => {
    const wrapper = await mountView();

    expect(wrapper.find("[data-test='schedule-form']").exists()).toBe(true);
    expect(wrapper.find("[data-test='schedule-resident']").exists()).toBe(true);
    expect(wrapper.find("[data-test='schedule-medication']").exists()).toBe(
      true,
    );
    expect(wrapper.find("[data-test='schedule-dosage']").exists()).toBe(true);
    expect(wrapper.find("[data-test='schedule-route']").exists()).toBe(true);
    expect(wrapper.find("[data-test='schedule-frequency']").exists()).toBe(
      true,
    );
    expect(wrapper.find("[data-test='schedule-start']").exists()).toBe(true);
    expect(wrapper.find("[data-test='schedule-first-time']").exists()).toBe(
      true,
    );
    expect(wrapper.find("[data-test='schedule-notes']").exists()).toBe(true);
    expect(wrapper.find("[data-test='btn-submit-schedule']").exists()).toBe(
      true,
    );
    expect(wrapper.text()).toContain("1. Identificação");
    expect(wrapper.text()).toContain("2. Prescrição Técnica");
    expect(wrapper.text()).toContain("3. Agendamento");
    expect(wrapper.text()).toContain("4. Observações Especiais");
  });

  it("alterna para 'Período Determinado' e exibe a duração do tratamento", async () => {
    const wrapper = await mountView();

    expect(wrapper.find("[data-test='duration-row']").exists()).toBe(false);

    await wrapper.find("[data-test='btn-period']").trigger("click");

    expect(wrapper.find("[data-test='duration-row']").exists()).toBe(true);
    expect(wrapper.find("[data-test='btn-other-date']").exists()).toBe(true);
  });

  it("alterna de volta para 'Uso Contínuo' e oculta a duração", async () => {
    const wrapper = await mountView();

    await wrapper.find("[data-test='btn-period']").trigger("click");
    expect(wrapper.find("[data-test='duration-row']").exists()).toBe(true);

    await wrapper.find("[data-test='btn-continuous']").trigger("click");
    expect(wrapper.find("[data-test='duration-row']").exists()).toBe(false);
  });

  it("cancela e navega de volta para /medicamentos", async () => {
    const wrapper = await mountView();

    await wrapper.find("[data-test='btn-cancel']").trigger("click");
    await flushPromises();

    expect(router.currentRoute.value.name).toBe("medications");
  });

  it("submete o formulário e navega de volta para /medicamentos", async () => {
    const wrapper = await mountView();

    await wrapper.find("[data-test='schedule-form']").trigger("submit");
    await flushPromises();

    expect(router.currentRoute.value.name).toBe("medications");
  });
});
