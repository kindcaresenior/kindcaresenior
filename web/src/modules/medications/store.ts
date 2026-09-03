import { ref, computed } from "vue";
import { defineStore } from "pinia";
import {
  cancelSchedule as apiCancelSchedule,
  confirmSchedule as apiConfirmSchedule,
  listMedications,
  listSchedules,
  listStockAlerts,
  type Medication,
  type MedicationSchedule,
  type MedicationStockAlert,
} from "./api";
import { extractApiError } from "@/shared/errors";

export const useMedicationsModuleStore = defineStore("medicationsModule", () => {
  const schedules = ref<MedicationSchedule[]>([]);
  const medications = ref<Medication[]>([]);
  const stockAlerts = ref<MedicationStockAlert[]>([]);
  const selectedDate = ref(new Date().toISOString().slice(0, 10));
  const filterStatus = ref<string>("all");
  const searchQuery = ref("");
  const loading = ref(false);
  const error = ref<string | null>(null);

  const pendingSchedules = computed(() =>
    schedules.value.filter((s) => s.status === "pending" || s.status === "late"),
  );

  const lateSchedules = computed(() =>
    schedules.value.filter((s) => s.status === "late"),
  );

  const administeredSchedules = computed(() =>
    schedules.value.filter((s) => s.status === "administered"),
  );

  const administrationRate = computed(() => {
    const total = schedules.value.length;
    if (total === 0) return 0;
    return Math.round((administeredSchedules.value.length / total) * 100);
  });

  const lowStockCount = computed(() => {
    const medicationIds = new Set(
      stockAlerts.value
        .filter((a) => a.status === "active")
        .map((a) => a.medication_id),
    );
    return medications.value.filter((m) => medicationIds.has(m.id)).length;
  });

  const loadDaySchedules = async (date?: string) => {
    if (date) selectedDate.value = date;
    loading.value = true;
    error.value = null;
    try {
      const params =
        filterStatus.value === "all"
          ? { date: selectedDate.value }
          : { date: selectedDate.value, status: filterStatus.value };
      schedules.value = await listSchedules(params);
    } catch (e) {
      error.value = extractApiError(e, "Erro ao carregar a agenda do dia");
    } finally {
      loading.value = false;
    }
  };

  const confirmSchedule = async (scheduleId: number) => {
    loading.value = true;
    error.value = null;
    try {
      const updated = await apiConfirmSchedule(scheduleId);
      const index = schedules.value.findIndex((s) => s.id === scheduleId);
      if (index !== -1) {
        schedules.value[index] = updated;
      }
      return updated;
    } catch (e) {
      error.value = extractApiError(e, "Erro ao confirmar administração da dose");
      throw e;
    } finally {
      loading.value = false;
    }
  };

  const cancelSchedule = async (scheduleId: number, notes: string) => {
    loading.value = true;
    error.value = null;
    try {
      const updated = await apiCancelSchedule(scheduleId, notes);
      const index = schedules.value.findIndex((s) => s.id === scheduleId);
      if (index !== -1) {
        schedules.value[index] = updated;
      }
      return updated;
    } catch (e) {
      error.value = extractApiError(e, "Erro ao cancelar a dose");
      throw e;
    } finally {
      loading.value = false;
    }
  };

  const loadStockAndCatalog = async () => {
    loading.value = true;
    error.value = null;
    try {
      medications.value = await listMedications();
    } catch (e) {
      error.value = extractApiError(e, "Erro ao carregar o catálogo de medicamentos");
    } finally {
      loading.value = false;
    }
  };

  const loadStockAlerts = async () => {
    loading.value = true;
    error.value = null;
    try {
      stockAlerts.value = await listStockAlerts();
    } catch (e) {
      error.value = extractApiError(e, "Erro ao carregar alertas de estoque");
    } finally {
      loading.value = false;
    }
  };

  const setFilterStatus = (status: string) => {
    filterStatus.value = status;
    void loadDaySchedules();
  };

  return {
    schedules,
    medications,
    stockAlerts,
    selectedDate,
    filterStatus,
    searchQuery,
    loading,
    error,
    pendingSchedules,
    lateSchedules,
    administeredSchedules,
    administrationRate,
    lowStockCount,
    loadDaySchedules,
    confirmSchedule,
    cancelSchedule,
    loadStockAndCatalog,
    loadStockAlerts,
    setFilterStatus,
  };
});
