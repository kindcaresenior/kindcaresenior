<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from "vue";
import { useRoute, useRouter } from "vue-router";
import { useEmployeeStore } from "@/modules/funcionarios";
import type { EmployeeRole, EmployeeStatus } from "@/modules/funcionarios/types";
import { useToast } from "@/shared/composables/useToast";
import { extractApiError } from "@/shared/errors";

const route = useRoute();
const router = useRouter();
const store = useEmployeeStore();
const { push } = useToast();

const isEditing = computed(() => route.params.id !== undefined);

const loading = ref(false);
const saving = ref(false);
const loadError = ref<string | null>(null);

interface EmployeeForm {
  name: string;
  email: string;
  password: string;
  role: EmployeeRole;
  status: EmployeeStatus;
  phone: string;
  birth_date: string;
  photo_url: string;
}

const emptyForm = (): EmployeeForm => ({
  name: "",
  email: "",
  password: "",
  role: "nurse",
  status: "active",
  phone: "",
  birth_date: "",
  photo_url: "",
});

const formData = reactive<EmployeeForm>(emptyForm());

const toDateInputValue = (value: string | null | undefined): string => {
  if (!value) return "";
  const match = value.match(/^\d{4}-\d{2}-\d{2}/);
  return match ? match[0] : "";
};

const resetForm = () => {
  Object.assign(formData, emptyForm());
  store.clearCurrent();
};

const loadEmployee = async (id: number) => {
  loading.value = true;
  loadError.value = null;
  try {
    const employee = await store.fetchOne(id);
    if (employee) {
      formData.name = employee.name;
      formData.email = employee.email;
      formData.role = employee.role;
      formData.status = employee.status;
      formData.phone = employee.phone ?? "";
      formData.birth_date = toDateInputValue(employee.birth_date);
      formData.photo_url = employee.photo_url ?? "";
    }
  } catch (e: unknown) {
    loadError.value = extractApiError(e, "Erro ao carregar funcionário");
  } finally {
    loading.value = false;
  }
};

onMounted(() => {
  if (isEditing.value) {
    loadEmployee(Number(route.params.id));
  } else {
    resetForm();
  }
});

watch(
  () => route.params.id,
  () => {
    if (isEditing.value) {
      loadEmployee(Number(route.params.id));
    } else {
      resetForm();
    }
  },
);

/* ---------- Client-side validation ---------- */
const fieldErrors = reactive<Record<string, string>>({});

function validate(): boolean {
  fieldErrors.name = "";
  fieldErrors.email = "";
  fieldErrors.password = "";
  fieldErrors.role = "";

  if (!formData.name.trim()) {
    fieldErrors.name = "Nome é obrigatório.";
  }
  if (!formData.email.trim()) {
    fieldErrors.email = "Email é obrigatório.";
  } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) {
    fieldErrors.email = "Email inválido.";
  }
  if (!isEditing.value && !formData.password) {
    fieldErrors.password = "Senha é obrigatória.";
  }
  if (!formData.role) {
    fieldErrors.role = "Cargo é obrigatório.";
  }

  return !fieldErrors.name && !fieldErrors.email && !fieldErrors.password && !fieldErrors.role;
}

/* ---------- Submit ---------- */
const onSubmit = async () => {
  if (!validate()) return;
  if (saving.value) return;

  saving.value = true;

  const payload: Record<string, unknown> = {
    name: formData.name.trim(),
    email: formData.email.trim(),
    role: formData.role,
    status: formData.status,
    phone: formData.phone.trim() || null,
    birth_date: formData.birth_date || null,
    photo_url: formData.photo_url.trim() || null,
  };

  if (!isEditing.value) {
    payload.password = formData.password;
  }

  try {
    if (isEditing.value && store.currentEmployee?.id) {
      await store.update(store.currentEmployee.id, payload);
      push("Funcionário atualizado com sucesso.", "success");
    } else {
      await store.create(payload);
      push("Funcionário cadastrado com sucesso.", "success");
    }
    router.push({ name: "funcionarios-list" });
  } catch (e: unknown) {
    const apiErrors = (e as { response?: { data?: { errors?: Record<string, string[]> } } })?.response?.data?.errors;
    if (apiErrors) {
      for (const [key, messages] of Object.entries(apiErrors)) {
        fieldErrors[key] = messages[0] ?? "";
      }
    } else {
      loadError.value = extractApiError(e, "Erro ao salvar funcionário.");
    }
  } finally {
    saving.value = false;
  }
};

const goBack = () => {
  router.push({ name: "funcionarios-list" });
};
</script>

<template>
  <section class="w-full max-w-4xl mx-auto px-4 sm:px-6 py-10">

    <!-- Header -->
    <header class="mb-8">
      <nav class="flex text-body-sm text-on-surface-variant mb-2" aria-label="Trilha de navegação">
        <ol class="flex items-center gap-2">
          <li>
            <RouterLink :to="{ name: 'funcionarios-list' }" class="hover:text-primary transition-colors">
              Funcionários
            </RouterLink>
          </li>
          <li>
            <span class="material-symbols-outlined text-sm">chevron_right</span>
          </li>
          <li class="text-primary font-semibold">
            {{ isEditing ? "Editar" : "Cadastro" }}
          </li>
        </ol>
      </nav>
      <div class="flex items-center justify-between gap-4">
        <div>
          <h1 class="headline-md text-on-surface">
            {{ isEditing ? "Editar Funcionário" : "Novo Funcionário" }}
          </h1>
          <p class="body-md text-on-surface-variant mt-1">
            Preencha as informações para {{ isEditing ? "atualizar o" : "cadastrar um novo" }} funcionário.
          </p>
        </div>
        <div
          class="bg-primary/10 text-primary px-3 py-1 rounded-full flex items-center gap-2 border border-primary/20"
        >
          <span class="w-2 h-2 bg-primary rounded-full"></span>
          <span class="font-bold label-md">
            {{ isEditing ? "Editar" : "Novo" }}
          </span>
        </div>
      </div>
    </header>

    <!-- Loading skeleton -->
    <div v-if="loading" aria-busy="true">
      <div class="h-12 bg-surface-container-high rounded animate-pulse mb-4" />
      <div class="h-12 bg-surface-container-high rounded animate-pulse mb-4" />
      <div class="h-12 bg-surface-container-high rounded animate-pulse" />
    </div>

    <!-- Global error (load failures only) -->
    <div
      v-else-if="loadError"
      class="rounded-lg p-4 bg-error-container text-on-error-container body-md mb-6"
      role="alert"
    >
      {{ loadError }}
    </div>

    <!-- Form -->
    <form
      v-else
      data-test="employee-form"
      class="space-y-6"
      novalidate
      @submit.prevent="onSubmit"
    >
      <!-- Personal info section -->
      <section class="bg-surface-container-lowest rounded-lg p-6 shadow-sm border border-surface-variant/50">
        <h2 class="headline-sm font-semibold text-primary mb-6 flex items-center gap-2">
          <span class="material-symbols-outlined">badge</span> Dados Pessoais
        </h2>

        <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div class="form-group md:col-span-2">
            <label class="field-label" for="name">
              Nome Completo <span class="text-error">*</span>
            </label>
            <input
              id="name"
              v-model="formData.name"
              type="text"
              class="field"
              :class="{ 'border-error': fieldErrors.name }"
              :aria-invalid="!!fieldErrors.name"
              autocomplete="name"
              autofocus
              data-test="input-name"
            />
            <p v-if="fieldErrors.name" class="mt-1 body-sm text-error" data-test="error-name">
              {{ fieldErrors.name }}
            </p>
          </div>

          <div class="form-group">
            <label class="field-label" for="email">
              Email <span class="text-error">*</span>
            </label>
            <input
              id="email"
              v-model="formData.email"
              type="email"
              class="field"
              :class="{ 'border-error': fieldErrors.email }"
              :aria-invalid="!!fieldErrors.email"
              autocomplete="email"
              data-test="input-email"
            />
            <p v-if="fieldErrors.email" class="mt-1 body-sm text-error" data-test="error-email">
              {{ fieldErrors.email }}
            </p>
          </div>

          <div v-if="!isEditing" class="form-group">
            <label class="field-label" for="password">
              Senha <span class="text-error">*</span>
            </label>
            <input
              id="password"
              v-model="formData.password"
              type="password"
              class="field"
              :class="{ 'border-error': fieldErrors.password }"
              :aria-invalid="!!fieldErrors.password"
              autocomplete="new-password"
              data-test="input-password"
            />
            <p v-if="fieldErrors.password" class="mt-1 body-sm text-error" data-test="error-password">
              {{ fieldErrors.password }}
            </p>
          </div>

          <div class="form-group">
            <label class="field-label" for="phone">Telefone</label>
            <input
              id="phone"
              v-model="formData.phone"
              type="tel"
              class="field"
              placeholder="(00) 00000-0000"
              autocomplete="tel"
              data-test="input-phone"
            />
          </div>

          <div class="form-group">
            <label class="field-label" for="birth_date">Data de Nascimento</label>
            <input
              id="birth_date"
              v-model="formData.birth_date"
              type="date"
              class="field"
              data-test="input-birth-date"
            />
          </div>
        </div>
      </section>

      <!-- Professional info section -->
      <section class="bg-surface-container-lowest rounded-lg p-6 shadow-sm border border-surface-variant/50">
        <h2 class="headline-sm font-semibold text-primary mb-6 flex items-center gap-2">
          <span class="material-symbols-outlined">work</span> Dados Profissionais
        </h2>

        <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div class="form-group">
            <label class="field-label" for="role">
              Cargo <span class="text-error">*</span>
            </label>
            <select
              id="role"
              v-model="formData.role"
              class="field appearance-none"
              :class="{ 'border-error': fieldErrors.role }"
              :aria-invalid="!!fieldErrors.role"
              data-test="input-role"
            >
              <option value="nurse">Enfermeiro</option>
              <option value="caregiver">Cuidador</option>
            </select>
            <p v-if="fieldErrors.role" class="mt-1 body-sm text-error" data-test="error-role">
              {{ fieldErrors.role }}
            </p>
          </div>

          <div class="form-group">
            <label class="field-label" for="status">Status</label>
            <select
              id="status"
              v-model="formData.status"
              class="field appearance-none"
              data-test="input-status"
            >
              <option value="active">Ativo</option>
              <option value="inactive">Inativo</option>
            </select>
          </div>

          <div class="form-group md:col-span-2">
            <label class="field-label" for="photo_url">URL da Foto</label>
            <input
              id="photo_url"
              v-model="formData.photo_url"
              type="url"
              class="field"
              placeholder="https://exemplo.com/foto.jpg"
              data-test="input-photo-url"
            />
          </div>
        </div>
      </section>

      <!-- Actions -->
      <footer class="flex justify-end gap-4 pt-6 border-t border-surface-variant">
        <button
          type="button"
          class="btn-secondary"
          :disabled="saving"
          data-test="btn-cancel"
          @click="goBack"
        >
          Cancelar
        </button>
        <button
          type="submit"
          class="btn-primary"
          :disabled="saving"
          data-test="btn-submit"
        >
          <template v-if="saving">Salvando...</template>
          <template v-else>Salvar</template>
        </button>
      </footer>
    </form>
  </section>
</template>