import { describe, expect, it, vi, beforeEach } from "vitest";
import { mount, flushPromises } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { createRouter, createMemoryHistory } from "vue-router";
import type { Component } from "vue";

import { setUser } from "@/shared/stores/auth";

const fetchOccupancyReport = vi.fn();
const fetchAdherenceReport = vi.fn();
const fetchNutritionReport = vi.fn();
const fetchStockReport = vi.fn();

vi.mock("../api", () => ({
  fetchOccupancyReport: (...args: unknown[]) => fetchOccupancyReport(...args),
  fetchAdherenceReport: (...args: unknown[]) => fetchAdherenceReport(...args),
  fetchNutritionReport: (...args: unknown[]) => fetchNutritionReport(...args),
  fetchStockReport: (...args: unknown[]) => fetchStockReport(...args),
  downloadReportCsv: vi.fn(),
}));

import OccupancyReportView from "../views/OccupancyReportView.vue";
import MedicationAdherenceReportView from "../views/MedicationAdherenceReportView.vue";
import NutritionReportView from "../views/NutritionReportView.vue";
import StockReportView from "../views/StockReportView.vue";
import type {
  MedicationAdherenceReport,
  NutritionReport,
  OccupancyReport,
  StockReport,
} from "../api";

/**
 * Regressão: os cabeçalhos eram montados com `t(\`...table.\${col.key}\`)` e o
 * catálogo usa nomes próprios (`careStatus`, `expiration`, `hydrationMl`...).
 * Sem um `labelKey` explícito, `ReportTable` renderizava a chave crua
 * (`reports.stock.table.expiration_date`) na tela.
 */

const period = { from: "2026-10-01", to: "2026-10-23" };

const occupancyReport: OccupancyReport = {
  period,
  summary: {
    active_now: 1,
    admitted: 1,
    discharged: 0,
    by_status: [{ status: "active", count: 1 }],
  },
  by_care_status: [{ care_status: "stable", count: 1 }],
  by_age_range: [{ range: "0-59", count: 1 }],
  rows: [
    {
      resident_id: 1,
      name: "Ana Costa",
      room: "101",
      status: "active",
      care_status: "stable",
      birth_date: "1950-01-05",
      age: 76,
      admission_date: "2026-10-05",
      discharge_date: null,
    },
  ],
};

const adherenceReport: MedicationAdherenceReport = {
  period,
  filters: { resident_id: null, status: [] },
  summary: {
    scheduled: 4,
    administered: 3,
    late: 0,
    pending: 1,
    cancelled: 0,
    adherence_rate: 75,
  },
  by_resident: [
    {
      resident_id: 1,
      name: "Ana Costa",
      room: "101",
      scheduled: 4,
      administered: 3,
      late: 0,
      pending: 1,
      cancelled: 0,
      adherence_rate: 75,
    },
    {
      resident_id: 2,
      name: "Bruno Dias",
      room: "102",
      scheduled: 2,
      administered: 2,
      late: 0,
      pending: 0,
      cancelled: 0,
      adherence_rate: 100,
    },
  ],
  by_caregiver: [{ user_id: 2, name: "Nurse One", administered: 3, late: 0 }],
};

const stockReport: StockReport = {
  generated_at: "2026-10-23T12:00:00Z",
  summary: {
    total_items: 1,
    active_items: 1,
    below_minimum: 1,
    out_of_stock: 0,
    expiring_in_90_days: 0,
    expired: 1,
    controlled: 0,
  },
  rows: [
    {
      medication_id: 1,
      name: "Losartana",
      active_ingredient: "Losartana",
      form: "tablet",
      stock_quantity: 5,
      stock_unit: "unidade",
      minimum_stock_threshold: 10,
      stock_level: "low",
      lot_number: "L1",
      expiration_date: "2026-10-18",
      days_to_expire: -5,
      prescription_type: null,
      controlled: false,
      storage_conditions: null,
      status: "active",
    },
  ],
};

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

async function mountView(component: Component) {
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
      { path: "/reports/stock-movements", name: "reports-stock-movements", component: { template: "<div />" } },
    ],
  });

  const wrapper = mount(component, { global: { plugins: [pinia, router] } });
  await router.push("/");
  await router.isReady();
  await flushPromises();

  return wrapper;
}

function headersOf(wrapper: Awaited<ReturnType<typeof mountView>>) {
  return wrapper
    .findAll("[data-test='report-table'] th")
    .map((th) => th.text());
}

describe("cabeçalhos dos relatórios", () => {
  beforeEach(() => {
    fetchOccupancyReport.mockReset();
    fetchAdherenceReport.mockReset();
    fetchNutritionReport.mockReset();
    fetchStockReport.mockReset();
  });

  it("ocupação: traduz todas as colunas e formata as datas", async () => {
    fetchOccupancyReport.mockResolvedValue(occupancyReport);
    const wrapper = await mountView(OccupancyReportView);

    expect(headersOf(wrapper)).toEqual([
      "Residente",
      "Quarto",
      "Status",
      "Nível de cuidado",
      "Nascimento",
      "Idade",
      "Admissão",
      "Alta",
    ]);

    const cells = wrapper.findAll("[data-test='report-table'] td").map((td) => td.text());
    expect(cells).toContain("05/01/1950");
    expect(cells).toContain("05/10/2026");
  });

  it("adesão: usa rótulos distintos para residente e cuidador", async () => {
    fetchAdherenceReport.mockResolvedValue(adherenceReport);
    const wrapper = await mountView(MedicationAdherenceReportView);

    const headers = headersOf(wrapper);
    expect(headers.slice(0, 8)).toEqual([
      "Residente",
      "Quarto",
      "Agendadas",
      "Administradas",
      "Atrasadas",
      "Pendentes",
      "Canceladas",
      "Adesão",
    ]);
    expect(headers.slice(8)).toEqual(["Cuidador(a)", "Administradas", "Atrasadas"]);
  });

  it("adesão: mantém a lista de residentes ao filtrar por um deles", async () => {
    fetchAdherenceReport.mockResolvedValue(adherenceReport);
    const wrapper = await mountView(MedicationAdherenceReportView);

    const options = () =>
      wrapper.findAll("[data-test='filter-resident'] option").map((o) => o.text());

    expect(options()).toEqual(["Todos", "Ana Costa", "Bruno Dias"]);

    // Com o filtro ativo a API devolve só o residente escolhido.
    fetchAdherenceReport.mockResolvedValue({
      ...adherenceReport,
      filters: { resident_id: 1, status: [] },
      by_resident: [adherenceReport.by_resident[0]],
    });

    await wrapper.find("[data-test='filter-resident']").setValue("1");
    await flushPromises();

    expect(fetchAdherenceReport).toHaveBeenLastCalledWith(
      expect.objectContaining({ resident_id: 1 }),
    );
    expect(options()).toEqual(["Todos", "Ana Costa", "Bruno Dias"]);
  });

  it("estoque: traduz todas as colunas, formata a validade e mostra dias vencidos", async () => {
    fetchStockReport.mockResolvedValue(stockReport);
    const wrapper = await mountView(StockReportView);

    expect(headersOf(wrapper)).toEqual([
      "Medicamento",
      "Princípio ativo",
      "Forma",
      "Estoque",
      "Mínimo",
      "Nível",
      "Lote",
      "Validade",
      "Dias p/ vencer",
      "Controlado",
      "Tipo de receita",
      "Status",
    ]);

    const cells = wrapper.findAll("[data-test='report-table'] td").map((td) => td.text());
    expect(cells).toContain("18/10/2026");
    expect(cells).toContain("-5");
  });

  it("estoque: cartões de mobile trazem todos os campos e os mesmos slots", async () => {
    fetchStockReport.mockResolvedValue(stockReport);
    const wrapper = await mountView(StockReportView);

    const card = wrapper.find("[data-test='report-card']");
    expect(card.find("h3").text()).toBe("Losartana");

    expect(card.findAll("dt").map((dt) => dt.text())).toEqual([
      "Princípio ativo",
      "Forma",
      "Estoque",
      "Mínimo",
      "Nível",
      "Lote",
      "Validade",
      "Dias p/ vencer",
      "Controlado",
      "Tipo de receita",
      "Status",
    ]);

    // Slots (`cell-expiration_date`, `cell-days_to_expire`) valem no cartão.
    const text = card.text();
    expect(text).toContain("18/10/2026");
    expect(text).toContain("-5");
  });

  it("nutrição: traduz todas as colunas", async () => {
    fetchNutritionReport.mockResolvedValue(nutritionReport);
    const wrapper = await mountView(NutritionReportView);

    expect(headersOf(wrapper)).toEqual([
      "Residente",
      "Quarto",
      "Refeições",
      "Aceitação",
      "Recusas",
      "Intercorrências",
      "Líquidos",
      "Dias com registro",
      "Meta diária",
      "% da meta",
    ]);
  });

  it("nenhum cabeçalho renderiza a chave crua", async () => {
    fetchOccupancyReport.mockResolvedValue(occupancyReport);
    fetchAdherenceReport.mockResolvedValue(adherenceReport);
    fetchStockReport.mockResolvedValue(stockReport);
    fetchNutritionReport.mockResolvedValue(nutritionReport);

    for (const [component, fetcher] of [
      [OccupancyReportView, fetchOccupancyReport],
      [MedicationAdherenceReportView, fetchAdherenceReport],
      [StockReportView, fetchStockReport],
      [NutritionReportView, fetchNutritionReport],
    ] as const) {
      fetcher.mockClear();
      const wrapper = await mountView(component as Component);
      const headers = headersOf(wrapper);

      expect(headers.length).toBeGreaterThan(0);
      expect(headers.filter((text) => text.startsWith("reports."))).toEqual([]);
    }
  });
});
