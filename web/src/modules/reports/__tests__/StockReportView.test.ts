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

import StockReportView from "../views/StockReportView.vue";
import type { StockReport } from "../api";

const stockReport: StockReport = {
  generated_at: "2026-01-30T12:00:00Z",
  summary: {
    total_items: 3,
    active_items: 2,
    below_minimum: 1,
    out_of_stock: 1,
    expiring_in_90_days: 0,
    expired: 0,
    controlled: 1,
  },
  rows: [
    {
      medication_id: 1,
      name: "Losartana",
      active_ingredient: "Losartana",
      form: "tablet",
      stock_quantity: 0,
      stock_unit: "unidade",
      minimum_stock_threshold: 10,
      stock_level: "out",
      lot_number: "L1",
      expiration_date: "2027-01-01",
      days_to_expire: 336,
      prescription_type: null,
      controlled: false,
      storage_conditions: null,
      status: "active",
    },
    {
      medication_id: 2,
      name: "Clonazepam",
      active_ingredient: null,
      form: "tablet",
      stock_quantity: 5,
      stock_unit: "unidade",
      minimum_stock_threshold: 10,
      stock_level: "low",
      lot_number: null,
      expiration_date: null,
      days_to_expire: null,
      prescription_type: "controlled",
      controlled: true,
      storage_conditions: null,
      status: "active",
    },
  ],
};

const emptyReport: StockReport = { ...stockReport, rows: [] };

const createTestRouter = () =>
  createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: "/", name: "root", component: { template: "<div />" } },
      { path: "/reports", name: "reports", component: { template: "<div />" } },
      {
        path: "/reports/stock",
        name: "reports-stock",
        component: { template: "<div />" },
      },
    ],
  });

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

  const router = createTestRouter();
  const wrapper = mount(StockReportView, {
    global: { plugins: [pinia, router] },
  });
  await router.push("/reports/stock");
  await router.isReady();
  await flushPromises();
  return { wrapper };
};

describe("StockReportView", () => {
  beforeEach(() => {
    fetchOccupancyReport.mockReset();
    fetchAdherenceReport.mockReset();
    fetchNutritionReport.mockReset();
    fetchStockReport.mockReset();
    downloadReportCsv.mockReset();
  });

  it("carrega o relatório e renderiza KPIs e tabela", async () => {
    fetchStockReport.mockResolvedValue(stockReport);
    const { wrapper } = await mountView();

    expect(fetchStockReport).toHaveBeenCalledOnce();
    expect(wrapper.find("[data-test='page-title']").text()).toContain(
      "Posição de Estoque",
    );

    const table = wrapper.find("[data-test='report-table']");
    expect(table.exists()).toBe(true);
    expect(table.text()).toContain("Losartana");
    expect(table.text()).toContain("Clonazepam");

    // stock_level traduzido e com badge
    expect(wrapper.find("[data-test='stock-level-1']").text()).toBe("Zerado");
    expect(wrapper.find("[data-test='stock-level-2']").text()).toBe(
      "Abaixo do mínimo",
    );
  });

  it("mostra o estado vazio quando não há linhas", async () => {
    fetchStockReport.mockResolvedValue(emptyReport);
    const { wrapper } = await mountView();

    const empty = wrapper.find("[data-test='report-empty']");
    expect(empty.exists()).toBe(true);
    expect(empty.text()).toContain("Nenhum registro encontrado");
  });

  it("exibe o erro vindo do store", async () => {
    fetchStockReport.mockRejectedValue({
      response: { status: 500, data: { message: "Server error." } },
    });
    const { wrapper } = await mountView();

    const error = wrapper.find("[data-test='report-error']");
    expect(error.exists()).toBe(true);
    expect(error.text()).toBeTruthy();
  });

  it("dispara a exportação CSV ao clicar no botão", async () => {
    fetchStockReport.mockResolvedValue(stockReport);
    downloadReportCsv.mockResolvedValue(undefined);
    const { wrapper } = await mountView();

    await wrapper.find("[data-test='report-export']").trigger("click");
    await flushPromises();

    expect(downloadReportCsv).toHaveBeenCalledWith(
      "stock",
      expect.objectContaining({ search: "" }),
    );
  });

  it("volta para o hub pelo link superior", async () => {
    fetchStockReport.mockResolvedValue(stockReport);
    const { wrapper } = await mountView();

    expect(wrapper.find("[data-test='back-to-reports']").attributes("href")).toBe(
      "/reports",
    );
  });
});
