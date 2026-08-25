<template>
  <div class="resident-form-view">
    <header class="page-header">
      <h1 v-if="isEditing">Editar residente</h1>
      <h1 v-else>Novo residente</h1>
    </header>

    <section v-if="loading" class="loading-state">
      <div class="skeleton-row" style="width: 100%; margin-bottom: 1rem; aspect-ratio: 3 / 1;" />
      <div class="skeleton-row" style="width: 100%; margin-bottom: 1rem; aspect-ratio: 3 / 1;" />
      <div class="skeleton-row" style="width: 100%; aspect-ratio: 3 / 1;" />
    </section>

    <section v-else-if="error" class="error-state">
      <p class="error-message">
        <i data-feather="alert-circle" class="me-2" />
        {{ error }}
      </p>
    </section>

    <form v-else @submit.prevent="onSubmit" class="form-container" novalidate>
      <template v-if="isEditing">
        <input type="hidden" name="id" :value="currentResident?.id" />
      </template>

      <div class="form-group">
        <label for="nome">Nome <span class="required">*</span></label>
        <input
          id="nome"
          v-model="formData.name"
          type="text"
          required
          :disabled="!canEdit"
          autocomplete="name"
          autofocus
        />
      </div>

      <div class="form-group">
        <label for="data-nascimento">Data de nascimento <span class="required">*</span></label>
        <input
          id="data-nascimento"
          v-model="formData.birth_date"
          type="date"
          required
          :disabled="!canEdit"
        />
        <p v-if="birthDateError" class="error-text">
          Data de nascimento não pode ser futura
        </p>
      </div>

      <div class="form-group">
        <label for="cpf">CPF</label>
        <input
          id="cpf"
          v-model="formData.cpf"
          type="text"
          placeholder="000.000.000-00"
          autocomplete="cc-number"
          @input="formatCpf"
        />
      </div>

      <div class="form-group">
        <label for="data-admissao">Data de admissão <span class="required">*</span></label>
        <input
          id="data-admissao"
          v-model="formData.admission_date"
          type="date"
          required
          :disabled="!canEdit"
        />
      </div>

      <div class="form-group">
        <label for="quarto">Quarto</label>
        <input
          id="quarto"
          v-model="formData.room"
          type="text"
          autocomplete="room-number"
        />
      </div>

      <div class="form-group">
        <label for="status">Status <span class="required">*</span></label>
        <select
          id="status"
          v-model="formData.status"
          required
          :disabled="!canEdit"
        >
          <option value="active">Ativo</option>
          <option value="discharged">Demitido</option>
          <option value="transferred">Transferido</option>
        </select>
      </div>

      <div class="form-group">
        <label for="contato-nome">Contato de emergência - Nome</label>
        <input
          id="contato-nome"
          v-model="formData.emergency_contact_name"
          type="text"
          autocomplete="name"
        />
      </div>

      <div class="form-group">
        <label for="contato-telefone">Contato de emergência - Telefone</label>
        <input
          id="contato-telefone"
          v-model="formData.emergency_contact_phone"
          type="text"
          placeholder="(00) 00000-0000"
          autocomplete="telephone"
        />
      </div>

      <footer class="form-actions">
        <button
          type="submit"
          :disabled="!canEdit || loading"
          class="btn btn-primary"
          :title="isEditing ? 'Atualizar residente' : 'Criar residente'"
        >
          <template v-if="loading">
            <span data-feather="loading" class="me-2" />
            Salvando...
          </template>
          <template v-else>
            <i data-feather="save" class="me-2" />
            Salvar
          </template>
        </button>

        <button
          type="button"
          @click="goBack"
          :disabled="loading"
          class="btn btn-secondary"
          :title=" 'Cancelar'"
        >
          <i data-feather="x" class="me-2" />
          Cancelar
        </button>
      </footer>
    </form>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from "vue";
import { useResidentsStore } from "../store";
import { type Resident } from "../api";
import { useRoute, useRouter } from "vue-router";
import { usePermission } from "../../../shared/composables/usePermission";

const route = useRoute();
const router = useRouter();
const { hasRole } = usePermission();
const store = useResidentsStore();

const isEditing = computed(() => route.params.id !== undefined);
const canEdit = computed(() => hasRole(["admin", "enfermeiro"]));

const loading = ref(false);
const error = ref<string | null>(null);

// Form state
const formData = reactive({
  name: "",
  birth_date: "",
  cpf: "",
  admission_date: "",
  room: "",
  status: "active" as Resident["status"],
  emergency_contact_name: "",
  emergency_contact_phone: "",
});

// Current resident when editing
const currentResident = computed(() => store.currentResident);

onMounted(async () => {
  if (isEditing.value) {
    loading.value = true;
    try {
      const resident = await store.loadOne(Number(route.params.id));
      if (resident) {
        formData.name = resident.name;
        formData.birth_date = resident.birth_date;
        formData.cpf = resident.cpf ?? "";
        formData.admission_date = resident.admission_date;
        formData.room = resident.room ?? "";
        formData.status = resident.status;
        formData.emergency_contact_name = resident.emergency_contact_name ?? "";
        formData.emergency_contact_phone = resident.emergency_contact_phone ?? "";
      }
    } finally {
      loading.value = false;
    }
  }
});

// Derived
const birthDateError = computed(() => {
  if (!formData.birth_date) return false;
  const birth = new Date(formData.birth_date);
  return birth > new Date();
});

// Format CPF on input
const formatCpf = (e: Event) => {
  const input = e.target as HTMLInputElement;
  let value = input.value.replace(/\D/g, "");
  value = value.replace(/(\d{3})(\d{3})(\d{3})(\d{1,2})/, "$1.$2.$3-$4");
  input.value = value;
};

// Submit handler
const onSubmit = async (e: Event) => {
  e.preventDefault();

  if (birthDateError.value) return;

  const payload = {
    name: formData.name,
    birth_date: formData.birth_date,
    cpf: formData.cpf || null,
    admission_date: formData.admission_date,
    room: formData.room || null,
    status: formData.status,
    emergency_contact_name: formData.emergency_contact_name || null,
    emergency_contact_phone: formData.emergency_contact_phone || null,
    discharge_date: currentResident.value?.discharge_date ?? null,
  };

  try {
    if (isEditing && currentResident.value?.id) {
      await store.update(currentResident.value.id, payload);
    } else {
      await store.create(payload);
    }
    router.push({ name: "resident-list" });
  } catch (e: any) {
    error.value =
      e.response?.data?.errors
        ? Object.values(e.response.data.errors)
            .flat(Infinity)
            .join(", ")
        : e.response?.data?.message ||
          "Erro ao salvar residente";
  }
};

// Navigate back
const goBack = () => {
  router.push({ name: "resident-list" });
};
</script>

<style scoped>
.page-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 1rem;
}

.loading-state {
  min-height: 200px;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 2rem;
}

.skeleton-row {
  width: 100%;
  height: 1.25rem;
  background: #e0e0e0;
  border-radius: 4px;
  margin-bottom: 0.75rem;
}

.error-state {
  padding: 2rem;
  color: #dc3545;
}

.error-message {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

.form-container {
  max-width: 600px;
  margin: 0 auto;
  padding: 1rem 0;
}

.form-group {
  margin-bottom: 1rem;
}

.form-group label {
  display: block;
  margin-bottom: 0.25rem;
  font-size: 0.875rem;
  color: #495057;
}

.form-group required label::after {
  content: "*";
  color: #dc3545;
  margin-left: 0.25rem;
}

.form-group input,
.form-group select {
  width: 100%;
  padding: 0.5rem;
  border: 1px solid #ced4da;
  border-radius: 4px;
  font-size: 1rem;
  box-sizing: border-box;
}

.form-group input:focus,
.form-group select:focus {
  outline: none;
  border-color: #80bdff;
  box-shadow: 0 0 0 3px rgba(0, 123, 255, 0.25);
}

.form-group input[type="date"] {
  padding: 0.5rem 0;
}

.form-actions {
  display: flex;
  gap: 0.75rem;
  justify-content: flex-end;
  margin-top: 1.5rem;
}

.btn-primary {
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.5rem 1rem;
  background-color: #0066cc;
  color: white;
  border: none;
  border-radius: 4px;
  font-size: 0.875rem;
  cursor: pointer;
}

.btn-secondary {
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.5rem 1rem;
  background-color: #6c757d;
  color: white;
  border: none;
  border-radius: 4px;
  font-size: 0.875rem;
  cursor: pointer;
}

.error-text {
  color: #dc3545;
  font-size: 0.875rem;
  margin-top: 0.25rem;
}
</style>