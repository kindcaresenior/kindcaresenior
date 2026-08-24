<script setup lang="ts">
import { onMounted } from "vue";
import { useRouter } from "vue-router";
import { roleLabel, usePermission } from "../../../shared/composables/usePermission";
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
  <section class="user-list" v-if="isAdmin">
    <div class="header">
      <h1>Usuários</h1>
      <button data-test="new-user" @click="router.push('/usuarios/novo')">
        Novo usuário
      </button>
    </div>

    <p v-if="store.loading">Carregando...</p>

    <table v-else data-test="user-table">
      <thead>
        <tr>
          <th>Nome</th>
          <th>E-mail</th>
          <th>Papel</th>
          <th>Status</th>
          <th>Ações</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="user in store.items" :key="user.id" data-test="user-row">
          <td>{{ user.name }}</td>
          <td>{{ user.email }}</td>
          <td>{{ roleLabel(primaryRole(user.roles)) }}</td>
          <td>{{ user.status === "active" ? "Ativo" : "Inativo" }}</td>
          <td>
            <button :data-test="`edit-user-${user.id}`" @click="editUser(user.id)">
              Editar
            </button>
            <button :data-test="`delete-user-${user.id}`" @click="removeUser(user.id)">
              Excluir
            </button>
          </td>
        </tr>
      </tbody>
    </table>
  </section>
</template>
