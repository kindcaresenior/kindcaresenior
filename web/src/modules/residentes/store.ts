import { ref } from "vue";
import { defineStore } from "pinia";
import {
  createResident,
  deleteResident,
  getResident,
  listResidents,
  updateResident,
  type Resident,
  type ResidentPayload,
} from "./api";

export const useResidentsStore = defineStore("residents", () => {
  const residents = ref<Resident[]>([]);
  const currentResident = ref<Resident | null>(null);
  const pagination = ref({
    page: 1,
    total: 0,
    per_page: 20,
    last_page: 0,
  });
  const loading = ref(false);
  const error = ref<string | null>(null);

  // Contagem de residentes ativos (card do dashboard) — dado real da API.
  const activeCount = ref<number | null>(null);
  const activeCountLoading = ref(false);
  const activeCountError = ref<string | null>(null);

  const fetchActiveCount = async () => {
    activeCountLoading.value = true;
    activeCountError.value = null;
    try {
      const result = await listResidents(1, { status: "active" });
      activeCount.value = result.total;
    } catch (e: any) {
      activeCountError.value =
        e.response?.data?.message || "Erro ao carregar contagem de residentes";
      activeCount.value = null;
    } finally {
      activeCountLoading.value = false;
    }
  };

  const loadAll = async (
    page: number = 1,
    search?: string,
    filters?: { status?: string; care_status?: string },
  ) => {
    loading.value = true;
    error.value = null;
    try {
      const result = await listResidents(page, { search, ...filters });
      residents.value = result.data;
      pagination.value = {
        page: result.current_page ?? page,
        total: result.total || 0,
        per_page: result.per_page || 20,
        last_page: result.last_page || 1,
      };
    } catch (e: any) {
      error.value = e.response?.data?.message || "Erro ao carregar residentes";
    } finally {
      loading.value = false;
    }
  };

  const loadOne = async (id: number) => {
    loading.value = true;
    error.value = null;
    try {
      const resident = await getResident(id);
      currentResident.value = resident;
      return resident;
    } catch (e: any) {
      error.value = e.response?.data?.message || "Erro ao carregar residente";
      throw e;
    } finally {
      loading.value = false;
    }
  };

  const create = async (payload: ResidentPayload) => {
    loading.value = true;
    error.value = null;
    try {
      const resident = await createResident(payload);
      residents.value.unshift(resident);
      return resident;
    } catch (e: any) {
      error.value =
        e.response?.data?.errors
          ? Object.values(e.response.data.errors).flat(Infinity).join(", ")
          : e.response?.data?.message ||
          "Erro ao criar residente";
      throw e;
    } finally {
      loading.value = false;
    }
  };

  const update = async (id: number, payload: ResidentPayload) => {
    loading.value = true;
    error.value = null;
    try {
      const resident = await updateResident(id, payload);
      const index = residents.value.findIndex((r) => r.id === id);
      if (index !== -1) {
        residents.value[index] = resident;
      }
      currentResident.value = resident;
      return resident;
    } catch (e: any) {
      error.value =
        e.response?.data?.errors
          ? Object.values(e.response.data.errors).flat(Infinity).join(", ")
          : e.response?.data?.message ||
          "Erro ao atualizar residente";
      throw e;
    } finally {
      loading.value = false;
    }
  };

  const clearCurrent = () => {
    currentResident.value = null;
  };

  const remove = async (id: number) => {
    loading.value = true;
    error.value = null;
    try {
      await deleteResident(id);
      residents.value = residents.value.filter((r) => r.id !== id);
      if (currentResident.value?.id === id) {
        currentResident.value = null;
      }
    } catch (e: any) {
      error.value = e.response?.data?.message || "Erro ao excluir residente";
      throw e;
    } finally {
      loading.value = false;
    }
  };

  return {
    residents,
    currentResident,
    pagination,
    loading,
    error,
    activeCount,
    activeCountLoading,
    activeCountError,
    fetchActiveCount,
    loadAll,
    loadOne,
    create,
    update,
    remove,
    clearCurrent,
  };
});
