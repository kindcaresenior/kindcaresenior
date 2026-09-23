import { ref } from "vue";
import { defineStore } from "pinia";
import {
  addAllergy,
  listAllergies,
  removeAllergy,
  type Allergy,
  type AllergyPayload,
} from "./api";
import { extractApiError } from "@/shared/errors";

export const useAllergiesStore = defineStore("allergies", () => {
  const allergies = ref<Allergy[]>([]);
  const loading = ref(false);
  const error = ref<string | null>(null);

  const loadAll = async (residentId: number) => {
    loading.value = true;
    error.value = null;
    try {
      allergies.value = await listAllergies(residentId);
    } catch (e) {
      error.value = extractApiError(e, "Erro ao carregar alergias");
    } finally {
      loading.value = false;
    }
  };

  const add = async (residentId: number, payload: AllergyPayload) => {
    loading.value = true;
    error.value = null;
    try {
      const allergy = await addAllergy(residentId, payload);
      allergies.value.push(allergy);
      return allergy;
    } catch (e) {
      error.value = extractApiError(e, "Erro ao adicionar alergia");
      throw e;
    } finally {
      loading.value = false;
    }
  };

  const clearError = () => {
    error.value = null;
  };

  const remove = async (residentId: number, allergyId: number) => {
    loading.value = true;
    error.value = null;
    try {
      await removeAllergy(residentId, allergyId);
      allergies.value = allergies.value.filter((a) => a.id !== allergyId);
    } catch (e) {
      error.value = extractApiError(e, "Erro ao remover alergia");
      throw e;
    } finally {
      loading.value = false;
    }
  };

  return { allergies, loading, error, loadAll, clearError, add, remove };
});