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
import { extractApiError } from "@/shared/errors";

export const usePrescriptionsStore = defineStore("prescriptions", () => {
  const prescriptions = ref<Prescription[]>([]);
  const schedules = ref<MedicationSchedule[]>([]);
  const medicationsCatalog = ref<Medication[]>([]);
  const loading = ref(false);
  const error = ref<string | null>(null);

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
      error.value = extractApiError(
        e,
        "Erro ao carregar medicamentos do residente",
      );
    } finally {
      loading.value = false;
    }
  };

  const confirmSchedule = async (scheduleId: number) => {
    loading.value = true;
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
      error.value = extractApiError(
        e,
        "Erro ao confirmar administração da dose",
      );
      throw e;
    } finally {
      loading.value = false;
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
      error.value = extractApiError(
        e,
        "Erro ao suspender medicamento",
      );
      throw e;
    } finally {
      loading.value = false;
    }
  };

  const registerSosDose = async (
    residentId: number,
    prescriptionId: number,
  ) => {
    loading.value = true;
    error.value = null;
    try {
      return await administerPrn(residentId, prescriptionId);
    } catch (e) {
      error.value = extractApiError(
        e,
        "Erro ao registrar dose sob demanda",
      );
      throw e;
    } finally {
      loading.value = false;
    }
  };

  return {
    prescriptions,
    schedules,
    medicationsCatalog,
    loading,
    error,
    loadAll,
    confirmSchedule,
    suspendPrescription,
    registerSosDose,
  };
});
