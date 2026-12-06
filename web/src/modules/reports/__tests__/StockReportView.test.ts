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
import type { StockReport, StockRow } from "../api";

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

/** N linhas sintéticas, com nome sequencial para conferir a página corrente. */
function makeRows(count: number): StockRow[] {
  return Array.from({ length: count }, (_, index) => ({
    ...stockReport.rows[0],
    medication_id: index + 1,
    name: `Medicamento ${String(index + 1).padStart(2, "0")}`,
  }));
}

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
      { path: "/reports/stock-movements", name: "reports-stock-movements", component: { template: "<div />" } },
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

  it("não mostra filtro de período: o estoque é uma foto do momento", async () => {
    fetchStockReport.mockResolvedValue(stockReport);
    const { wrapper } = await mountView();

    // TASK-763: the API does not filter stock by period.
    expect(wrapper.find("[data-test='report-period-filter']").exists()).toBe(false);
    expect(wrapper.findAll("button").filter((b) => b.text().includes("Aplicar"))).toHaveLength(1);
    expect(wrapper.find("[data-test='filter-apply']").exists()).toBe(true);
    expect(wrapper.get("[data-test='report-generated-at']").text()).toMatch(/— Foto do momento$/);
  });

  it("links to the stock movement history", async () => {
    fetchStockReport.mockResolvedValue(stockReport);
    const { wrapper } = await mountView();

    const link = wrapper.get("[data-test='stock-movements-link']");
    expect(link.attributes("href")).toBe("/reports/stock-movements");
    expect(link.text()).toContain("Ver movimentações de estoque");
    expect(wrapper.text()).not.toContain("Não há tabela de movimentação");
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

  it("exportar o CSV da página 2 mantém a tabela na página 2", async () => {
    fetchStockReport.mockResolvedValue({ ...stockReport, rows: makeRows(25) });
    downloadReportCsv.mockResolvedValue(undefined);
    const { wrapper } = await mountView();

    await wrapper.find("[data-test='next-page']").trigger("click");
    expect(wrapper.find("[data-test='pagination-page']").text()).toBe("Página 2 de 3");

    // TASK-763: the fresh dates go only in the request, not in the screen filters.
    await wrapper.find("[data-test='report-export']").trigger("click");
    await flushPromises();

    expect(downloadReportCsv).toHaveBeenCalledOnce();
    expect(wrapper.find("[data-test='pagination-page']").text()).toBe("Página 2 de 3");
    expect(wrapper.findAll("[data-test='report-card']")[0].text()).toContain("Medicamento 11");
  });

  it("não mostra paginação quando tudo cabe em uma página", async () => {
    fetchStockReport.mockResolvedValue(stockReport);
    const { wrapper } = await mountView();

    expect(wrapper.find("[data-test='report-pagination']").exists()).toBe(false);
  });

  it("pagina as linhas de 10 em 10, com resumo e botões desabilitados nas pontas", async () => {
    fetchStockReport.mockResolvedValue({ ...stockReport, rows: makeRows(25) });
    const { wrapper } = await mountView();

    const cards = () => wrapper.findAll("[data-test='report-card']");
    const info = () => wrapper.find("[data-test='pagination-info']").text();
    const pageLabel = () => wrapper.find("[data-test='pagination-page']").text();

    expect(cards()).toHaveLength(10);
    expect(cards()[0].text()).toContain("Medicamento 01");
    expect(info()).toBe("Mostrando 1 a 10 de 25 registros");
    expect(pageLabel()).toBe("Página 1 de 3");
    expect(wrapper.find("[data-test='prev-page']").attributes("disabled")).toBeDefined();
    expect(wrapper.find("[data-test='next-page']").attributes("disabled")).toBeUndefined();

    await wrapper.find("[data-test='next-page']").trigger("click");

    expect(cards()).toHaveLength(10);
    expect(cards()[0].text()).toContain("Medicamento 11");
    expect(info()).toBe("Mostrando 11 a 20 de 25 registros");
    expect(pageLabel()).toBe("Página 2 de 3");
    expect(wrapper.find("[data-test='prev-page']").attributes("disabled")).toBeUndefined();

    await wrapper.find("[data-test='next-page']").trigger("click");

    expect(cards()).toHaveLength(5);
    expect(cards()[0].text()).toContain("Medicamento 21");
    expect(cards()[4].text()).toContain("Medicamento 25");
    expect(info()).toBe("Mostrando 21 a 25 de 25 registros");
    expect(pageLabel()).toBe("Página 3 de 3");
    expect(wrapper.find("[data-test='next-page']").attributes("disabled")).toBeDefined();
  });

  it("pagina também a tabela do desktop", async () => {
    fetchStockReport.mockResolvedValue({ ...stockReport, rows: makeRows(25) });
    const { wrapper } = await mountView();

    const tableRows = () => wrapper.findAll("[data-test='report-table'] tbody tr");

    expect(tableRows()).toHaveLength(10);
    expect(tableRows()[0].text()).toContain("Medicamento 01");

    await wrapper.find("[data-test='next-page']").trigger("click");

    expect(tableRows()).toHaveLength(10);
    expect(tableRows()[0].text()).toContain("Medicamento 11");
  });

  it("aplica um filtro e volta para a primeira página", async () => {
    fetchStockReport.mockResolvedValue({ ...stockReport, rows: makeRows(25) });
    const { wrapper } = await mountView();

    await wrapper.find("[data-test='next-page']").trigger("click");
    expect(wrapper.find("[data-test='pagination-page']").text()).toBe("Página 2 de 3");

    await wrapper.find("[data-test='filter-apply']").trigger("click");
    await flushPromises();

    expect(wrapper.find("[data-test='pagination-page']").text()).toBe("Página 1 de 3");
    expect(wrapper.findAll("[data-test='report-card']")[0].text()).toContain(
      "Medicamento 01",
    );
  });

  it("volta para a primeira página ao limpar os filtros", async () => {
    fetchStockReport.mockResolvedValue({ ...stockReport, rows: makeRows(25) });
    const { wrapper } = await mountView();

    await wrapper.find("[data-test='next-page']").trigger("click");
    await wrapper.find("[data-test='filter-reset']").trigger("click");
    await flushPromises();

    expect(wrapper.find("[data-test='pagination-page']").text()).toBe("Página 1 de 3");
  });
});
