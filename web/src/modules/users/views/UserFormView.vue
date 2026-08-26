<script setup lang="ts">
import { computed, reactive } from "vue";
import { useRoute, useRouter } from "vue-router";
import { AVAILABLE_ROLES, roleLabel } from "@/shared/composables/usePermission";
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
    <section class="user-form max-w-2xl mx-auto px-6 py-10">
      <h1 class="headline-md text-on-surface mb-6">{{ isEdit ? "Editar usuário" : "Novo usuário" }}</h1>

      <form data-test="user-form" @submit.prevent="submit" class="space-y-4">
        <div class="form-group">
          <label class="field-label" for="name">Nome</label>
          <input id="name" v-model="form.name" name="name" class="field" required />
        </div>
        <div class="form-group">
          <label class="field-label" for="email">E-mail</label>
          <input id="email" v-model="form.email" name="email" type="email" class="field" required />
        </div>
        <div class="form-group">
          <label class="field-label" for="password">Senha</label>
          <input
            id="password"
            v-model="form.password"
            name="password"
            type="password"
            class="field"
            :required="!isEdit"
            minlength="8"
          />
        </div>
        <div class="form-group">
          <label class="field-label" for="role">Papel</label>
          <select id="role" v-model="form.role" name="role" class="field" data-test="role-select" required>
            <option value="" disabled>Selecione um papel</option>
            <option v-for="role in AVAILABLE_ROLES" :key="role" :value="role">
              {{ roleLabel(role) }}
            </option>
          </select>
        </div>
        <div class="form-group">
          <label class="field-label" for="status">Status</label>
          <select id="status" v-model="form.status" name="status" class="field">
            <option value="active">Ativo</option>
            <option value="inactive">Inativo</option>
          </select>
        </div>

        <div class="flex gap-3 justify-end pt-4">
          <button type="submit" class="btn-primary" data-test="submit-user">Salvar</button>
          <button type="button" class="btn-secondary" @click="router.push('/usuarios')">Cancelar</button>
        </div>
      </form>
    </section>
  </template>
