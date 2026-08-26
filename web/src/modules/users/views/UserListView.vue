<script setup lang="ts">
import { onMounted } from "vue";
import { useRouter } from "vue-router";
import { roleLabel, usePermission } from "@/shared/composables/usePermission";
import { useUsersStore } from "../store";

const router = useRouter();
const store = useUsersStore();
const { isAdmin } = usePermission();

onMounted(() => {
  if (isAdmin.value) {
    store.loadAll();
  }
});

const primaryRole = (roles: string[]) => (roles.length > 0 ? roles[0] : "");

const editUser = (id: number) => {
  router.push(`/usuarios/${id}/editar`);
};

const removeUser = async (id: number) => {
  await store.remove(id);
};
</script>

  <template>
    <section class="user-list px-6 py-10" v-if="isAdmin">
      <div class="flex items-center justify-between mb-6">
        <h1 class="headline-md text-on-surface">Usuários</h1>
        <button class="btn-primary" data-test="new-user" @click="router.push('/usuarios/novo')">
          Novo usuário
        </button>
      </div>

      <p v-if="store.loading" class="body-md text-on-surface-variant">Carregando...</p>

      <div v-else class="card overflow-x-auto">
        <table data-test="user-table" class="w-full text-left border-collapse">
          <thead>
            <tr class="text-on-surface-variant body-sm uppercase">
              <th class="px-4 py-3 font-semibold">Nome</th>
              <th class="px-4 py-3 font-semibold">E-mail</th>
              <th class="px-4 py-3 font-semibold">Papel</th>
              <th class="px-4 py-3 font-semibold">Status</th>
              <th class="px-4 py-3 font-semibold text-right">Ações</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="user in store.items" :key="user.id" data-test="user-row" class="border-t border-outline-variant">
              <td class="px-4 py-4 body-md text-on-surface">{{ user.name }}</td>
              <td class="px-4 py-4 body-md text-on-surface-variant">{{ user.email }}</td>
              <td class="px-4 py-4 body-md text-on-surface-variant">{{ roleLabel(primaryRole(user.roles)) }}</td>
              <td class="px-4 py-4 body-md">
                <span :class="user.status === 'active' ? 'badge badge-success' : 'badge badge-muted'">
                  {{ user.status === "active" ? "Ativo" : "Inativo" }}
                </span>
              </td>
              <td class="px-4 py-4 text-right whitespace-nowrap">
                <button :data-test="`edit-user-${user.id}`" class="btn-secondary !min-h-0 !py-2 !px-3 text-sm" @click="editUser(user.id)">
                  Editar
                </button>
                <button :data-test="`delete-user-${user.id}`" class="btn-tertiary !min-h-0 !py-2 !px-3 text-sm" @click="removeUser(user.id)">
                  Excluir
                </button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>
  </template>
