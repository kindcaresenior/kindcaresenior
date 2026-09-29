import { describe, expect, it, vi, beforeEach } from "vitest";
import { createPinia, setActivePinia } from "pinia";

const fetchActiveStockAlerts = vi.fn();
const fetchBirthdayCount = vi.fn();
const fetchDashboardActivity = vi.fn();
const fetchLateMedicationDoses = vi.fn();

vi.mock("@/modules/home/api", () => ({
  fetchActiveStockAlerts: (...args: unknown[]) => fetchActiveStockAlerts(...args),
  fetchBirthdayCount: (...args: unknown[]) => fetchBirthdayCount(...args),
  fetchDashboardActivity: (...args: unknown[]) => fetchDashboardActivity(...args),
  fetchLateMedicationDoses: (...args: unknown[]) => fetchLateMedicationDoses(...args),
  toLocalDate: () => "2026-09-25",
  toMonthDay: () => "09-25",
}));

import { useDashboardStore } from "@/modules/home/store";

describe("useDashboardStore", () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    vi.clearAllMocks();
  });

  it("carrega a atenção do dia somando aniversários e doses em atraso", async () => {
    fetchBirthdayCount.mockResolvedValue(2);
    fetchLateMedicationDoses.mockResolvedValue(3);

    const store = useDashboardStore();
    await store.loadAttention();

    expect(fetchBirthdayCount).toHaveBeenCalledWith("09-25");
    expect(fetchLateMedicationDoses).toHaveBeenCalledWith("2026-09-25");
    expect(store.attention).toBe(5);
    expect(store.attentionLoading).toBe(false);
    expect(store.attentionError).toBeNull();
  });

  it("define erro quando a carga de atenção falha", async () => {
    fetchBirthdayCount.mockRejectedValue(new Error("falha de rede"));

    const store = useDashboardStore();
    await store.loadAttention();

    expect(store.attention).toBeNull();
    expect(store.attentionError).toBe("Erro ao carregar atenção do dia");
    expect(store.attentionLoading).toBe(false);
  });

  it("conta apenas alertas ativos", async () => {
    fetchActiveStockAlerts.mockResolvedValue(2);

    const store = useDashboardStore();
    await store.loadAlerts();

    expect(store.alertCount).toBe(2);
    expect(store.alertError).toBeNull();
    expect(store.alertLoading).toBe(false);
  });

  it("define erro quando a carga de alertas falha", async () => {
    fetchActiveStockAlerts.mockRejectedValue(new Error("falha de rede"));

    const store = useDashboardStore();
    await store.loadAlerts();

    expect(store.alertCount).toBeNull();
    expect(store.alertError).toBe("Erro ao carregar alertas de medicamento");
    expect(store.alertLoading).toBe(false);
  });

  it("preenche a lista de atividade recente", async () => {
    const activity = { id: 1, action: "create" };
    fetchDashboardActivity.mockResolvedValue([activity]);

    const store = useDashboardStore();
    await store.loadActivity();

    expect(store.activity).toEqual([activity]);
    expect(store.activityError).toBeNull();
    expect(store.activityLoading).toBe(false);
  });

  it("define erro e lista vazia quando a carga de atividade falha", async () => {
    fetchDashboardActivity.mockRejectedValue(new Error("falha de rede"));

    const store = useDashboardStore();
    await store.loadActivity();

    expect(store.activity).toEqual([]);
    expect(store.activityError).toBe("Erro ao carregar atividade recente");
    expect(store.activityLoading).toBe(false);
  });
});