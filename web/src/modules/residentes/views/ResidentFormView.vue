<template>
  <div class="resident-form-view px-6 py-10">
    <header class="flex items-center justify-between mb-6">
      <h1 v-if="isEditing" class="headline-md text-on-surface">Editar residente</h1>
      <h1 v-else class="headline-md text-on-surface">Novo residente</h1>
    </header>

    <section v-if="loading" aria-busy="true">
      <div class="h-12 bg-surface-container-high rounded animate-pulse mb-4" />
      <div class="h-12 bg-surface-container-high rounded animate-pulse mb-4" />
      <div class="h-12 bg-surface-container-high rounded animate-pulse" />
    </section>

    <section
      v-else-if="error"
      class="rounded-lg p-4 bg-error-container text-on-error-container body-md mb-6"
      role="alert"
    >
      {{ error }}
    </section>

    <form v-else @submit.prevent="onSubmit" class="form-container card max-w-2xl mx-auto space-y-4" novalidate>
      <template v-if="isEditing">
        <input type="hidden" name="id" :value="currentResident?.id" />
      </template>

      <div class="form-group">
        <label class="field-label" for="nome">Nome <span class="text-error">*</span></label>
        <input
          id="nome"
          v-model="formData.name"
          type="text"
          class="field"
          required
          :disabled="!canEdit"
          autocomplete="name"
          autofocus
        />
      </div>

      <div class="form-group">
        <label class="field-label" for="data-nascimento">Data de nascimento <span class="text-error">*</span></label>
        <input
          id="data-nascimento"
          v-model="formData.birth_date"
          type="date"
          class="field"
          required
          :disabled="!canEdit"
        />
        <p v-if="birthDateError" class="text-error body-sm mt-1">
          Data de nascimento não pode ser futura
        </p>
      </div>

      <div class="form-group">
        <label class="field-label" for="cpf">CPF</label>
        <input
          id="cpf"
          v-model="formData.cpf"
          type="text"
          class="field"
          placeholder="000.000.000-00"
          autocomplete="cc-number"
          @input="formatCpf"
        />
      </div>

      <div class="form-group">
        <label class="field-label" for="data-admissao">Data de admissão <span class="text-error">*</span></label>
        <input
          id="data-admissao"
          v-model="formData.admission_date"
          type="date"
          class="field"
          required
          :disabled="!canEdit"
        />
      </div>

      <div class="form-group">
        <label class="field-label" for="quarto">Quarto</label>
        <input
          id="quarto"
          v-model="formData.room"
          type="text"
          class="field"
          autocomplete="room-number"
        />
      </div>

      <div class="form-group">
        <label class="field-label" for="status">Status <span class="text-error">*</span></label>
        <select
          id="status"
          v-model="formData.status"
          class="field"
          required
          :disabled="!canEdit"
        >
          <option value="active">Ativo</option>
          <option value="discharged">Demitido</option>
          <option value="transferred">Transferido</option>
        </select>
      </div>

      <div class="form-group">
        <label class="field-label" for="contato-nome">Contato de emergência - Nome</label>
        <input
          id="contato-nome"
          v-model="formData.emergency_contact_name"
          type="text"
          class="field"
          autocomplete="name"
        />
      </div>

      <div class="form-group">
        <label class="field-label" for="contato-telefone">Contato de emergência - Telefone</label>
        <input
          id="contato-telefone"
          v-model="formData.emergency_contact_phone"
          type="text"
          class="field"
          placeholder="(00) 00000-0000"
          autocomplete="telephone"
        />
      </div>

      <footer class="form-actions flex gap-3 justify-end pt-4">
        <button
          type="submit"
          :disabled="!canEdit || loading"
          class="btn-primary"
          :title="isEditing ? 'Atualizar residente' : 'Criar residente'"
        >
          <template v-if="loading">Salvando...</template>
          <template v-else>Salvar</template>
        </button>

        <button
          type="button"
          @click="goBack"
          :disabled="loading"
          class="btn-secondary"
          :title="'Cancelar'"
        >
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
