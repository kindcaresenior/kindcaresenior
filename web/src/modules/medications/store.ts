import { ref, computed } from "vue";
import { defineStore } from "pinia";
import {
  cancelSchedule as apiCancelSchedule,
  confirmSchedule as apiConfirmSchedule,
  listMedications,
  listSchedules,
  listStockAlerts,
  listStorageLocations,
  type Medication,
  type MedicationSchedule,
  type MedicationStockAlert,
  type StorageLocation,
} from "./api";
import { extractApiErrorLocalized, type Translator } from "@/shared/errors";
import { i18n, withClock } from "@/i18n";
import { toIsoDateInput } from "@/shared/utils";

// Store não pode chamar `useTranslator()` (exige componente ativo); a instância
// global do vue-i18n é a mesma que `useI18n()` devolve dentro do componente, então
// o texto sai já traduzido para o `ref`.
// Arrow functions: `i18n.global.t` depende do `this` do composer, então não
// pode ser desreferenciado e guardado direto.
const translator: Translator = {
  t: (key, named) => i18n.global.t(key, named ?? {}),
  te: (key) => i18n.global.te(key),
};

/**
 * `dose_too_early` (422) carries the exact opening time; show it in the user's
 * locale instead of the generic message.
 */
function doseTooEarlyMessage(e: unknown): string | null {
  const data = (e as { response?: { data?: Record<string, unknown> } }).response?.data;
  if (data?.code !== "dose_too_early" || typeof data.administrable_at !== "string") return null;
  const opensAt = new Date(data.administrable_at);
  if (Number.isNaN(opensAt.getTime())) return null;
  return i18n.global.t("errors.api.doseTooEarlyAt", {
    time: i18n.global.d(opensAt, withClock(i18n.global.locale.value, { hour: "2-digit", minute: "2-digit" })),
    minutes: Number(data.early_minutes ?? 0),
  });
}

/** Hard stop for the page walk, so a misbehaving API can never loop forever. */
const MAX_CATALOG_PAGES = 200;

/**
 * The API paginates the catalog (20 per page). Walk the pages until one comes
 * back empty or adds nothing new, so no medication is left out of the lists.
 */
async function loadAllMedications(): Promise<Medication[]> {
  const byId = new Map<number, Medication>();
  for (let page = 1; page <= MAX_CATALOG_PAGES; page += 1) {
    const items = await listMedications({ page });
    const before = byId.size;
    for (const item of items) byId.set(item.id, item);
    if (items.length === 0 || byId.size === before) break;
  }
  return [...byId.values()];
}

export const useMedicationsModuleStore = defineStore("medicationsModule", () => {
  // O dia inteiro, sempre sem filtro de status: os cards de totais dependem
  // dele e não podem mudar quando o usuário filtra a lista.
  const daySchedules = ref<MedicationSchedule[]>([]);
  const medications = ref<Medication[]>([]);
  const storageLocations = ref<StorageLocation[]>([]);
  const stockAlerts = ref<MedicationStockAlert[]>([]);
  const selectedDate = ref(toIsoDateInput(new Date()));
  const filterStatus = ref<string>("all");
  const searchQuery = ref("");
  const loading = ref(false);
  const error = ref<string | null>(null);
  const pendingScheduleIds = ref<number[]>([]);

  // A lista mostrada: o dia filtrado pelo status escolhido.
  const schedules = computed(() =>
    filterStatus.value === "all"
      ? daySchedules.value
      : daySchedules.value.filter((s) => s.status === filterStatus.value),
  );

  const pendingSchedules = computed(() =>
    daySchedules.value.filter((s) => s.status === "pending" || s.status === "late"),
  );

  const lateSchedules = computed(() =>
    daySchedules.value.filter((s) => s.status === "late"),
  );

  const administeredSchedules = computed(() =>
    daySchedules.value.filter((s) => s.status === "administered"),
  );

  const administrationRate = computed(() => {
    const total = daySchedules.value.length;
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

  const activeStorageLocations = computed(() =>
    storageLocations.value.filter((l) => l.is_active),
  );

  const loadStorageLocations = async () => {
    loading.value = true;
    error.value = null;
    try {
      storageLocations.value = await listStorageLocations();
    } catch (e) {
      error.value = extractApiErrorLocalized(
        translator,
        e,
        "medications.messages.loadCatalogError",
      );
    } finally {
      loading.value = false;
    }
  };

  const loadDaySchedules = async (date?: string) => {
    if (date) selectedDate.value = date;
    loading.value = true;
    error.value = null;
    try {
      daySchedules.value = await listSchedules({ date: selectedDate.value });
    } catch (e) {
      error.value = extractApiErrorLocalized(translator, e, "medications.messages.loadScheduleError");
    } finally {
      loading.value = false;
    }
  };

  const confirmSchedule = async (scheduleId: number) => {
    if (pendingScheduleIds.value.includes(scheduleId)) return;
    pendingScheduleIds.value = [...pendingScheduleIds.value, scheduleId];
    loading.value = true;
    error.value = null;
    try {
      const updated = await apiConfirmSchedule(scheduleId);
      const index = daySchedules.value.findIndex((s) => s.id === scheduleId);
      if (index !== -1) {
        daySchedules.value[index] = updated;
      }
      return updated;
    } catch (e) {
      const message =
        doseTooEarlyMessage(e) ??
        extractApiErrorLocalized(translator, e, "medications.messages.confirmScheduleError");
      const status = (e as { response?: { status?: number } }).response?.status;
      if (status === 422 || status === 409) await loadDaySchedules();
      error.value = message;
      throw e;
    } finally {
      pendingScheduleIds.value = pendingScheduleIds.value.filter((id) => id !== scheduleId);
      loading.value = false;
    }
  };

  const cancelSchedule = async (scheduleId: number, notes: string) => {
    if (pendingScheduleIds.value.includes(scheduleId)) return;
    pendingScheduleIds.value = [...pendingScheduleIds.value, scheduleId];
    loading.value = true;
    error.value = null;
    try {
      const updated = await apiCancelSchedule(scheduleId, notes);
      const index = daySchedules.value.findIndex((s) => s.id === scheduleId);
      if (index !== -1) {
        daySchedules.value[index] = updated;
      }
      return updated;
    } catch (e) {
      const message = extractApiErrorLocalized(translator, e, "medications.messages.cancelScheduleError");
      const status = (e as { response?: { status?: number } }).response?.status;
      if (status === 422 || status === 409) await loadDaySchedules();
      error.value = message;
      throw e;
    } finally {
      pendingScheduleIds.value = pendingScheduleIds.value.filter((id) => id !== scheduleId);
      loading.value = false;
    }
  };

  const loadStockAndCatalog = async () => {
    loading.value = true;
    error.value = null;
    try {
      medications.value = await loadAllMedications();
      storageLocations.value = await listStorageLocations();
    } catch (e) {
      error.value = extractApiErrorLocalized(translator, e, "medications.messages.loadCatalogError");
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
      error.value = extractApiErrorLocalized(translator, e, "medications.messages.loadAlertsError");
    } finally {
      loading.value = false;
    }
  };

  // Só muda o que a lista mostra: o dia já está carregado por inteiro.
  const setFilterStatus = (status: string) => {
    filterStatus.value = status;
  };

  return {
    schedules,
    daySchedules,
    medications,
    storageLocations,
    activeStorageLocations,
    stockAlerts,
    selectedDate,
    filterStatus,
    searchQuery,
    loading,
    pendingScheduleIds,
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
    loadStorageLocations,
    loadStockAlerts,
    setFilterStatus,
  };
});
