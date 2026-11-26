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
import { extractApiErrorLocalized, type Translator } from "@/shared/errors";
import { i18n } from "@/i18n";
import { createRequestScope } from "@/shared/request-scope";

// O store não pode chamar `useTranslator()` (exige um componente ativo), mas a
// instância global do vue-i18n é a MESMA que `useI18n()` devolve dentro de um
// componente — então o erro é traduzido no idioma ativo. O texto já sai
// traduzido para o `ref`, como em qualquer outra tela.
const translator: Translator = { t: i18n.global.t, te: i18n.global.te };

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
      activeCountError.value = translator.t("residents.messages.activeCountError");
      activeCount.value = null;
    } finally {
      activeCountLoading.value = false;
    }
  };

  let latestListRequest = 0;

  const loadAll = async (
    page: number = 1,
    search?: string,
    filters?: { status?: string; care_status?: string; birthday_period?: "today" | "week" | "month" },
  ) => {
    const request = ++latestListRequest;
    loading.value = true;
    error.value = null;
    try {
      let result = await listResidents(page, { search, ...filters });
      if (request !== latestListRequest) return;
      const lastPage = Math.max(1, result.last_page || 1);
      if (result.data.length === 0 && page > lastPage) {
        result = await listResidents(lastPage, { search, ...filters });
        if (request !== latestListRequest) return;
      }
      residents.value = result.data.map(fromApiResident);
      pagination.value = {
        page: result.current_page ?? page,
        total: result.total || 0,
        per_page: result.per_page || 20,
        last_page: result.last_page || 1,
      };
    } catch (e) {
      if (request === latestListRequest) {
        error.value = extractApiErrorLocalized(translator, e, "residents.messages.loadError");
      }
    } finally {
      if (request === latestListRequest) loading.value = false;
    }
  };

  const detailScope = createRequestScope();
  const setResident = (id: number) => {
    if (detailScope.activate(id)) {
      currentResident.value = null;
      error.value = null;
      loading.value = true;
    }
  };

  const loadOne = async (id: number) => {
    setResident(id);
    const current = detailScope.beginRead();
    loading.value = true;
    error.value = null;
    try {
      const apiResident = await getResident(id);
      const resident = fromApiResident(apiResident);
      if (current()) currentResident.value = resident;
      return resident;
    } catch (e) {
      if (current()) error.value = extractApiErrorLocalized(translator, e, "residents.messages.loadOneError");
      throw e;
    } finally {
      if (current()) loading.value = false;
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
      error.value = extractApiErrorLocalized(translator, e, "residents.messages.createError");
      throw e;
    } finally {
      loading.value = false;
    }
  };

  const update = async (id: number, payload: Partial<ResidentPayload>) => {
    const current = detailScope.snapshot();
    loading.value = true;
    error.value = null;
    try {
      const apiResident = await updateResident(id, payload);
      const resident = fromApiResident(apiResident);
      const index = residents.value.findIndex((r) => r.id === id);
      if (index !== -1) {
        residents.value[index] = resident;
      }
      if (current() && detailScope.entityId.value === id) currentResident.value = resident;
      return resident;
    } catch (e) {
      if (current()) error.value = extractApiErrorLocalized(translator, e, "residents.messages.updateError");
      throw e;
    } finally {
      if (current()) loading.value = false;
    }
  };

  const clearCurrent = () => {
    detailScope.clear();
    currentResident.value = null;
    loading.value = false;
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
      error.value = extractApiErrorLocalized(translator, e, "residents.messages.deleteError");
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
    setResident,
    create,
    update,
    remove,
    clearCurrent,
    patchPhotoUrl,
  };
});