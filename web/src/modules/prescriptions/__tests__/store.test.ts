import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { createPinia, setActivePinia } from "pinia";

const listPrescriptions = vi.fn();
const listMedicationSchedules = vi.fn();
const listMedications = vi.fn();
const updateMedicationSchedule = vi.fn();
const updatePrescription = vi.fn();
const administerPrn = vi.fn();

vi.mock("../api", () => ({
  listPrescriptions: (...args: unknown[]) => listPrescriptions(...args),
  listMedicationSchedules: (...args: unknown[]) =>
    listMedicationSchedules(...args),
  listMedications: (...args: unknown[]) => listMedications(...args),
  updateMedicationSchedule: (...args: unknown[]) =>
    updateMedicationSchedule(...args),
  updatePrescription: (...args: unknown[]) => updatePrescription(...args),
  administerPrn: (...args: unknown[]) => administerPrn(...args),
}));

import { usePrescriptionsStore } from "../store";

describe("usePrescriptionsStore", () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    listPrescriptions.mockReset();
    listMedicationSchedules.mockReset();
    listMedications.mockReset();
    updateMedicationSchedule.mockReset();
    updatePrescription.mockReset();
    administerPrn.mockReset();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("loadAll populates prescriptions, schedules and medications catalog", async () => {
    const store = usePrescriptionsStore();
    listPrescriptions.mockResolvedValue([
      {
        id: 1,
        resident_id: 1,
        medication_id: 1,
        author_id: 1,
        prescribing_doctor: null,
        dosage: "50mg",
        route: "oral",
        frequency_type: "fixed",
        interval_hours: 12,
        first_dose_time: "08:00",
        frequency_times: ["08:00", "20:00"],
        start_date: "2024-01-01",
        end_date: null,
        instructions: null,
        status: "active",
        created_at: "",
        updated_at: "",
        deleted_at: null,
      },
    ]);
    listMedicationSchedules.mockResolvedValue([
      {
        id: 10,
        prescription_id: 1,
        resident_id: 1,
        medication_id: 1,
        scheduled_at: "2024-01-15T14:00:00Z",
        status: "pending",
        administered_at: null,
        administered_by: null,
        notes: null,
        created_at: "",
        updated_at: "",
      },
    ]);
    listMedications.mockResolvedValue([
      {
        id: 1,
        facility_id: 1,
        name: "Losartana",
        active_ingredient: null,
        form: "tablet",
        stock_quantity: 100,
        stock_unit: "unidade",
        minimum_stock_threshold: 10,
        status: "active",
        created_at: "",
        updated_at: "",
        deleted_at: null,
      },
    ]);

    await store.loadAll(1);

    expect(store.prescriptions).toHaveLength(1);
    expect(store.schedules).toHaveLength(1);
    expect(store.medicationsCatalog[0].name).toBe("Losartana");
    expect(store.loading).toBe(false);
  });

  it("loadAll sets localized error on failure", async () => {
    const store = usePrescriptionsStore();
    listPrescriptions.mockRejectedValue({
      response: { data: { message: "This operation is not authorized." } },
    });

    await store.loadAll(1);

    expect(store.error).toBe(
      "Você não tem permissão para realizar esta ação.",
    );
  });

  it("confirmSchedule marks schedule as administered in state", async () => {
    const store = usePrescriptionsStore();
    store.schedules = [
      {
        id: 10,
        prescription_id: 1,
        resident_id: 1,
        medication_id: 1,
        scheduled_at: "2024-01-15T14:00:00Z",
        status: "pending",
        administered_at: null,
        administered_by: null,
        notes: null,
        created_at: "",
        updated_at: "",
      },
    ];
    updateMedicationSchedule.mockResolvedValue({
      id: 10,
      prescription_id: 1,
      resident_id: 1,
      medication_id: 1,
      scheduled_at: "2024-01-15T14:00:00Z",
      status: "administered",
      administered_at: "2024-01-15T14:05:00Z",
      administered_by: 1,
      notes: null,
      created_at: "",
      updated_at: "",
    });

    await store.confirmSchedule(10);

    expect(store.schedules[0].status).toBe("administered");
    expect(store.schedules[0].administered_by).toBe(1);
  });

  it("suspendPrescription updates status to suspended", async () => {
    const store = usePrescriptionsStore();
    store.prescriptions = [
      {
        id: 1,
        resident_id: 1,
        medication_id: 1,
        author_id: 1,
        prescribing_doctor: null,
        dosage: "50mg",
        route: "oral",
        frequency_type: "fixed",
        interval_hours: 12,
        first_dose_time: "08:00",
        frequency_times: ["08:00", "20:00"],
        start_date: "2024-01-01",
        end_date: null,
        instructions: null,
        status: "active",
        created_at: "",
        updated_at: "",
        deleted_at: null,
      },
    ];
    updatePrescription.mockResolvedValue({
      id: 1,
      resident_id: 1,
      medication_id: 1,
      author_id: 1,
      prescribing_doctor: null,
      dosage: "50mg",
      route: "oral",
      frequency_type: "fixed",
      interval_hours: 12,
      first_dose_time: "08:00",
      frequency_times: ["08:00", "20:00"],
      start_date: "2024-01-01",
      end_date: null,
      instructions: null,
      status: "suspended",
      created_at: "",
      updated_at: "",
      deleted_at: null,
    });

    await store.suspendPrescription(1, 1);

    expect(store.prescriptions[0].status).toBe("suspended");
  });

  it("registerSosDose calls administer-prn API", async () => {
    const store = usePrescriptionsStore();
    administerPrn.mockResolvedValue({
      id: 20,
      prescription_id: 2,
      resident_id: 1,
      medication_id: 2,
      scheduled_at: "2024-01-15T16:00:00Z",
      status: "administered",
      administered_at: "2024-01-15T16:00:00Z",
      administered_by: 1,
      notes: null,
      created_at: "",
      updated_at: "",
    });

    const result = await store.registerSosDose(1, 2);

    expect(administerPrn).toHaveBeenCalledWith(1, 2);
    expect(result.status).toBe("administered");
  });

  it("loadAll uses the local calendar date for today's schedules", async () => {
    const store = usePrescriptionsStore();
    listPrescriptions.mockResolvedValue([]);
    listMedicationSchedules.mockResolvedValue([]);
    listMedications.mockResolvedValue([]);

    vi.setSystemTime(new Date("2026-01-01T22:30:00-03:00"));
    try {
      await store.loadAll(1);

      const now = new Date();
      const pad = (n: number) => String(n).padStart(2, "0");
      const localToday = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;

      expect(listMedicationSchedules).toHaveBeenCalledWith(localToday, 1);
    } finally {
      vi.useRealTimers();
    }
  });
});
