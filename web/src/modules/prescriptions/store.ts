import { ref } from "vue";
import { defineStore } from "pinia";
import {
  administerPrn,
  listMedicationSchedules,
  listMedications,
  listPrescriptions,
  updateMedicationSchedule,
  updatePrescription,
  type Medication,
  type MedicationSchedule,
  type Prescription,
} from "./api";
import { extractApiErrorLocalized, type Translator } from "@/shared/errors";
import { i18n } from "@/i18n";
import { createRequestScope } from "@/shared/request-scope";
import { doseTooEarlyMessage } from "@/modules/medications/dose-errors";

const translator: Translator = { t: i18n.global.t, te: i18n.global.te };

export const usePrescriptionsStore = defineStore("prescriptions", () => {
  const prescriptions = ref<Prescription[]>([]);
  const schedules = ref<MedicationSchedule[]>([]);
  const medicationsCatalog = ref<Medication[]>([]);
  const loading = ref(false);
  const error = ref<string | null>(null);
  const pendingAdministrationIds = ref<number[]>([]);
  const pendingSosIds = ref<number[]>([]);

  const scope = createRequestScope();
  const setResident = (id: number) => {
    if (!scope.activate(id)) return;
    prescriptions.value = [];
    schedules.value = [];
    medicationsCatalog.value = [];
    error.value = null;
    loading.value = true;
  };
  const operation = (id: number) => {
    if (scope.entityId.value === null) setResident(id);
    const snapshot = scope.snapshot();
    return () => snapshot() && scope.entityId.value === id;
  };

  const loadAll = async (residentId: number) => {
    setResident(residentId);
    const current = scope.beginRead();
    loading.value = true;
    error.value = null;
    try {
      const now = new Date();
      const today = [
        now.getFullYear(),
        String(now.getMonth() + 1).padStart(2, "0"),
        String(now.getDate()).padStart(2, "0"),
      ].join("-");
      const [prescriptionData, scheduleData, catalogData] = await Promise.all([
        listPrescriptions(residentId),
        listMedicationSchedules(today, residentId),
        listMedications(),
      ]);
      if (!current()) return;
      prescriptions.value = prescriptionData;
      schedules.value = scheduleData;
      medicationsCatalog.value = catalogData;
    } catch (e) {
      if (current()) error.value = extractApiErrorLocalized(translator, e, "prescriptions.messages.loadError");
    } finally {
      if (current()) loading.value = false;
    }
  };

  const confirmSchedule = async (scheduleId: number) => {
    const dose = schedules.value.find((s) => s.id === scheduleId);
    const id = scope.entityId.value;
    if (id === null || !dose || dose.resident_id !== id) return;
    const snapshot = scope.snapshot();
    const current = () => snapshot() && scope.entityId.value === id;
    if (pendingAdministrationIds.value.includes(scheduleId)) return;
    pendingAdministrationIds.value = [...pendingAdministrationIds.value, scheduleId];
    error.value = null;
    try {
      const updated = await updateMedicationSchedule(scheduleId, {
        status: "administered",
      });
      const index = schedules.value.findIndex((s) => s.id === scheduleId);
      if (current() && index !== -1) {
        schedules.value[index] = updated;
      }
      return updated;
    } catch (e) {
      const message = doseTooEarlyMessage(e) ?? extractApiErrorLocalized(translator, e, "prescriptions.messages.confirmError");
      const status = (e as { response?: { status?: number } }).response?.status;
      const residentId = schedules.value.find((s) => s.id === scheduleId)?.resident_id;
      if (current() && (status === 422 || status === 409) && residentId != null) await loadAll(residentId);
      if (current()) error.value = message;
      throw e;
    } finally {
      pendingAdministrationIds.value = pendingAdministrationIds.value.filter((id) => id !== scheduleId);
    }
  };

  const suspendPrescription = async (
    residentId: number,
    prescriptionId: number,
  ) => {
    const current = operation(residentId);
    if (!current()) throw new Error("Resident changed");
    loading.value = true;
    error.value = null;
    try {
      const updated = await updatePrescription(residentId, prescriptionId, {
        status: "suspended",
      });
      const index = prescriptions.value.findIndex((p) => p.id === prescriptionId);
      if (current() && index !== -1) {
        prescriptions.value[index] = updated;
      }
      return updated;
    } catch (e) {
      if (current()) error.value = extractApiErrorLocalized(translator, e, "prescriptions.messages.suspendError");
      throw e;
    } finally {
      if (current()) loading.value = false;
    }
  };

  const registerSosDose = async (
    residentId: number,
    prescriptionId: number,
  ) => {
    const current = operation(residentId);
    if (!current()) throw new Error("Resident changed");
    if (pendingSosIds.value.includes(prescriptionId)) return;
    pendingSosIds.value = [...pendingSosIds.value, prescriptionId];
    error.value = null;
    try {
      return await administerPrn(residentId, prescriptionId);
    } catch (e) {
      const message = extractApiErrorLocalized(translator, e, "prescriptions.messages.sosError");
      const status = (e as { response?: { status?: number } }).response?.status;
      if (current() && (status === 422 || status === 409)) await loadAll(residentId);
      if (current()) error.value = message;
      throw e;
    } finally {
      pendingSosIds.value = pendingSosIds.value.filter((id) => id !== prescriptionId);
    }
  };

  return {
    prescriptions,
    schedules,
    medicationsCatalog,
    loading,
    pendingAdministrationIds,
    pendingSosIds,
    error,
    residentId: scope.entityId,
    setResident,
    loadAll,
    confirmSchedule,
    suspendPrescription,
    registerSosDose,
  };
});
