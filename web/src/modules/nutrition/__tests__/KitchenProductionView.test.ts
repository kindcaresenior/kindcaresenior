import { describe, expect, it, vi, beforeEach } from "vitest";
import { mount, flushPromises } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";

const getKitchenProductionSummary = vi.fn();
const getKitchenExceptions = vi.fn();
const getKitchenTrayLabels = vi.fn();

vi.mock("../api", () => ({
  getKitchenProductionSummary: (...args: unknown[]) =>
    getKitchenProductionSummary(...args),
  getKitchenExceptions: (...args: unknown[]) => getKitchenExceptions(...args),
  getKitchenTrayLabels: (...args: unknown[]) => getKitchenTrayLabels(...args),
}));

import KitchenProductionView from "../views/KitchenProductionView.vue";

const summary = {
  meal_type: null,
  total_meals: 42,
  by_diet_type: { general: 20, soft: 12, pureed: 10 },
  by_thickening_level: { none: 30, level_2: 12 },
  by_route: { oral: 38, enteral_tube: 4 },
  groups: [
    {
      diet_type: "general",
      thickening_level: "none",
      route: "oral",
      meals_count: 20,
    },
    {
      diet_type: "pureed",
      thickening_level: "level_2",
      route: "enteral_tube",
      meals_count: 4,
    },
  ],
};

// Inclui campos clínicos "extras" de propósito: o backend não os envia, mas o
// teste garante que, se vierem, a tela NÃO os renderiza (sem dado sensível).
const exceptions = [
  {
    resident_id: 7,
    resident_name: "Maria Oliveira",
    room: "101",
    diet_type: "soft",
    thickening_level: "level_3_honey",
    route: "oral",
    weight_kg: 70,
    bmi: 22.5,
    diagnosis: "SENSITIVE-DIAGNOSIS",
    exceptions: [
      {
        meal_type: "lunch",
        item_description: "Purê de batata",
        is_substitution: true,
        preparation_notes: "sem sal",
        caregiver_instructions: "oferecer devagar",
      },
      {
        meal_type: "dinner",
        // Item sem substituição (o backend envia `item_description` junto de
        // `preparation_notes`) — não pode virar "Substituir por: ...".
        item_description: "Ovos mexidos",
        is_substitution: false,
        preparation_notes: null,
        caregiver_instructions: null,
      },
    ],
  },
];

function mountView() {
  const pinia = createPinia();
  setActivePinia(pinia);
  return mount(KitchenProductionView, {
    global: { plugins: [pinia] },
  });
}

describe("KitchenProductionView", () => {
  beforeEach(() => {
    getKitchenProductionSummary.mockReset();
    getKitchenExceptions.mockReset();
    getKitchenTrayLabels.mockReset();
    getKitchenProductionSummary.mockResolvedValue(summary);
    getKitchenExceptions.mockResolvedValue(exceptions);
    getKitchenTrayLabels.mockResolvedValue([]);
  });

  it("renderiza o consolidado (total, quebras e lotes) na aba padrão", async () => {
    const wrapper = mountView();
    await flushPromises();

    expect(wrapper.find("[data-test='kitchen-total-meals']").text()).toContain("42");

    const byDiet = wrapper.find("[data-test='kitchen-by-diet']");
    expect(byDiet.text()).toContain("Normal");
    expect(byDiet.text()).toContain("20");

    expect(wrapper.find("[data-test='kitchen-by-thickening']").text()).toContain(
      "Nível 2",
    );
    expect(wrapper.find("[data-test='kitchen-by-route']").text()).toContain(
      "Sonda enteral",
    );

    const rows = wrapper.findAll("[data-test='kitchen-group-row']");
    expect(rows).toHaveLength(2);
    expect(rows[0].text()).toContain("20 refeições");
  });

  it("mostra o mapa de substituições por leito na aba de exceções, sem dado clínico", async () => {
    const wrapper = mountView();
    await flushPromises();

    await wrapper.find("[data-test='kitchen-tab-exceptions']").trigger("click");

    const card = wrapper.find("[data-test='kitchen-exception-card']");
    expect(card.text()).toContain("Maria Oliveira");
    expect(card.text()).toContain("Quarto 101");
    expect(card.text()).toContain("Purê de batata");
    expect(card.text()).toContain("Preparo: sem sal");
    expect(card.text()).toContain("Atenção: oferecer devagar");
    // Item sem substituição usa phrasing neutro (não "Substituir por:").
    expect(card.text()).toContain("Item: Ovos mexidos");
    expect(card.text()).not.toContain("Substituir por: Ovos mexidos");
    // 2 entradas: substituição (almoço) e item normal (jantar).
    expect(card.findAll("[data-test='kitchen-exception-entry']")).toHaveLength(2);

    // Nenhum campo clínico sensível vaza para a tela.
    const text = wrapper.text();
    expect(text).not.toContain("SENSITIVE-DIAGNOSIS");
    expect(text).not.toContain("70");
    expect(text).not.toContain("22,5");
  });

  it("filtra por refeição e recarrega a produção com meal_type", async () => {
    const wrapper = mountView();
    await flushPromises();

    expect(getKitchenProductionSummary).toHaveBeenLastCalledWith(null);

    await wrapper
      .find("[data-test='kitchen-meal-type-filter']")
      .setValue("lunch");
    await flushPromises();

    expect(getKitchenProductionSummary).toHaveBeenLastCalledWith("lunch");
    expect(getKitchenExceptions).toHaveBeenLastCalledWith("lunch");
  });

  it("exibe banner de erro e permite tentar novamente", async () => {
    getKitchenProductionSummary
      .mockRejectedValueOnce(new Error("boom"))
      .mockResolvedValue(summary);

    const wrapper = mountView();
    await flushPromises();

    const error = wrapper.find("[data-test='kitchen-error']");
    expect(error.exists()).toBe(true);
    expect(error.attributes("role")).toBe("alert");
    expect(error.text()).toContain(
      "Não foi possível carregar a produção da cozinha.",
    );
    expect(wrapper.find("[data-test='kitchen-summary']").exists()).toBe(false);

    await wrapper.find("[data-test='kitchen-retry']").trigger("click");
    await flushPromises();

    expect(wrapper.find("[data-test='kitchen-error']").exists()).toBe(false);
    expect(wrapper.find("[data-test='kitchen-summary']").exists()).toBe(true);
  });

  it("exibe o skeleton enquanto a API não responde", async () => {
    getKitchenProductionSummary.mockImplementation(() => new Promise(() => {}));
    getKitchenExceptions.mockImplementation(() => new Promise(() => {}));

    const wrapper = mountView();
    await flushPromises();

    expect(wrapper.find("[data-test='kitchen-loading']").exists()).toBe(true);
    expect(wrapper.find("[data-test='kitchen-summary']").exists()).toBe(false);
  });

  it("exibe os empty states quando não há produção nem substituições", async () => {
    getKitchenProductionSummary.mockResolvedValue({
      ...summary,
      total_meals: 0,
      by_diet_type: {},
      by_thickening_level: {},
      by_route: {},
      groups: [],
    });
    getKitchenExceptions.mockResolvedValue([]);

    const wrapper = mountView();
    await flushPromises();

    expect(wrapper.find("[data-test='kitchen-groups-empty']").text()).toBe(
      "Nenhuma produção para esta refeição.",
    );

    await wrapper.find("[data-test='kitchen-tab-exceptions']").trigger("click");
    expect(wrapper.find("[data-test='kitchen-exceptions-empty']").text()).toBe(
      "Nenhuma substituição ou exceção para esta refeição.",
    );
  });

  it("descarta a resposta antiga quando o filtro de refeição muda antes da API responder", async () => {
    // 1ª chamada (meal_type=null) fica pendente; a 2ª (lunch) resolve já.
    let resolveAllMeals: (value: unknown) => void;
    const allMeals = new Promise((resolve) => {
      resolveAllMeals = resolve;
    });
    getKitchenProductionSummary
      .mockReturnValueOnce(allMeals)
      .mockResolvedValue({ ...summary, total_meals: 7 });
    getKitchenExceptions.mockResolvedValue([]);

    const wrapper = mountView();
    await flushPromises();
    // Continua no skeleton: a primeira busca não respondeu.
    expect(wrapper.find("[data-test='kitchen-loading']").exists()).toBe(true);

    await wrapper
      .find("[data-test='kitchen-meal-type-filter']")
      .setValue("lunch");
    await flushPromises();
    expect(wrapper.find("[data-test='kitchen-total-meals']").text()).toContain("7");

    // A resposta VELHA chega depois: não pode sobrescrever o filtro ativo.
    resolveAllMeals!(summary);
    await flushPromises();

    const total = wrapper.find("[data-test='kitchen-total-meals']");
    expect(total.text()).toContain("7");
    expect(total.text()).not.toContain("42");
    expect(wrapper.find("[data-test='kitchen-loading']").exists()).toBe(false);
  });

  it("associa as abas ao painel (tablist → tabpanel)", async () => {
    const wrapper = mountView();
    await flushPromises();

    const summaryTab = wrapper.find("[data-test='kitchen-tab-summary']");
    const exceptionsTab = wrapper.find("[data-test='kitchen-tab-exceptions']");
    expect(summaryTab.attributes("aria-controls")).toBe("kitchen-panel");
    expect(exceptionsTab.attributes("aria-controls")).toBe("kitchen-panel");
    expect(summaryTab.attributes("aria-selected")).toBe("true");

    const panel = wrapper.find("[role='tabpanel']");
    expect(panel.exists()).toBe(true);
    expect(panel.attributes("id")).toBe("kitchen-panel");
    expect(panel.attributes("aria-labelledby")).toBe("kitchen-tab-summary");

    await exceptionsTab.trigger("click");
    expect(exceptionsTab.attributes("aria-selected")).toBe("true");
    expect(
      wrapper.find("[role='tabpanel']").attributes("aria-labelledby"),
    ).toBe("kitchen-tab-exceptions");
  });
});
