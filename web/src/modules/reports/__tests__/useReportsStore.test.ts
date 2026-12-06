import { describe, expect, it, vi, beforeEach } from "vitest";
import { createPinia, setActivePinia } from "pinia";

const fetchOccupancyReport = vi.fn();
const fetchAdherenceReport = vi.fn();
const fetchStockReport = vi.fn();
const fetchNutritionReport = vi.fn();
const downloadReportCsv = vi.fn();

vi.mock("../api", () => ({
  fetchOccupancyReport: (...args: unknown[]) => fetchOccupancyReport(...args),
  fetchAdherenceReport: (...args: unknown[]) => fetchAdherenceReport(...args),
  fetchStockReport: (...args: unknown[]) => fetchStockReport(...args),
  fetchNutritionReport: (...args: unknown[]) => fetchNutritionReport(...args),
  downloadReportCsv: (...args: unknown[]) => downloadReportCsv(...args),
}));

import { useReportsStore } from "../store";
import type { OccupancyReport, StockReport } from "../api";

const occupancyReport: OccupancyReport = {
  period: { from: "2026-01-01", to: "2026-01-30" },
  summary: {
    active_now: 3,
    admitted: 2,
    discharged: 1,
    by_status: [{ status: "active", count: 3 }],
  },
  by_care_status: [{ care_status: "stable", count: 2 }],
  by_age_range: [{ range: "80-89", count: 1 }],
  rows: [],
};

const stockReport: StockReport = {
  generated_at: "2026-01-30T12:00:00Z",
  summary: {
    total_items: 5,
    active_items: 4,
    below_minimum: 1,
    out_of_stock: 0,
    expiring_in_90_days: 2,
    expired: 0,
    controlled: 1,
  },
  rows: [],
};

describe("useReportsStore", () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    fetchOccupancyReport.mockReset();
    fetchAdherenceReport.mockReset();
    fetchStockReport.mockReset();
    fetchNutritionReport.mockReset();
    downloadReportCsv.mockReset();
  });

  it("inicia com período default (from e to preenchidos)", () => {
    const store = useReportsStore();

    expect(store.occupancy.filters.from).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(store.occupancy.filters.to).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it("load preenche data e limpa erro em sucesso", async () => {
    fetchOccupancyReport.mockResolvedValue(occupancyReport);
    const store = useReportsStore();

    await store.occupancy.load();

    expect(store.occupancy.data).toEqual(occupancyReport);
    expect(store.occupancy.error).toBeNull();
    expect(store.occupancy.loading).toBe(false);
  });

  it("load zera data e traduz o erro em falha", async () => {
    fetchOccupancyReport.mockRejectedValue({
      response: { status: 403, data: { message: "Forbidden." } },
    });
    const store = useReportsStore();

    await store.occupancy.load();

    expect(store.occupancy.data).toBeNull();
    expect(store.occupancy.error).toBeTruthy();
    expect(store.occupancy.loading).toBe(false);
  });

  it("patchFilters mescla sem apagar os filtros existentes", async () => {
    fetchStockReport.mockResolvedValue(stockReport);
    const store = useReportsStore();
    const { from } = store.stock.filters;

    store.stock.patchFilters({ below_minimum: true });

    expect(store.stock.filters.from).toBe(from);
    expect(store.stock.filters.below_minimum).toBe(true);

    await store.stock.load();
    expect(fetchStockReport).toHaveBeenCalledWith(
      expect.objectContaining({ from, below_minimum: true }),
    );
  });

  it("resetFilters volta ao default e resetAllFilters cobre os 4 relatórios", () => {
    const store = useReportsStore();
    const defaultFrom = store.occupancy.filters.from;

    store.occupancy.patchFilters({ from: "2020-01-01" });
    store.stock.patchFilters({ search: "losartana" });
    store.adherence.patchFilters({ resident_id: 9 });
    store.nutrition.patchFilters({ diet_type: "soft" });

    store.resetAllFilters();

    expect(store.occupancy.filters.from).toBe(defaultFrom);
    expect(store.stock.filters.search).toBe("");
    expect(store.adherence.filters.resident_id).toBeUndefined();
    expect(store.nutrition.filters.diet_type).toBe("");
  });

  it("exportCsv delega para downloadReportCsv com os filtros aplicados", async () => {
    downloadReportCsv.mockResolvedValue(undefined);
    const store = useReportsStore();
    store.stock.patchFilters({ below_minimum: true });

    await store.stock.exportCsv();

    expect(downloadReportCsv).toHaveBeenCalledWith(
      "stock",
      expect.objectContaining({ below_minimum: true }),
    );
    expect(store.stock.exporting).toBe(false);
    expect(store.stock.exportError).toBeNull();
  });

  it("estoque envia as datas de hoje em cada carga e exportação, mesmo com a sessão aberta desde ontem", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    try {
      vi.setSystemTime(new Date(2026, 11, 4, 23, 50));
      const store = useReportsStore();
      fetchStockReport.mockResolvedValue(stockReport);
      downloadReportCsv.mockResolvedValue(undefined);
      store.stock.patchFilters({ search: "losartana" });

      vi.setSystemTime(new Date(2026, 11, 5, 8, 0));
      await store.stock.load();
      await store.stock.exportCsv();

      for (const params of [fetchStockReport.mock.calls[0][0], downloadReportCsv.mock.calls[0][1]]) {
        expect(params).toMatchObject({ from: "2026-11-06", to: "2026-12-05", search: "losartana" });
      }
    } finally {
      vi.useRealTimers();
    }
  });

  it("exportCsv registra erro traduzido e propaga a exceção", async () => {
    downloadReportCsv.mockRejectedValue({
      response: { status: 500, data: { message: "Server error." } },
    });
    const store = useReportsStore();

    await expect(store.nutrition.exportCsv()).rejects.toBeTruthy();

    expect(store.nutrition.exportError).toBeTruthy();
    expect(store.nutrition.exporting).toBe(false);
  });
});
