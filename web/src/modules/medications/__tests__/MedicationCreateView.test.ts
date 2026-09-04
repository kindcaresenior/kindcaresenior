import { describe, expect, it, vi, beforeEach } from "vitest";
import { mount, flushPromises } from "@vue/test-utils";
import { createRouter, createWebHistory } from "vue-router";

const createMedication = vi.fn();

vi.mock("../api", () => ({
  createMedication: (...args: unknown[]) => createMedication(...args),
}));

import MedicationCreateView from "../views/MedicationCreateView.vue";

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

describe("MedicationCreateView", () => {
  let router: ReturnType<typeof createTestRouter>;

  beforeEach(() => {
    router = createTestRouter();
    createMedication.mockReset();
    createMedication.mockResolvedValue({ id: 1 });
  });

  async function mountView() {
    const wrapper = mount(MedicationCreateView, {
      global: { plugins: [router] },
    });
    await router.isReady();
    return wrapper;
  }

  it("renderiza o formulário com os campos esperados", async () => {
    const wrapper = await mountView();

    expect(wrapper.find("[data-test='medication-form']").exists()).toBe(true);
    expect(wrapper.find("[data-test='medication-name']").exists()).toBe(true);
    expect(
      wrapper.find("[data-test='medication-active-ingredient']").exists(),
    ).toBe(true);
    expect(wrapper.find("[data-test='medication-pharma-form']").exists()).toBe(
      true,
    );
    expect(wrapper.find("[data-test='medication-stock']").exists()).toBe(true);
    expect(wrapper.find("[data-test='medication-stock-unit']").exists()).toBe(
      true,
    );
    expect(wrapper.find("[data-test='medication-min-stock']").exists()).toBe(
      true,
    );
    expect(wrapper.find("[data-test='medication-active-toggle']").exists()).toBe(
      true,
    );
    expect(wrapper.find("[data-test='btn-submit-medication']").exists()).toBe(
      true,
    );
  });

  it("submete o formulário chamando createMedication com o payload correto e navega para /medicamentos", async () => {
    const wrapper = await mountView();

    await wrapper
      .find("[data-test='medication-name']")
      .setValue("Losartana Potássica 50mg");
    await wrapper
      .find("[data-test='medication-active-ingredient']")
      .setValue("Losartana potássica");
    await wrapper.find("[data-test='medication-pharma-form']").setValue("oral");
    await wrapper.find("[data-test='medication-dosage']").setValue("50 mg / comp");
    await wrapper.find("[data-test='medication-stock']").setValue(100);
    await wrapper.find("[data-test='medication-stock-unit']").setValue("box");
    await wrapper.find("[data-test='medication-min-stock']").setValue(10);
    await wrapper.find("[data-test='medication-storage']").setValue("ambient");
    await wrapper
      .find("[data-test='medication-prescription-type']")
      .setValue("special_control");
    await wrapper
      .find("[data-test='medication-instructions']")
      .setValue("Administrar com alimentos.");

    await wrapper.find("[data-test='medication-form']").trigger("submit");
    await flushPromises();

    expect(createMedication).toHaveBeenCalledWith({
      name: "Losartana Potássica 50mg",
      active_ingredient: "Losartana potássica",
      form: "oral",
      dosage: "50 mg / comp",
      stock_quantity: 100,
      stock_unit: "box",
      minimum_stock_threshold: 10,
      storage_conditions: "ambient",
      prescription_type: "special_control",
      instructions: "Administrar com alimentos.",
      status: "active",
    });
    expect(router.currentRoute.value.name).toBe("medications");
  });

  it("envia o valor canônico da forma farmacêutica (injetável -> injectable)", async () => {
    const wrapper = await mountView();

    await wrapper
      .find("[data-test='medication-name']")
      .setValue("Dipirona Injetável");
    await wrapper
      .find("[data-test='medication-pharma-form']")
      .setValue("injectable");
    await wrapper.find("[data-test='medication-form']").trigger("submit");
    await flushPromises();

    expect(createMedication).toHaveBeenCalledWith(
      expect.objectContaining({ form: "injectable", status: "active" }),
    );
  });

  it("exibe erro quando o cadastro falha e não navega", async () => {
    createMedication.mockRejectedValue(new Error("fail"));
    const wrapper = await mountView();

    await wrapper
      .find("[data-test='medication-name']")
      .setValue("Losartana 50mg");
    await wrapper.find("[data-test='medication-form']").trigger("submit");
    await flushPromises();

    expect(wrapper.find("[data-test='form-error']").exists()).toBe(true);
    expect(createMedication).toHaveBeenCalled();
  });

  it("cancela e navega de volta para /medicamentos", async () => {
    const wrapper = await mountView();

    await wrapper.find("[data-test='btn-cancel']").trigger("click");
    await flushPromises();

    expect(router.currentRoute.value.name).toBe("medications");
  });
});
