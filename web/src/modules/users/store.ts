import { ref } from "vue";
import { defineStore } from "pinia";
import { deleteUser, fetchUser, fetchUsers, type User } from "./api";

export const useUsersStore = defineStore("users", () => {
  const items = ref<User[]>([]);
  const selected = ref<User | null>(null);
  const loading = ref(false);

  const loadAll = async () => {
    loading.value = true;
    try {
      items.value = await fetchUsers();
    } finally {
      loading.value = false;
    }
  };

  const loadOne = async (id: number) => {
    selected.value = await fetchUser(id);
    return selected.value;
  };

  const remove = async (id: number) => {
    await deleteUser(id);
    items.value = items.value.filter((item) => item.id !== id);
  };

  return { items, selected, loading, loadAll, loadOne, remove };
});
