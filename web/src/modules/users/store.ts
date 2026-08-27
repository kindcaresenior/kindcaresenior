import { ref } from "vue";
import { defineStore } from "pinia";
import {
  createUser as apiCreateUser,
  deleteUser,
  fetchUser,
  fetchUsers,
  updateUser as apiUpdateUser,
  type User,
  type UserPayload,
} from "./api";

export const useUsersStore = defineStore("users", () => {
  const items = ref<User[]>([]);
  const selected = ref<User | null>(null);
  const loading = ref(false);
  const error = ref<string | null>(null);

  const loadAll = async () => {
    loading.value = true;
    error.value = null;
    try {
      items.value = await fetchUsers();
    } catch {
      error.value = "Não foi possível carregar os usuários.";
      items.value = [];
    } finally {
      loading.value = false;
    }
  };

  const loadOne = async (id: number) => {
    selected.value = await fetchUser(id);
    return selected.value;
  };

  const create = async (payload: UserPayload): Promise<User> => {
    const user = await apiCreateUser(payload);
    items.value = [user, ...items.value];
    return user;
  };

  const update = async (id: number, payload: Partial<UserPayload>): Promise<User> => {
    const user = await apiUpdateUser(id, payload);
    const index = items.value.findIndex((item) => item.id === id);
    if (index >= 0) {
      items.value[index] = user;
    }
    return user;
  };

  const setStatus = (id: number, status: "active" | "inactive") => update(id, { status });

  const remove = async (id: number) => {
    await deleteUser(id);
    items.value = items.value.filter((item) => item.id !== id);
  };

  return {
    items,
    selected,
    loading,
    error,
    loadAll,
    loadOne,
    create,
    update,
    setStatus,
    remove,
  };
});
