import { ref } from "vue";
import { defineStore } from "pinia";
import {
  addAllergy,
  listAllergies,
  removeAllergy,
  type Allergy,
  type AllergyPayload,
} from "./api";
import { extractApiErrorLocalized, type Translator } from "@/shared/errors";
import { i18n } from "@/i18n";

const translator: Translator = { t: i18n.global.t, te: i18n.global.te };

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
      error.value = extractApiErrorLocalized(translator, e, "allergies.messages.loadError");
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
      error.value = extractApiErrorLocalized(translator, e, "allergies.messages.createError");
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
      error.value = extractApiErrorLocalized(translator, e, "allergies.messages.deleteError");
      throw e;
    } finally {
      loading.value = false;
    }
  };

  return { allergies, loading, error, loadAll, clearError, add, remove };
});