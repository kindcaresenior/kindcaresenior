import { ref } from "vue";
import { defineStore } from "pinia";
import {
  createHealthRecord,
  deleteHealthRecord,
  listHealthRecords,
  updateHealthRecord,
  type HealthRecord,
  type HealthRecordPayload,
} from "./api";
import { extractApiError } from "@/shared/errors";

export const useHealthRecordsStore = defineStore("healthRecords", () => {
  const records = ref<HealthRecord[]>([]);
  const loading = ref(false);
  const error = ref<string | null>(null);

  const loadAll = async (residentId: number) => {
    loading.value = true;
    error.value = null;
    try {
      records.value = await listHealthRecords(residentId);
    } catch (e) {
      error.value = extractApiError(e, "Erro ao carregar histórico de saúde");
    } finally {
      loading.value = false;
    }
  };

  const create = async (residentId: number, payload: HealthRecordPayload) => {
    loading.value = true;
    error.value = null;
    try {
      const record = await createHealthRecord(residentId, payload);
      records.value.unshift(record);
      return record;
    } catch (e) {
      error.value = extractApiError(e, "Erro ao criar registro de saúde");
      throw e;
    } finally {
      loading.value = false;
    }
  };

  const update = async (
    residentId: number,
    recordId: number,
    payload: HealthRecordPayload,
  ) => {
    loading.value = true;
    error.value = null;
    try {
      const record = await updateHealthRecord(residentId, recordId, payload);
      const index = records.value.findIndex((r) => r.id === recordId);
      if (index !== -1) {
        records.value[index] = record;
      }
      return record;
    } catch (e) {
      error.value = extractApiError(e, "Erro ao atualizar registro de saúde");
      throw e;
    } finally {
      loading.value = false;
    }
  };

  const clearError = () => {
    error.value = null;
  };

  const remove = async (residentId: number, recordId: number) => {
    loading.value = true;
    error.value = null;
    try {
      await deleteHealthRecord(residentId, recordId);
      records.value = records.value.filter((r) => r.id !== recordId);
    } catch (e) {
      error.value = extractApiError(e, "Erro ao excluir registro de saúde");
      throw e;
    } finally {
      loading.value = false;
    }
  };

  return { records, loading, error, loadAll, clearError, create, update, remove };
});