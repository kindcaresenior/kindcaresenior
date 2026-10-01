import { ref } from "vue";
import { defineStore } from "pinia";
import {
  createResident,
  deleteResident,
  getResident,
  listResidents,
  updateResident,
  type ResidentPayload,
} from "./api";
import { fromApiResident } from "./mappers/resident.mapper";
import type { ResidentModel } from "./domain";
import { extractApiError } from "@/shared/errors";

export const useResidentsStore = defineStore("residents", () => {
  const residents = ref<ResidentModel[]>([]);
  const currentResident = ref<ResidentModel | null>(null);
  const pagination = ref({
    page: 1,
    total: 0,
    per_page: 20,
    last_page: 0,
  });
  const loading = ref(false);
  const error = ref<string | null>(null);

  const activeCount = ref<number | null>(null);
  const activeCountLoading = ref(false);
  const activeCountError = ref<string | null>(null);

  const fetchActiveCount = async () => {
    activeCountLoading.value = true;
    activeCountError.value = null;
    try {
      const result = await listResidents(1, { status: "active" });
      activeCount.value = result.total;
    } catch {
      activeCountError.value = "Erro ao carregar contagem de residentes";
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
      residents.value = result.data.map(fromApiResident);
      pagination.value = {
        page: result.current_page ?? page,
        total: result.total || 0,
        per_page: result.per_page || 20,
        last_page: result.last_page || 1,
      };
    } catch (e) {
      error.value = extractApiError(e, "Erro ao carregar residentes");
    } finally {
      loading.value = false;
    }
  };

  const loadOne = async (id: number) => {
    loading.value = true;
    error.value = null;
    try {
      const apiResident = await getResident(id);
      const resident = fromApiResident(apiResident);
      currentResident.value = resident;
      return resident;
    } catch (e) {
      error.value = extractApiError(e, "Erro ao carregar residente");
      throw e;
    } finally {
      loading.value = false;
    }
  };

  const create = async (payload: ResidentPayload) => {
    loading.value = true;
    error.value = null;
    try {
      const apiResident = await createResident(payload);
      const resident = fromApiResident(apiResident);
      residents.value.unshift(resident);
      return resident;
    } catch (e) {
      error.value = extractApiError(e, "Erro ao criar residente");
      throw e;
    } finally {
      loading.value = false;
    }
  };

  const update = async (id: number, payload: ResidentPayload) => {
    loading.value = true;
    error.value = null;
    try {
      const apiResident = await updateResident(id, payload);
      const resident = fromApiResident(apiResident);
      const index = residents.value.findIndex((r) => r.id === id);
      if (index !== -1) {
        residents.value[index] = resident;
      }
      currentResident.value = resident;
      return resident;
    } catch (e) {
      error.value = extractApiError(e, "Erro ao atualizar residente");
      throw e;
    } finally {
      loading.value = false;
    }
  };

  const clearCurrent = () => {
    currentResident.value = null;
  };

  const patchPhotoUrl = (id: number, photoUrl: string | null) => {
    const inList = residents.value.find((r) => r.id === id);
    if (inList) {
      inList.photo_url = photoUrl;
    }
    if (currentResident.value?.id === id) {
      currentResident.value.photo_url = photoUrl;
    }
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
    } catch (e) {
      error.value = extractApiError(e, "Erro ao excluir residente");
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
    patchPhotoUrl,
  };
});