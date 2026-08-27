<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from "vue";
import { AVAILABLE_ROLES, roleLabel } from "@/shared/composables/usePermission";
import { useToast } from "@/shared/composables/useToast";
import { createUser, fetchUser, updateUser, type UserPayload } from "../api";

const props = defineProps<{
  open: boolean;
  userId: number | null;
}>();

const emit = defineEmits<{ (e: "saved"): void; (e: "close"): void }>();

const { push } = useToast();

const form = reactive<UserPayload>({
  name: "",
  email: "",
  password: "",
  role: "",
  status: "active",
});

const errors = ref<Record<string, string>>({});
const isSaving = ref(false);

const isEdit = computed(() => props.userId !== null);

function resetForm() {
  form.name = "";
  form.email = "";
  form.password = "";
  form.role = "";
  form.status = "active";
  errors.value = {};
}

async function prepare() {
  errors.value = {};
  isSaving.value = false;
  if (props.userId !== null) {
    try {
      const user = await fetchUser(props.userId);
      form.name = user.name;
      form.email = user.email;
      form.password = "";
      form.status = user.status;
      form.role = user.roles.length > 0 ? user.roles[0] : "";
    } catch {
      push("Não foi possível carregar os dados do usuário.", "error");
    }
  } else {
    resetForm();
  }
}

watch(
  () => props.open,
  (isOpen) => {
    if (isOpen) prepare();
  },
  { immediate: true },
);

onMounted(() => {
  if (props.open) prepare();
});

async function submit() {
  if (isSaving.value) return;
  isSaving.value = true;
  errors.value = {};

  const payload: UserPayload = {
    name: form.name,
    email: form.email,
    role: form.role,
    status: form.status,
  };
  if (form.password) {
    payload.password = form.password;
  }

  try {
    if (isEdit.value && props.userId !== null) {
      await updateUser(props.userId, payload);
      push("Usuário atualizado com sucesso.", "success");
    } else {
      await createUser(payload);
      push("Usuário criado com sucesso.", "success");
    }
    emit("saved");
    emit("close");
  } catch (error: unknown) {
    const response = (error as { response?: { status?: number; data?: { errors?: Record<string, string[]> } } }).response;
    if (response?.status === 422 && response.data?.errors) {
      const fieldErrors = response.data.errors;
      const mapped: Record<string, string> = {};
      for (const key of Object.keys(fieldErrors)) {
        mapped[key] = fieldErrors[key][0];
      }
      errors.value = mapped;
    } else {
      push("Não foi possível salvar o usuário.", "error");
    }
  } finally {
    isSaving.value = false;
  }
}
</script>

<template>
  <form data-test="user-form" class="space-y-4" @submit.prevent="submit">
    <div class="form-group">
      <label class="field-label" for="name">Nome</label>
      <input
        id="name"
        v-model="form.name"
        name="name"
        class="field"
        :class="{ 'border-error': errors.name }"
        :aria-invalid="!!errors.name"
        required
      />
      <p v-if="errors.name" class="mt-1 body-sm text-error">{{ errors.name }}</p>
    </div>

    <div class="form-group">
      <label class="field-label" for="email">E-mail</label>
      <input
        id="email"
        v-model="form.email"
        name="email"
        type="email"
        class="field"
        :class="{ 'border-error': errors.email }"
        :aria-invalid="!!errors.email"
        required
      />
      <p v-if="errors.email" class="mt-1 body-sm text-error">{{ errors.email }}</p>
    </div>

    <div class="form-group">
      <label class="field-label" for="password">
        Senha{{ isEdit ? " (deixe em branco para manter)" : "" }}
      </label>
      <input
        id="password"
        v-model="form.password"
        name="password"
        type="password"
        class="field"
        :class="{ 'border-error': errors.password }"
        :aria-invalid="!!errors.password"
        :required="!isEdit"
        minlength="8"
      />
      <p v-if="errors.password" class="mt-1 body-sm text-error">{{ errors.password }}</p>
    </div>

    <div class="form-group">
      <label class="field-label" for="role">Função</label>
      <select
        id="role"
        v-model="form.role"
        name="role"
        class="field"
        data-test="role-select"
        :class="{ 'border-error': errors.role }"
        :aria-invalid="!!errors.role"
        required
      >
        <option value="" disabled>Selecione um papel</option>
        <option v-for="role in AVAILABLE_ROLES" :key="role" :value="role">
          {{ roleLabel(role) }}
        </option>
      </select>
      <p v-if="errors.role" class="mt-1 body-sm text-error">{{ errors.role }}</p>
    </div>

    <div class="form-group">
      <label class="field-label" for="status">Status</label>
      <select id="status" v-model="form.status" name="status" class="field">
        <option value="active">Ativo</option>
        <option value="inactive">Inativo</option>
      </select>
    </div>

    <div class="flex gap-3 justify-end pt-2">
      <button type="button" class="btn-secondary" @click="emit('close')">
        Cancelar
      </button>
      <button type="submit" class="btn-primary" data-test="submit-user" :disabled="isSaving">
        {{ isSaving ? "Salvando..." : "Salvar" }}
      </button>
    </div>
  </form>
</template>
