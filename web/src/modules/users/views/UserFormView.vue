<script setup lang="ts">
import { computed, reactive } from "vue";
import { useRoute, useRouter } from "vue-router";
import { AVAILABLE_ROLES, roleLabel } from "../../../shared/composables/usePermission";
import { createUser, fetchUser, updateUser, type UserPayload } from "../api";

const route = useRoute();
const router = useRouter();

const userId = route.params.id ? Number(route.params.id) : null;
const isEdit = computed(() => userId !== null);

const form = reactive<UserPayload>({
  name: "",
  email: "",
  password: "",
  role: "",
  status: "active",
});

if (isEdit.value && userId) {
  fetchUser(userId).then((user) => {
    form.name = user.name;
    form.email = user.email;
    form.status = user.status;
    form.role = user.roles.length > 0 ? user.roles[0] : "";
  });
}

const submit = async () => {
  if (isEdit.value && userId) {
    const payload: Partial<UserPayload> = {
      name: form.name,
      email: form.email,
      status: form.status,
      role: form.role,
    };
    if (form.password) {
      payload.password = form.password;
    }
    await updateUser(userId, payload);
  } else {
    await createUser({
      name: form.name,
      email: form.email,
      password: form.password,
      role: form.role,
      status: form.status,
    });
  }
  router.push("/usuarios");
};
</script>

<template>
  <section class="user-form">
    <h1>{{ isEdit ? "Editar usuário" : "Novo usuário" }}</h1>

    <form data-test="user-form" @submit.prevent="submit">
      <label>
        Nome
        <input v-model="form.name" name="name" required />
      </label>
      <label>
        E-mail
        <input v-model="form.email" name="email" type="email" required />
      </label>
      <label>
        Senha
        <input
          v-model="form.password"
          name="password"
          type="password"
          :required="!isEdit"
          minlength="8"
        />
      </label>
      <label>
        Papel
        <select v-model="form.role" name="role" data-test="role-select" required>
          <option value="" disabled>Selecione um papel</option>
          <option v-for="role in AVAILABLE_ROLES" :key="role" :value="role">
            {{ roleLabel(role) }}
          </option>
        </select>
      </label>
      <label>
        Status
        <select v-model="form.status" name="status">
          <option value="active">Ativo</option>
          <option value="inactive">Inativo</option>
        </select>
      </label>

      <button type="submit" data-test="submit-user">Salvar</button>
      <button type="button" @click="router.push('/usuarios')">Cancelar</button>
    </form>
  </section>
</template>
