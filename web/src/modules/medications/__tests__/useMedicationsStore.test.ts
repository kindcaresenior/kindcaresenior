import { describe, expect, it, vi, beforeEach } from "vitest";
import { createPinia, setActivePinia } from "pinia";

const listSchedules = vi.fn();
const confirmSchedule = vi.fn();
const cancelSchedule = vi.fn();
const listMedications = vi.fn();
const listStorageLocations = vi.fn();
const listStockAlerts = vi.fn();

vi.mock("../api", () => ({
  listSchedules: (...args: unknown[]) => listSchedules(...args),
  confirmSchedule: (...args: unknown[]) => confirmSchedule(...args),
  cancelSchedule: (...args: unknown[]) => cancelSchedule(...args),
  listMedications: (...args: unknown[]) => listMedications(...args),
  listStorageLocations: (...args: unknown[]) => listStorageLocations(...args),
  listStockAlerts: (...args: unknown[]) => listStockAlerts(...args),
}));

import { useMedicationsModuleStore } from "../store";
import type { MedicationSchedule } from "../api";

const schedule = (
  overrides: Record<string, unknown> = {},
): MedicationSchedule => ({
  id: 10,
  prescription_id: 1,
  resident_id: 1,
  medication_id: 1, dose_quantity: null,
  scheduled_at: "2024-01-15T08:00:00Z",
  status: "pending",
  administered_at: null,
  administered_by: null,
  notes: null,
  created_at: "",
  updated_at: "",
  resident: { id: 1, name: "João Silva", room: "101" },
  medication: {
    id: 1,
    facility_id: 1,
    name: "Losartana",
    active_ingredient: null,
    form: "tablet",
    dosage: null,
    stock_quantity: 100,
    stock_unit: "unidade",
    minimum_stock_threshold: 10,
    storage_conditions: null,
    lot_number: null,
    expiration_date: null,
    prescription_type: null,
    instructions: null,
    status: "active",
    storage_location_id: null,
    created_at: "",
    updated_at: "",
    deleted_at: null,
  },
  prescription: { id: 1, dosage: "50mg", route: "oral" },
  ...overrides,
});

describe("useMedicationsModuleStore", () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    listSchedules.mockReset();
    confirmSchedule.mockReset();
    cancelSchedule.mockReset();
    listMedications.mockReset();
    listStorageLocations.mockReset();
    listStockAlerts.mockReset();
  });

  it.each(["confirm", "cancel"])("evita requisição duplicada ao %s", async (action) => {
    const store = useMedicationsModuleStore();
    let resolve!: (value: MedicationSchedule) => void;
    const request = new Promise<MedicationSchedule>((done) => { resolve = done; });
    const api = action === "confirm" ? confirmSchedule : cancelSchedule;
    api.mockReturnValue(request);
    const run = () => action === "confirm" ? store.confirmSchedule(10) : store.cancelSchedule(10, "reason");
    const first = run();
    await run();
    expect(api).toHaveBeenCalledTimes(1);
    resolve(schedule());
    await first;
    expect(store.pendingScheduleIds).toEqual([]);
  });

  it("mostra o horário em que a janela abre quando a dose ainda é cedo demais", async () => {
    const store = useMedicationsModuleStore();
    const message = "This dose cannot be administered before its scheduled time.";
    const error = {
      response: {
        status: 422,
        data: {
          message,
          errors: { status: [message] },
          code: "dose_too_early",
          scheduled_at: "2026-11-22T12:00:00Z",
          administrable_at: "2026-11-22T11:45:00Z",
          early_minutes: 15,
        },
      },
    };
    confirmSchedule.mockRejectedValue(error);
    listSchedules.mockResolvedValue([]);
    await expect(store.confirmSchedule(10)).rejects.toEqual(error);
    expect(store.error).toMatch(/a partir das \d{2}:\d{2} \(15 min antes do horário\)/);
  });

  it("usa a mensagem genérica quando dose_too_early vem sem o horário", async () => {
    const store = useMedicationsModuleStore();
    const message = "This dose cannot be administered before its scheduled time.";
    confirmSchedule.mockRejectedValue({
      response: { status: 422, data: { message, errors: { status: [message] }, code: "dose_too_early" } },
    });
    listSchedules.mockResolvedValue([]);
    await expect(store.confirmSchedule(10)).rejects.toBeTruthy();
    expect(store.error).toBe("A dose ainda não pode ser administrada.");
  });

  it("preserva o erro de transição quando a recarga também falha", async () => {
    const store = useMedicationsModuleStore();
    const error = { response: { status: 422, data: { errors: { status: ["This status change is not allowed for the current schedule status."] } } } };
    confirmSchedule.mockRejectedValue(error);
    listSchedules.mockRejectedValue(new Error("reload failed"));
    await expect(store.confirmSchedule(10)).rejects.toEqual(error);
    expect(store.error).toContain("Esta dose não pode mudar");
    expect(store.loading).toBe(false);
  });

  it.each([422, 409])("recarrega cancelamento após %s e preserva o erro quando recarga falha", async (status) => {
    const store = useMedicationsModuleStore();
    const message = status === 422 ? "This status change is not allowed for the current schedule status." : "The medication data changed. Reload and try again.";
    const error = { response: { status, data: status === 422 ? { errors: { status: [message] } } : { message } } };
    cancelSchedule.mockRejectedValue(error);
    listSchedules.mockRejectedValue(new Error("reload failed"));
    await expect(store.cancelSchedule(10, "reason")).rejects.toEqual(error);
    expect(listSchedules).toHaveBeenCalled();
    expect(store.error).toContain(status === 422 ? "Esta dose não pode" : "Os dados do medicamento mudaram");
    expect(store.loading).toBe(false);
  });

  it.each([422, 409])("preserva o erro %s de cancelamento após recarga bem-sucedida", async (status) => {
    const store = useMedicationsModuleStore();
    store.daySchedules = [schedule()];
    const message = status === 422 ? "This status change is not allowed for the current schedule status." : "The medication data changed. Reload and try again.";
    const error = { response: { status, data: status === 422 ? { errors: { status: [message] } } : { message } } };
    cancelSchedule.mockRejectedValue(error);
    listSchedules.mockResolvedValue([]);
    await expect(store.cancelSchedule(10, "reason")).rejects.toEqual(error);
    expect(store.schedules).toEqual([]);
    expect(store.error).toContain(status === 422 ? "Esta dose não pode" : "Os dados do medicamento mudaram");
    expect(store.loading).toBe(false);
  });

  it("loadDaySchedules populates schedules for the selected date", async () => {
    const store = useMedicationsModuleStore();
    listSchedules.mockResolvedValue([schedule()]);

    await store.loadDaySchedules("2024-01-15");

    expect(listSchedules).toHaveBeenCalledWith({
      date: "2024-01-15",
    });
    expect(store.schedules).toHaveLength(1);
    expect(store.schedules[0].status).toBe("pending");
    expect(store.selectedDate).toBe("2024-01-15");
    expect(store.loading).toBe(false);
  });

  it("loadDaySchedules always loads the whole day, whatever the status filter", async () => {
    const store = useMedicationsModuleStore();
    listSchedules.mockResolvedValue([]);

    store.filterStatus = "pending";
    await store.loadDaySchedules("2024-01-15");

    expect(listSchedules).toHaveBeenCalledWith({ date: "2024-01-15" });
  });

  it("the filter only changes the list, never the day totals", async () => {
    const store = useMedicationsModuleStore();
    listSchedules.mockResolvedValue([
      schedule({ id: 1, status: "pending" }),
      schedule({ id: 2, status: "late" }),
      schedule({ id: 3, status: "late" }),
      schedule({ id: 4, status: "administered" }),
      schedule({ id: 5, status: "cancelled" }),
    ]);
    await store.loadDaySchedules("2024-01-15");
    listSchedules.mockClear();

    for (const [filter, ids] of [
      ["all", [1, 2, 3, 4, 5]],
      ["pending", [1]],
      ["late", [2, 3]],
      ["administered", [4]],
    ] as const) {
      store.setFilterStatus(filter);
      expect(store.schedules.map((s) => s.id)).toEqual(ids);
      expect(store.lateSchedules).toHaveLength(2);
      expect(store.pendingSchedules).toHaveLength(3);
      expect(store.administeredSchedules).toHaveLength(1);
    }
    expect(listSchedules).not.toHaveBeenCalled();
  });

  it("confirmSchedule marks schedule as administered in state", async () => {
    const store = useMedicationsModuleStore();
    store.daySchedules = [schedule()];
    confirmSchedule.mockResolvedValue(
      schedule({
        status: "administered",
        administered_at: "2024-01-15T08:05:00Z",
        administered_by: 1,
      }),
    );

    await store.confirmSchedule(10);

    expect(confirmSchedule).toHaveBeenCalledWith(10);
    expect(store.schedules[0].status).toBe("administered");
    expect(store.schedules[0].administered_by).toBe(1);
  });

  it("cancelSchedule updates status to cancelled", async () => {
    const store = useMedicationsModuleStore();
    store.daySchedules = [schedule()];
    cancelSchedule.mockResolvedValue(
      schedule({
        status: "cancelled",
        notes: "Paciente em jejum",
      }),
    );

    await store.cancelSchedule(10, "Paciente em jejum");

    expect(cancelSchedule).toHaveBeenCalledWith(10, "Paciente em jejum");
    expect(store.schedules[0].status).toBe("cancelled");
  });

  it("loadStockAndCatalog populates medications without asking for storage locations (TASK-761)", async () => {
    const store = useMedicationsModuleStore();
    listMedications.mockResolvedValue([schedule().medication]);
    listStorageLocations.mockClear();

    await store.loadStockAndCatalog();

    expect(store.medications).toHaveLength(1);
    expect(store.medications[0].name).toBe("Losartana");
    expect(listStorageLocations).not.toHaveBeenCalled();
  });

  it("loadStorageLocations populates the storage locations", async () => {
    const store = useMedicationsModuleStore();
    listStorageLocations.mockResolvedValue([
      { id: 1, facility_id: 1, name: "Armário A1", code: "cabinet_a1", description: null, icon: "shelves", is_active: true, created_at: null, updated_at: null, deleted_at: null },
    ]);

    await store.loadStorageLocations();

    expect(store.storageLocations).toHaveLength(1);
    expect(store.storageLocations[0].code).toBe("cabinet_a1");
    expect(store.activeStorageLocations).toHaveLength(1);
  });

  it("loadStockAlerts populates stock alerts and tracks active medication ids", async () => {
    const store = useMedicationsModuleStore();
    listStockAlerts.mockResolvedValue([
      {
        id: 1,
        medication_id: 5,
        facility_id: 1,
        triggered_at: "2024-01-15T08:00:00Z",
        resolved_at: null,
        status: "active",
        stock_at_trigger: 4,
        created_at: "",
        updated_at: "",
      },
    ]);
    store.medications = [{ ...schedule().medication, id: 5 } as never];

    await store.loadStockAlerts();

    expect(store.stockAlerts).toHaveLength(1);
    expect(store.lowStockCount).toBe(1);
  });

  it("loadDaySchedules sets localized error on failure", async () => {
    const store = useMedicationsModuleStore();
    listSchedules.mockRejectedValue({
      response: { data: { message: "This operation is not authorized." } },
    });

    await store.loadDaySchedules("2024-01-15");

    expect(store.error).toBe(
      "Você não tem permissão para realizar esta ação.",
    );
  });

  it("loadStockAndCatalog walks every page of a catalog with more than 20 items", async () => {
    const all = Array.from({ length: 55 }, (_, n) => ({ ...schedule().medication, id: n + 1 }));
    listMedications.mockImplementation(async (params?: { page?: number }) =>
      all.slice(((params?.page ?? 1) - 1) * 20, (params?.page ?? 1) * 20),
    );
    const store = useMedicationsModuleStore();

    await store.loadStockAndCatalog();

    expect(store.medications).toHaveLength(55);
    expect(store.medications.map((m) => m.id)).toContain(55);
  });
});
