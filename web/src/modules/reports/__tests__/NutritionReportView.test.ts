import { describe, expect, it, vi, beforeEach } from "vitest";
import { mount, flushPromises } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { createRouter, createMemoryHistory } from "vue-router";

import { setUser } from "@/shared/stores/auth";

const fetchOccupancyReport = vi.fn();
const fetchAdherenceReport = vi.fn();
const fetchNutritionReport = vi.fn();
const fetchStockReport = vi.fn();
const downloadReportCsv = vi.fn();

vi.mock("../api", () => ({
  fetchOccupancyReport: (...args: unknown[]) => fetchOccupancyReport(...args),
  fetchAdherenceReport: (...args: unknown[]) => fetchAdherenceReport(...args),
  fetchNutritionReport: (...args: unknown[]) => fetchNutritionReport(...args),
  fetchStockReport: (...args: unknown[]) => fetchStockReport(...args),
  downloadReportCsv: (...args: unknown[]) => downloadReportCsv(...args),
}));

import NutritionReportView from "../views/NutritionReportView.vue";
import type { NutritionReport, NutritionByResident } from "../api";

const period = { from: "2026-10-01", to: "2026-10-23" };

const nutritionReport: NutritionReport = {
  period,
  summary: {
    meals_logged: 1,
    residents_with_intake: 1,
    average_acceptance_percentage: 100,
    refusals: 0,
    incidents: 0,
    hydration_ml_total: 500,
    residents_below_hydration_target: 1,
  },
  by_meal_type: [{ meal_type: "lunch", count: 1, average_acceptance_percentage: 100 }],
  by_diet_type: [{ diet_type: "general", count: 1, average_acceptance_percentage: 100 }],
  by_resident: [
    {
      resident_id: 1,
      name: "Ana Costa",
      room: "101",
      meals_logged: 1,
      average_acceptance_percentage: 100,
      refusals: 0,
      incidents: 0,
      hydration_ml_total: 500,
      hydration_days: 1,
      hydration_target_ml: 1500,
      hydration_percentage: 33.33,
    },
  ],
};

/** N residentes sintéticos, com nome sequencial para conferir a página. */
function makeRows(count: number): NutritionByResident[] {
  return Array.from({ length: count }, (_, index) => ({
    ...nutritionReport.by_resident[0],
    resident_id: index + 1,
    name: `Residente ${String(index + 1).padStart(2, "0")}`,
  }));
}

const mountView = async () => {
  const pinia = createPinia();
  setActivePinia(pinia);
  setUser({
    id: 1,
    name: "User",
    email: "user@test.com",
    facility_id: 1,
    status: "active",
    roles: ["admin"],
  });

  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: "/", name: "root", component: { template: "<div />" } },
      { path: "/reports", name: "reports", component: { template: "<div />" } },
      { path: "/reports/nutrition", name: "reports-nutrition", component: { template: "<div />" } },
    ],
  });

  const wrapper = mount(NutritionReportView, {
    global: { plugins: [pinia, router] },
  });
  await router.push("/reports/nutrition");
  await router.isReady();
  await flushPromises();

  return { wrapper };
};

describe("NutritionReportView", () => {
  beforeEach(() => {
    fetchOccupancyReport.mockReset();
    fetchAdherenceReport.mockReset();
    fetchNutritionReport.mockReset();
    fetchStockReport.mockReset();
    downloadReportCsv.mockReset();
  });

  it("não mostra paginação quando tudo cabe em uma página", async () => {
    fetchNutritionReport.mockResolvedValue(nutritionReport);
    const { wrapper } = await mountView();

    expect(wrapper.find("[data-test='report-pagination']").exists()).toBe(false);
    expect(wrapper.findAll("[data-test='report-card']")).toHaveLength(1);
  });

  it("pagina residentes de 10 em 10, com resumo e botões desabilitados nas pontas", async () => {
    fetchNutritionReport.mockResolvedValue({
      ...nutritionReport,
      by_resident: makeRows(25),
    });
    const { wrapper } = await mountView();

    const cards = () => wrapper.findAll("[data-test='report-card']");
    const info = () => wrapper.find("[data-test='pagination-info']").text();
    const pageLabel = () => wrapper.find("[data-test='pagination-page']").text();

    expect(cards()).toHaveLength(10);
    expect(cards()[0].text()).toContain("Residente 01");
    expect(info()).toBe("Mostrando 1 a 10 de 25 registros");
    expect(pageLabel()).toBe("Página 1 de 3");
    expect(wrapper.find("[data-test='prev-page']").attributes("disabled")).toBeDefined();
    expect(wrapper.find("[data-test='next-page']").attributes("disabled")).toBeUndefined();

    await wrapper.find("[data-test='next-page']").trigger("click");

    expect(cards()).toHaveLength(10);
    expect(cards()[0].text()).toContain("Residente 11");
    expect(info()).toBe("Mostrando 11 a 20 de 25 registros");
    expect(wrapper.find("[data-test='prev-page']").attributes("disabled")).toBeUndefined();

    await wrapper.find("[data-test='next-page']").trigger("click");

    expect(cards()).toHaveLength(5);
    expect(cards()[0].text()).toContain("Residente 21");
    expect(cards()[4].text()).toContain("Residente 25");
    expect(info()).toBe("Mostrando 21 a 25 de 25 registros");
    expect(pageLabel()).toBe("Página 3 de 3");
    expect(wrapper.find("[data-test='next-page']").attributes("disabled")).toBeDefined();
  });

  it("pagina também a tabela do desktop", async () => {
    fetchNutritionReport.mockResolvedValue({
      ...nutritionReport,
      by_resident: makeRows(25),
    });
    const { wrapper } = await mountView();

    const tableRows = () => wrapper.findAll("[data-test='report-table'] tbody tr");

    expect(tableRows()).toHaveLength(10);
    expect(tableRows()[0].text()).toContain("Residente 01");

    await wrapper.find("[data-test='next-page']").trigger("click");

    expect(tableRows()).toHaveLength(10);
    expect(tableRows()[0].text()).toContain("Residente 11");
  });

  it("volta para a primeira página ao aplicar outro período", async () => {
    fetchNutritionReport.mockResolvedValue({
      ...nutritionReport,
      by_resident: makeRows(25),
    });
    const { wrapper } = await mountView();

    await wrapper.find("[data-test='next-page']").trigger("click");
    expect(wrapper.find("[data-test='pagination-page']").text()).toBe("Página 2 de 3");

    // "Aplicar" only works with new dates: move the start to the end date.
    const end = (wrapper.get("[data-test='period-to']").element as HTMLInputElement).value;
    await wrapper.get("[data-test='period-from']").setValue(end);
    await wrapper.find("[data-test='period-apply']").trigger("click");
    await flushPromises();

    expect(wrapper.find("[data-test='pagination-page']").text()).toBe("Página 1 de 3");
    expect(wrapper.findAll("[data-test='report-card']")[0].text()).toContain(
      "Residente 01",
    );
  });
});
