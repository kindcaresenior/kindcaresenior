import { computed, ref } from "vue";
import { defineStore } from "pinia";
import { addAllergy, listAllergies, removeAllergy, type Allergy, type AllergyPayload } from "./api";
import { extractApiErrorLocalized, type Translator } from "@/shared/errors";
import { i18n } from "@/i18n";
import { createRequestScope } from "@/shared/request-scope";

const translator: Translator = { t: i18n.global.t, te: i18n.global.te };

export const useAllergiesStore = defineStore("allergies", () => {
  const allergies = ref<Allergy[]>([]);
  const readLoading = ref(false);
  const readError = ref<string | null>(null);
  const loadedResidentId = ref<number | null>(null);
  const writeLoading = ref(false);
  const error = ref<string | null>(null);
  const loading = computed(() => readLoading.value || writeLoading.value);
  const scope = createRequestScope();
  let activeRead = false;

  const setResident = (id: number) => {
    if (!scope.activate(id)) return;
    allergies.value = [];
    activeRead = false;
    loadedResidentId.value = null;
    error.value = null;
    readError.value = null;
    readLoading.value = true;
    writeLoading.value = false;
  };

  const loadAll = async (residentId: number) => {
    setResident(residentId);
    const current = scope.beginRead();
    activeRead = true;
    readLoading.value = true;
    readError.value = null;
    loadedResidentId.value = null;
    error.value = null;
    try {
      const result = await listAllergies(residentId);
      if (current()) {
        allergies.value = result;
        loadedResidentId.value = residentId;
      }
    } catch (e) {
      if (current()) {
        readError.value = extractApiErrorLocalized(translator, e, "allergies.messages.loadError");
        error.value = readError.value;
      }
    } finally {
      if (current()) {
        activeRead = false;
        readLoading.value = false;
      }
    }
  };

  const operation = (residentId: number) => {
    if (scope.entityId.value === null) setResident(residentId);
    const snapshot = scope.snapshot();
    return () => snapshot() && scope.entityId.value === residentId;
  };

  const add = async (residentId: number, payload: AllergyPayload) => {
    const current = operation(residentId);
    if (!current()) throw new Error("Resident changed");
    writeLoading.value = true;
    error.value = null;
    try {
      const allergy = await addAllergy(residentId, payload);
      if (current()) {
        allergies.value.push(allergy);
        if (activeRead) void loadAll(residentId);
      }
      return allergy;
    } catch (e) {
      if (current())
        error.value = extractApiErrorLocalized(translator, e, "allergies.messages.createError");
      throw e;
    } finally {
      if (current()) writeLoading.value = false;
    }
  };

  const clearError = () => {
    error.value = null;
  };

  const remove = async (residentId: number, allergyId: number) => {
    const current = operation(residentId);
    if (!current()) throw new Error("Resident changed");
    writeLoading.value = true;
    error.value = null;
    try {
      await removeAllergy(residentId, allergyId);
      if (current()) {
        allergies.value = allergies.value.filter((a) => a.id !== allergyId);
        if (activeRead) void loadAll(residentId);
      }
    } catch (e) {
      if (current())
        error.value = extractApiErrorLocalized(translator, e, "allergies.messages.deleteError");
      throw e;
    } finally {
      if (current()) writeLoading.value = false;
    }
  };

  return {
    allergies,
    loading,
    error,
    readLoading,
    readError,
    loadedResidentId,
    residentId: scope.entityId,
    setResident,
    loadAll,
    clearError,
    add,
    remove,
  };
});
