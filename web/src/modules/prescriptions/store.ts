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

const translator: Translator = { t: i18n.global.t, te: i18n.global.te };

export const usePrescriptionsStore = defineStore("prescriptions", () => {
  const prescriptions = ref<Prescription[]>([]);
  const schedules = ref<MedicationSchedule[]>([]);
  const medicationsCatalog = ref<Medication[]>([]);
  const loading = ref(false);
  const error = ref<string | null>(null);
  const pendingAdministrationIds = ref<number[]>([]);
  const pendingSosIds = ref<number[]>([]);

  const loadAll = async (residentId: number) => {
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
      prescriptions.value = prescriptionData;
      schedules.value = scheduleData;
      medicationsCatalog.value = catalogData;
    } catch (e) {
      error.value = extractApiErrorLocalized(translator, e, "prescriptions.messages.loadError");
    } finally {
      loading.value = false;
    }
  };

  const confirmSchedule = async (scheduleId: number) => {
    if (pendingAdministrationIds.value.includes(scheduleId)) return;
    pendingAdministrationIds.value = [...pendingAdministrationIds.value, scheduleId];
    error.value = null;
    try {
      const updated = await updateMedicationSchedule(scheduleId, {
        status: "administered",
      });
      const index = schedules.value.findIndex((s) => s.id === scheduleId);
      if (index !== -1) {
        schedules.value[index] = updated;
      }
      return updated;
    } catch (e) {
      const message = extractApiErrorLocalized(translator, e, "prescriptions.messages.confirmError");
      const status = (e as { response?: { status?: number } }).response?.status;
      const residentId = schedules.value.find((s) => s.id === scheduleId)?.resident_id;
      if ((status === 422 || status === 409) && residentId != null) await loadAll(residentId);
      error.value = message;
      throw e;
    } finally {
      pendingAdministrationIds.value = pendingAdministrationIds.value.filter((id) => id !== scheduleId);
    }
  };

  const suspendPrescription = async (
    residentId: number,
    prescriptionId: number,
  ) => {
    loading.value = true;
    error.value = null;
    try {
      const updated = await updatePrescription(residentId, prescriptionId, {
        status: "suspended",
      });
      const index = prescriptions.value.findIndex((p) => p.id === prescriptionId);
      if (index !== -1) {
        prescriptions.value[index] = updated;
      }
      return updated;
    } catch (e) {
      error.value = extractApiErrorLocalized(translator, e, "prescriptions.messages.suspendError");
      throw e;
    } finally {
      loading.value = false;
    }
  };

  const registerSosDose = async (
    residentId: number,
    prescriptionId: number,
  ) => {
    if (pendingSosIds.value.includes(prescriptionId)) return;
    pendingSosIds.value = [...pendingSosIds.value, prescriptionId];
    error.value = null;
    try {
      return await administerPrn(residentId, prescriptionId);
    } catch (e) {
      const message = extractApiErrorLocalized(translator, e, "prescriptions.messages.sosError");
      const status = (e as { response?: { status?: number } }).response?.status;
      if (status === 422 || status === 409) await loadAll(residentId);
      error.value = message;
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
    loadAll,
    confirmSchedule,
    suspendPrescription,
    registerSosDose,
  };
});
