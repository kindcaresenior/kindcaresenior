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
import { i18n } from "@/i18n";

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

  it("evita dois registros SOS simultâneos", async () => {
    const store = usePrescriptionsStore();
    store.setResident(1);
    store.loading = false;
    let resolve!: (value: unknown) => void;
    administerPrn.mockReturnValue(new Promise((done) => { resolve = done; }));
    const first = store.registerSosDose(1, 2);
    expect(store.loading).toBe(false);
    expect(store.pendingSosIds).toEqual([2]);
    await store.registerSosDose(1, 2);
    expect(administerPrn).toHaveBeenCalledTimes(1);
    resolve({ id: 9 });
    await first;
    expect(store.pendingSosIds).toEqual([]);
  });

  it("impede duas administrações simultâneas da mesma dose", async () => {
    const store = usePrescriptionsStore();
    store.setResident(1);
    store.loading = false;
    let resolve!: (value: unknown) => void;
    updateMedicationSchedule.mockReturnValue(new Promise((done) => { resolve = done; }));
    store.schedules = [{ id: 10, resident_id: 1, prescription_id: 2, medication_id: 3, dose_quantity: null, scheduled_at: "2026-01-01", status: "pending", administered_at: null, administered_by: null, notes: null, created_at: "", updated_at: "" }];
    const first = store.confirmSchedule(10);
    expect(store.loading).toBe(false);
    expect(store.pendingAdministrationIds).toEqual([10]);
    await store.confirmSchedule(10);
    expect(updateMedicationSchedule).toHaveBeenCalledTimes(1);
    resolve({ id: 10, status: "administered" });
    await first;
  });

  it.each([422, 409])("recarrega após %s ao administrar e preserva o erro se a recarga falhar", async (status) => {
    const store = usePrescriptionsStore();
    store.setResident(1);
    store.loading = false;
    store.schedules = [{ id: 10, resident_id: 1, prescription_id: 2, medication_id: 3, dose_quantity: null, scheduled_at: "2026-01-01", status: "pending", administered_at: null, administered_by: null, notes: null, created_at: "", updated_at: "" }];
    const message = status === 422 ? "This status change is not allowed for the current schedule status." : "The medication data changed. Reload and try again.";
    const error = { response: { status, data: status === 422 ? { errors: { status: [message] } } : { message } } };
    updateMedicationSchedule.mockRejectedValue(error);
    listPrescriptions.mockRejectedValue(new Error("reload failed"));
    await expect(store.confirmSchedule(10)).rejects.toEqual(error);
    expect(listPrescriptions).toHaveBeenCalledWith(1);
    expect(store.error).toContain(status === 422 ? "Esta dose não pode" : "Os dados do medicamento mudaram");
    expect(store.loading).toBe(false);
  });

  it.each([422, 409])("preserva o erro %s de administração após recarga bem-sucedida", async (status) => {
    const store = usePrescriptionsStore();
    store.setResident(1);
    store.loading = false;
    store.schedules = [{ id: 10, resident_id: 1, prescription_id: 2, medication_id: 3, dose_quantity: null, scheduled_at: "2026-01-01", status: "pending", administered_at: null, administered_by: null, notes: null, created_at: "", updated_at: "" }];
    const message = status === 422 ? "This status change is not allowed for the current schedule status." : "The medication data changed. Reload and try again.";
    const error = { response: { status, data: status === 422 ? { errors: { status: [message] } } : { message } } };
    updateMedicationSchedule.mockRejectedValue(error);
    listPrescriptions.mockResolvedValue([]);
    listMedicationSchedules.mockResolvedValue([]);
    listMedications.mockResolvedValue([]);
    await expect(store.confirmSchedule(10)).rejects.toEqual(error);
    expect(store.schedules).toEqual([]);
    expect(store.error).toContain(status === 422 ? "Esta dose não pode" : "Os dados do medicamento mudaram");
    expect(store.loading).toBe(false);
  });

  it("shows the opening time for a dose_too_early response after reload", async () => {
    const store = usePrescriptionsStore();
    store.setResident(1);
    store.loading = false;
    store.schedules = [{ id: 10, resident_id: 1, prescription_id: 2, medication_id: 3, dose_quantity: null, scheduled_at: "2026-11-22T12:00:00Z", status: "pending", administered_at: null, administered_by: null, notes: null, created_at: "", updated_at: "" }];
    const failure = { response: { status: 422, data: { code: "dose_too_early", message: "This dose cannot be administered before its scheduled time.", administrable_at: "2026-11-22T11:45:00Z", early_minutes: 15 } } };
    updateMedicationSchedule.mockRejectedValue(failure);
    listPrescriptions.mockResolvedValue([]);
    listMedicationSchedules.mockResolvedValue([]);
    listMedications.mockResolvedValue([]);
    await expect(store.confirmSchedule(10)).rejects.toEqual(failure);
    expect(store.error).toMatch(/a partir das \d{2}:\d{2} \(15 min antes do horário\)/);
  });

  it("localizes the early-dose opening time in English", async () => {
    const previousLocale = i18n.global.locale.value;
    i18n.global.locale.value = "en";
    try {
      const store = usePrescriptionsStore();
      store.setResident(1);
      store.loading = false;
      store.schedules = [{ id: 10, resident_id: 1, prescription_id: 2, medication_id: 3, dose_quantity: null, scheduled_at: "2026-11-22T12:00:00Z", status: "pending", administered_at: null, administered_by: null, notes: null, created_at: "", updated_at: "" }];
      const failure = { response: { status: 422, data: { code: "dose_too_early", administrable_at: "2026-11-22T11:45:00Z", early_minutes: 15 } } };
      updateMedicationSchedule.mockRejectedValue(failure);
      listPrescriptions.mockResolvedValue([]);
      listMedicationSchedules.mockResolvedValue([]);
      listMedications.mockResolvedValue([]);
      await expect(store.confirmSchedule(10)).rejects.toEqual(failure);
      expect(store.error).toContain("15 min before the scheduled time");
    } finally {
      i18n.global.locale.value = previousLocale;
    }
  });

  it("preserva o erro SOS se a recarga falhar", async () => {
    const store = usePrescriptionsStore();
    store.setResident(1);
    store.loading = false;
    const error = { response: { status: 409, data: { message: "A PRN dose for this prescription was already registered at this time." } } };
    administerPrn.mockRejectedValue(error);
    listPrescriptions.mockRejectedValue(new Error("reload failed"));
    await expect(store.registerSosDose(1, 2)).rejects.toEqual(error);
    expect(store.error).toBe("Esta dose SOS já foi registrada neste instante.");
    expect(store.loading).toBe(false);
  });

  it("loadAll populates prescriptions, schedules and medications catalog", async () => {
    const store = usePrescriptionsStore();
    store.setResident(1);
    store.loading = false;
    listPrescriptions.mockResolvedValue([
      {
        id: 1,
        resident_id: 1,
        medication_id: 1, dose_quantity: null,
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
        medication_id: 1, dose_quantity: null,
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
    store.setResident(1);
    store.loading = false;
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
    store.setResident(1);
    store.loading = false;
    store.schedules = [
      {
        id: 10,
        prescription_id: 1,
        resident_id: 1,
        medication_id: 1, dose_quantity: null,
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
      medication_id: 1, dose_quantity: null,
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
    store.setResident(1);
    store.loading = false;
    store.prescriptions = [
      {
        id: 1,
        resident_id: 1,
        medication_id: 1, dose_quantity: null,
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
      medication_id: 1, dose_quantity: null,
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
    store.setResident(1);
    store.loading = false;
    administerPrn.mockResolvedValue({
      id: 20,
      prescription_id: 2,
      resident_id: 1,
      medication_id: 2, dose_quantity: null,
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
    expect(result?.status).toBe("administered");
  });

  it("loadAll uses the local calendar date for today's schedules", async () => {
    const store = usePrescriptionsStore();
    store.setResident(1);
    store.loading = false;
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
