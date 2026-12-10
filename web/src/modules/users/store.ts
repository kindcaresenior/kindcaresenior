import { ref } from "vue";
import { defineStore } from "pinia";
import {
  createUser as apiCreateUser,
  deleteUser,
  fetchUser,
  fetchUsers,
  updateUser as apiUpdateUser,
  resendInvitation as apiResendInvitation,
  revokeInvitation as apiRevokeInvitation,
  type User,
  type UserPayload,
} from "./api";
import { extractApiErrorLocalized, type Translator } from "@/shared/errors";
import { i18n } from "@/i18n";

const translator: Translator = { t: i18n.global.t, te: i18n.global.te };

export const useUsersStore = defineStore("users", () => {
  const items = ref<User[]>([]);
  const selected = ref<User | null>(null);
  const loading = ref(false);
  const error = ref<string | null>(null);

  // Only the latest list request may update the state: an older response
  // must never replace the list of the facility selected now.
  let loadRequest = 0;

  const loadAll = async (facilityId?: number | null) => {
    const request = ++loadRequest;
    loading.value = true;
    error.value = null;
    try {
      const users = await fetchUsers(facilityId);
      if (request === loadRequest) items.value = users;
    } catch (e) {
      if (request !== loadRequest) return;
      error.value = extractApiErrorLocalized(translator, e, "users.messages.loadError");
      items.value = [];
    } finally {
      if (request === loadRequest) loading.value = false;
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

  const replace = (user: User): User => {
    const index = items.value.findIndex((item) => item.id === user.id);
    if (index >= 0) items.value[index] = user;
    if (selected.value?.id === user.id) selected.value = user;
    return user;
  };

  // Convite por e-mail (TASK-781c): a API devolve o usuário com o novo estado.
  const resendInvitation = async (id: number) => replace(await apiResendInvitation(id));
  const revokeInvitation = async (id: number) => replace(await apiRevokeInvitation(id));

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
    resendInvitation,
    revokeInvitation,
  };
});