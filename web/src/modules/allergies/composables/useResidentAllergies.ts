import { watch, type Ref } from "vue";
import { storeToRefs } from "pinia";
import { useAllergiesStore } from "../store";

export function useResidentAllergies(residentId: Ref<number> | number) {
  const store = useAllergiesStore();
  const { allergies, loading, error, readLoading, readError, loadedResidentId } = storeToRefs(store);

  const source = typeof residentId === "number" ? () => residentId : () => residentId.value;

  watch(source, (id) => {
    if (id) store.loadAll(id);
  }, { immediate: true });

  return { allergies, loading, error, readLoading, readError, loadedResidentId };
}