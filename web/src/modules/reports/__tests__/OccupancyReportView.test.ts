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

import OccupancyReportView from "../views/OccupancyReportView.vue";
import type { OccupancyReport, OccupancyRow } from "../api";

const occupancyReport: OccupancyReport = {
  period: { from: "2026-09-24", to: "2026-10-23" },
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

/** N residentes sintéticos, com nome sequencial para conferir a página. */
function makeRows(count: number): OccupancyRow[] {
  return Array.from({ length: count }, (_, index) => ({
    ...occupancyReport.rows[0],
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
    ],
  });

  const wrapper = mount(OccupancyReportView, {
    global: { plugins: [pinia, router] },
  });
  await router.push("/");
  await router.isReady();
  await flushPromises();

  return wrapper;
};

describe("OccupancyReportView", () => {
  beforeEach(() => {
    fetchOccupancyReport.mockReset();
    fetchAdherenceReport.mockReset();
    fetchNutritionReport.mockReset();
    fetchStockReport.mockReset();
    downloadReportCsv.mockReset();
  });

  it("descreve o relatório sem falar de capacidade de leitos", async () => {
    fetchOccupancyReport.mockResolvedValue(occupancyReport);
    const wrapper = await mountView();

    // TASK-763: the facility does store a bed capacity.
    expect(wrapper.text()).toContain("Residentes da instituição hoje, com admissões e altas do período.");
    expect(wrapper.text()).not.toContain("capacidade de leitos");
  });

  it("não mostra paginação quando todos os residentes cabem em uma página", async () => {
    fetchOccupancyReport.mockResolvedValue(occupancyReport);
    const wrapper = await mountView();

    expect(wrapper.find("[data-test='report-pagination']").exists()).toBe(false);
    expect(wrapper.findAll("[data-test='report-card']")).toHaveLength(1);
  });

  it("pagina os residentes de 10 em 10, com resumo e setas nas pontas", async () => {
    fetchOccupancyReport.mockResolvedValue({
      ...occupancyReport,
      rows: makeRows(23),
    });
    const wrapper = await mountView();

    const cards = () => wrapper.findAll("[data-test='report-card']");
    const info = () => wrapper.find("[data-test='pagination-info']").text();
    const pageLabel = () => wrapper.find("[data-test='pagination-page']").text();

    expect(cards()).toHaveLength(10);
    expect(cards()[0].text()).toContain("Residente 01");
    expect(info()).toBe("Mostrando 1 a 10 de 23 registros");
    expect(pageLabel()).toBe("Página 1 de 3");
    expect(wrapper.find("[data-test='prev-page']").attributes("disabled")).toBeDefined();

    await wrapper.find("[data-test='next-page']").trigger("click");

    expect(cards()).toHaveLength(10);
    expect(cards()[0].text()).toContain("Residente 11");
    expect(info()).toBe("Mostrando 11 a 20 de 23 registros");

    await wrapper.find("[data-test='next-page']").trigger("click");

    expect(cards()).toHaveLength(3);
    expect(cards()[0].text()).toContain("Residente 21");
    expect(cards()[2].text()).toContain("Residente 23");
    expect(info()).toBe("Mostrando 21 a 23 de 23 registros");
    expect(pageLabel()).toBe("Página 3 de 3");
    expect(wrapper.find("[data-test='next-page']").attributes("disabled")).toBeDefined();
  });

  it("pagina também a tabela do desktop", async () => {
    fetchOccupancyReport.mockResolvedValue({
      ...occupancyReport,
      rows: makeRows(23),
    });
    const wrapper = await mountView();

    const tableRows = () => wrapper.findAll("[data-test='report-table'] tbody tr");

    expect(tableRows()).toHaveLength(10);
    expect(tableRows()[0].text()).toContain("Residente 01");

    await wrapper.find("[data-test='next-page']").trigger("click");

    expect(tableRows()).toHaveLength(10);
    expect(tableRows()[0].text()).toContain("Residente 11");
  });

  it("volta para a primeira página ao aplicar outro período", async () => {
    fetchOccupancyReport.mockResolvedValue({
      ...occupancyReport,
      rows: makeRows(23),
    });
    const wrapper = await mountView();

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
