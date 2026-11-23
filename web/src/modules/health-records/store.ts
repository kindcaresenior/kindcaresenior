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
import { extractApiErrorLocalized, type Translator } from "@/shared/errors";
import { i18n } from "@/i18n";
import { createRequestScope } from "@/shared/request-scope";

const translator: Translator = { t: i18n.global.t, te: i18n.global.te };

export const useHealthRecordsStore = defineStore("healthRecords", () => {
  const records = ref<HealthRecord[]>([]);
  const loading = ref(false);
  const error = ref<string | null>(null);

  const scope = createRequestScope();
  const setResident = (id: number) => {
    if (!scope.activate(id)) return;
    records.value = [];
    error.value = null;
    loading.value = true;
  };

  const loadAll = async (residentId: number) => {
    setResident(residentId);
    const current = scope.beginRead();
    loading.value = true;
    error.value = null;
    try {
      const result = await listHealthRecords(residentId);
      if (current()) records.value = result;
    } catch (e) {
      if (current()) error.value = extractApiErrorLocalized(translator, e, "healthRecords.messages.loadError");
    } finally {
      if (current()) loading.value = false;
    }
  };

  const operation = (id: number) => {
    if (scope.entityId.value === null) setResident(id);
    const snapshot = scope.snapshot();
    return () => snapshot() && scope.entityId.value === id;
  };

  const create = async (residentId: number, payload: HealthRecordPayload) => {
    const current = operation(residentId);
    if (!current()) throw new Error("Resident changed");
    loading.value = true;
    error.value = null;
    try {
      const record = await createHealthRecord(residentId, payload);
      if (current()) records.value.unshift(record);
      return record;
    } catch (e) {
      if (current()) error.value = extractApiErrorLocalized(translator, e, "healthRecords.messages.createError");
      throw e;
    } finally {
      if (current()) loading.value = false;
    }
  };

  const update = async (
    residentId: number,
    recordId: number,
    payload: HealthRecordPayload,
  ) => {
    const current = operation(residentId);
    if (!current()) throw new Error("Resident changed");
    loading.value = true;
    error.value = null;
    try {
      const record = await updateHealthRecord(residentId, recordId, payload);
      const index = records.value.findIndex((r) => r.id === recordId);
      if (current() && index !== -1) {
        records.value[index] = record;
      }
      return record;
    } catch (e) {
      if (current()) error.value = extractApiErrorLocalized(translator, e, "healthRecords.messages.updateError");
      throw e;
    } finally {
      if (current()) loading.value = false;
    }
  };

  const clearError = () => {
    error.value = null;
  };

  const remove = async (residentId: number, recordId: number) => {
    const current = operation(residentId);
    if (!current()) throw new Error("Resident changed");
    loading.value = true;
    error.value = null;
    try {
      await deleteHealthRecord(residentId, recordId);
      if (current()) records.value = records.value.filter((r) => r.id !== recordId);
    } catch (e) {
      if (current()) error.value = extractApiErrorLocalized(translator, e, "healthRecords.messages.deleteError");
      throw e;
    } finally {
      if (current()) loading.value = false;
    }
  };

  return { records, loading, error, residentId: scope.entityId, setResident, loadAll, clearError, create, update, remove };
});