import { ref } from "vue";
import { defineStore } from "pinia";
import {
  deleteFacility,
  fetchFacilities,
  fetchFacility,
  type Facility,
} from "./api";

export const useFacilitiesStore = defineStore("facilities", () => {
  const items = ref<Facility[]>([]);
  const selected = ref<Facility | null>(null);
  const loading = ref(false);

  const loadAll = async () => {
    loading.value = true;
    try {
      items.value = await fetchFacilities();
    } finally {
      loading.value = false;
    }
  };

  const loadOne = async (id: number) => {
    selected.value = await fetchFacility(id);
    return selected.value;
  };

  const remove = async (id: number) => {
    await deleteFacility(id);
    items.value = items.value.filter((item) => item.id !== id);
  };

  return { items, selected, loading, loadAll, loadOne, remove };
});
