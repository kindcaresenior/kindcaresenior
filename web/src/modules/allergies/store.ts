import { ref } from "vue";
import { defineStore } from "pinia";
import {
  addAllergy,
  listAllergies,
  removeAllergy,
  type Allergy,
  type AllergyPayload,
} from "./api";

function extractError(e: unknown, fallback: string): string {
  const err = e as {
    response?: { data?: { errors?: Record<string, string[]>; message?: string } };
  };
  if (err.response?.data?.errors) {
    return Object.values(err.response.data.errors).flat(Infinity).join(", ");
  }
  return err.response?.data?.message || fallback;
}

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
      error.value = extractError(e, "Erro ao carregar alergias");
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
      error.value = extractError(e, "Erro ao adicionar alergia");
      throw e;
    } finally {
      loading.value = false;
    }
  };

  const remove = async (residentId: number, allergyId: number) => {
    loading.value = true;
    error.value = null;
    try {
      await removeAllergy(residentId, allergyId);
      allergies.value = allergies.value.filter((a) => a.id !== allergyId);
    } catch (e) {
      error.value = extractError(e, "Erro ao remover alergia");
      throw e;
    } finally {
      loading.value = false;
    }
  };

  return { allergies, loading, error, loadAll, add, remove };
});