import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { mount, flushPromises } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";

const getKitchenTrayLabels = vi.fn();

vi.mock("../api", () => ({
  getKitchenTrayLabels: (...args: unknown[]) => getKitchenTrayLabels(...args),
}));

import TrayLabelsPrinterModal from "../components/kitchen/TrayLabelsPrinterModal.vue";

const labels = [
  {
    room: "101",
    resident_name: "Maria Oliveira",
    meal_type: "lunch",
    diet_type: "soft",
    thickening_level: "level_3_honey",
    route: "oral",
    substitutions: ["Purê de batata"],
    allergies: ["Lactose", "Glúten"],
  },
];

function mountModal() {
  const pinia = createPinia();
  setActivePinia(pinia);
  return mount(TrayLabelsPrinterModal, {
    props: { open: false },
    global: { plugins: [pinia] },
  });
}

describe("TrayLabelsPrinterModal", () => {
  beforeEach(() => {
    getKitchenTrayLabels.mockReset();
    getKitchenTrayLabels.mockResolvedValue(labels);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("busca e renderiza as etiquetas quando o modal abre", async () => {
    const wrapper = mountModal();
    // Fechado: não busca nem renderiza.
    expect(getKitchenTrayLabels).not.toHaveBeenCalled();
    expect(wrapper.find("[data-test='tray-label-card']").exists()).toBe(false);

    await wrapper.setProps({ open: true });
    await flushPromises();

    expect(getKitchenTrayLabels).toHaveBeenCalledTimes(1);
    expect(getKitchenTrayLabels).toHaveBeenCalledWith(null);

    const card = wrapper.find("[data-test='tray-label-card']");
    expect(card.text()).toContain("Maria Oliveira");
    expect(card.text()).toContain("Quarto 101");

    // O `class` cai no overlay do AppModal (attr fallthrough) — é o alvo das
    // regras de `@media print` que anulam fundo/altura/scroll do modal.
    expect(wrapper.find("[data-test='tray-labels-modal']").classes()).toContain(
      "tray-print-modal",
    );
    expect(card.text()).toContain("Almoço");
    expect(card.text()).toContain("Mole");
    expect(card.text()).toContain("Nível 3 (mel)");
    expect(card.find("[data-test='tray-label-substitution']").text()).toBe(
      "Purê de batata",
    );
    const allergies = wrapper.findAll("[data-test='tray-label-allergy']");
    expect(allergies.map((a) => a.text())).toEqual(["Lactose", "Glúten"]);
  });

  it("imprime via window.print()", async () => {
    const printSpy = vi.spyOn(window, "print").mockImplementation(() => {});
    const wrapper = mountModal();
    await wrapper.setProps({ open: true });
    await flushPromises();

    await wrapper.find("[data-test='tray-labels-print']").trigger("click");
    expect(printSpy).toHaveBeenCalledTimes(1);
  });

  it("mostra 'sem alergias' e não exibe o bloco de substituições quando vazios", async () => {
    getKitchenTrayLabels.mockResolvedValue([
      { ...labels[0], substitutions: [], allergies: [] },
    ]);

    const wrapper = mountModal();
    await wrapper.setProps({ open: true });
    await flushPromises();

    expect(
      wrapper.find("[data-test='tray-label-no-allergies']").text(),
    ).toBe("Sem alergias");
    expect(wrapper.find("[data-test='tray-label-substitution']").exists()).toBe(
      false,
    );
  });

  it("exibe estado vazio quando não há etiquetas", async () => {
    getKitchenTrayLabels.mockResolvedValue([]);

    const wrapper = mountModal();
    await wrapper.setProps({ open: true });
    await flushPromises();

    expect(wrapper.find("[data-test='tray-labels-empty']").text()).toBe(
      "Nenhuma etiqueta para esta refeição.",
    );
    expect(wrapper.find("[data-test='tray-labels-print']").attributes("disabled")).toBeDefined();
  });

  it("exibe erro e permite tentar novamente", async () => {
    getKitchenTrayLabels
      .mockRejectedValueOnce(new Error("boom"))
      .mockResolvedValue(labels);

    const wrapper = mountModal();
    await wrapper.setProps({ open: true });
    await flushPromises();

    const error = wrapper.find("[data-test='tray-labels-error']");
    expect(error.exists()).toBe(true);
    expect(error.text()).toContain(
      "Não foi possível carregar as etiquetas de bandeja.",
    );

    await wrapper.find("[data-test='tray-labels-retry']").trigger("click");
    await flushPromises();

    expect(wrapper.find("[data-test='tray-labels-error']").exists()).toBe(false);
    expect(wrapper.find("[data-test='tray-label-card']").exists()).toBe(true);
  });
});
