<template>
  <div class="resident-form-view p-4 md:p-6">
    <!-- Cabeçalho com trilha de navegação -->
    <header class="mb-8">
      <nav class="flex body-sm text-on-surface-variant mb-2" aria-label="Trilha de navegação">
        <ol class="flex items-center gap-2">
          <li>
            <router-link :to="{ name: 'resident-list' }" class="hover:text-primary transition-colors">
              Residentes
            </router-link>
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
          <h2 class="display-lg font-bold text-on-surface font-headline">
            {{ isEditing ? "Editar Residente" : "Novo Residente" }}
          </h2>
          <p class="body-md text-on-surface-variant mt-1">
            Preencha as informações para {{ isEditing ? "atualizar o" : "registrar um novo" }} residente no sistema.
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

    <form v-else @submit.prevent="onSubmit" class="max-w-4xl mx-auto space-y-6" novalidate>
      <template v-if="isEditing">
        <input type="hidden" name="id" :value="currentResident?.id" />
      </template>

      <!-- Seção 1: Identificação -->
      <section class="bg-surface-container-lowest rounded-lg p-6 shadow-sm border border-surface-variant/50">
        <h3 class="headline-md font-headline font-semibold text-primary mb-6 flex items-center gap-2">
          <span class="material-symbols-outlined">badge</span>Identificação
        </h3>

        <div class="flex flex-col md:flex-row gap-8">
          <!-- Foto de perfil -->
          <div class="flex flex-col items-center gap-3 shrink-0">
            <div
              class="relative w-32 h-32 rounded-full bg-surface-container border-2 border-dashed border-outline-variant flex flex-col items-center justify-center text-on-surface-variant transition-colors overflow-hidden"
            >
              <img
                v-if="photoUrl && !photoFailed"
                :src="photoUrl"
                :alt="formData.name"
                class="w-full h-full object-cover rounded-full"
                @error="photoFailed = true"
              />
              <template v-else>
                <span class="material-symbols-outlined text-[32px]">add_a_photo</span>
                <span class="label-md">Foto</span>
              </template>
            </div>
            <p class="body-sm text-on-surface-variant">Foto de Perfil</p>
            <div v-if="canEdit" class="flex items-center gap-2">
              <label
                for="photoFileInput"
                class="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border border-outline-variant bg-surface-container-lowest text-on-surface hover:bg-surface-container-low transition-colors cursor-pointer"
              >
                <span class="material-symbols-outlined text-sm">photo_camera</span>
                {{ uploading ? "Enviando..." : photoUrl ? "Alterar" : "Upload" }}
              </label>
              <input
                type="file"
                id="photoFileInput"
                accept="image/png, image/jpeg, image/webp"
                class="hidden"
                @change="handlePhotoUpload"
              />
              <button
                v-if="photoUrl"
                type="button"
                :disabled="deletingPhoto"
                class="px-2.5 py-1.5 text-xs font-semibold rounded-lg text-rose-600 hover:bg-rose-50 transition-colors"
                @click="handlePhotoDelete"
              >
                {{ deletingPhoto ? "Removendo..." : "Remover" }}
              </button>
            </div>
          </div>

          <div class="flex-1 grid grid-cols-1 md:grid-cols-2 gap-6">
            <div class="form-group md:col-span-2">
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
                v-mask="maskCpf"
                type="text"
                class="field"
                placeholder="000.000.000-00"
                autocomplete="cc-number"
                inputmode="numeric"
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
              <label class="field-label" for="status">Status do Cadastro<span class="text-error">*</span></label>
              <select
                id="status"
                v-model="formData.status"
                class="field appearance-none"
                required
                :disabled="!canEdit"
              >
                <option value="active">Ativo</option>
                <option value="leave">Ausente / Licença</option>
                <option value="hospitalized">Hospitalizado</option>
                <option value="pre_admission">Pré-admissão</option>
                <option value="discharged">Alta / Demitido</option>
                <option value="transferred">Transferido</option>
                <option value="deceased">Óbito</option>
              </select>
            </div>

            <div class="form-group">
              <label class="field-label" for="care_status">Condição/Alerta Clínico</label>
              <select
                id="care_status"
                v-model="formData.care_status"
                class="field appearance-none"
                :disabled="!canEdit"
              >
                <option value="stable">Estável</option>
                <option value="under_observation">Em observação</option>
                <option value="special_care">Cuidados especiais</option>
              </select>
            </div>
          </div>
        </div>
      </section>

      <!-- Seção 2: Contatos de Emergência -->
      <section class="bg-surface-container-lowest rounded-lg p-6 shadow-sm border border-surface-variant/50">
        <h3 class="headline-md font-headline font-semibold text-primary mb-6 flex items-center gap-2">
          <span class="material-symbols-outlined">contact_phone</span>Contatos de Emergência
        </h3>

        <div class="space-y-6">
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
              v-mask="maskPhoneBR"
              type="tel"
              class="field"
              placeholder="(00) 0000-0000 / (00) 00000-0000"
              autocomplete="telephone"
              inputmode="tel"
            />
          </div>
        </div>
      </section>

      <!-- Barra de ações -->
      <footer
        class="flex flex-col-reverse sm:flex-row justify-end gap-3 sm:gap-4 pt-6 border-t border-surface-variant"
      >
        <button
          type="button"
          @click="goBack"
          :disabled="loading"
          class="btn-secondary w-full sm:w-auto"
          title="Cancelar"
        >
          Cancelar
        </button>
        <button
          type="submit"
          :disabled="!canEdit || loading"
          class="btn-primary w-full sm:w-auto"
          :title="isEditing ? 'Atualizar residente' : 'Criar residente'"
        >
          <template v-if="loading">Salvando...</template>
          <template v-else>Salvar</template>
        </button>
      </footer>
    </form>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from "vue";
import { useResidentsStore } from "../store";
import { deleteResidentPhoto, updateResidentPhoto, type ResidentStatus, type ResidentCareStatus } from "../api";
import { useRoute, useRouter } from "vue-router";
import { usePermission } from "../../../shared/composables/usePermission";
import { useToast } from "../../../shared/composables/useToast";
import { vMask, maskCpf, maskPhoneBR } from "../../../shared/directives/mask";
import { useTranslator } from "@/i18n";
import { extractApiErrorLocalized, translateValidationMessage } from "@/shared/errors";

const route = useRoute();
const router = useRouter();
const { hasRole } = usePermission();
const { push } = useToast();
const translator = useTranslator();
const store = useResidentsStore();

const isEditing = computed(() => route.params.id !== undefined);
const canEdit = computed(() => hasRole(["admin", "nurse"]));

const loading = ref(false);
const error = ref<string | null>(null);

const uploading = ref(false);
const deletingPhoto = ref(false);
const photoFailed = ref(false);
const pendingPhoto = ref<File | null>(null);
const photoUrl = ref("");

// Estado padrão do formulário
const emptyForm = () => ({
  name: "",
  birth_date: "",
  cpf: "",
  admission_date: "",
  room: "",
  status: "active" as ResidentStatus,
  care_status: "stable" as ResidentCareStatus,
  emergency_contact_name: "",
  emergency_contact_phone: "",
});

// Form state
const formData = reactive(emptyForm());

// Current resident when editing
const currentResident = computed(() => store.currentResident);

// Converte data ISO ("2026-09-04T00:00:00.000000Z") para o formato YYYY-MM-DD,
// exigido pelo <input type="date"> do HTML.
const toDateInputValue = (value: string | null | undefined): string => {
  if (!value) return "";
  // Pega apenas a parte da data (antes do 'T').
  const match = value.match(/^\d{4}-\d{2}-\d{2}/);
  return match ? match[0] : "";
};

const resetForm = () => {
  clearPendingPhoto();
  Object.assign(formData, emptyForm());
  store.clearCurrent();
};

const clearPendingPhoto = () => {
  if (photoUrl.value.startsWith("blob:")) {
    URL.revokeObjectURL(photoUrl.value);
  }
  pendingPhoto.value = null;
  photoUrl.value = "";
  photoFailed.value = false;
};

const loadResident = async (id: number) => {
  loading.value = true;
  error.value = null;
try {
      const resident = await store.loadOne(id);
      if (resident) {
        formData.name = resident.name;
        formData.birth_date = toDateInputValue(resident.birth_date);
        formData.cpf = resident.cpf ?? "";
        formData.admission_date = toDateInputValue(resident.admission_date);
        formData.room = resident.room ?? "";
        formData.status = resident.status.value;
        formData.care_status = resident.care_status.value;
        formData.emergency_contact_name = resident.emergency_contact_name ?? "";
        formData.emergency_contact_phone = resident.emergency_contact_phone ?? "";
        photoUrl.value = resident.photo_url ?? "";
      }
    } finally {
      loading.value = false;
    }
};

onMounted(() => {
  if (isEditing.value) {
    loadResident(Number(route.params.id));
  } else {
    // Garante que não sobrem dados de uma edição anterior (store é singleton).
    resetForm();
  }
});

// O Vue Router reutiliza a instância do componente ao navegar entre
// "/residentes/novo" e "/residentes/:id/editar". Recarrega/reinicia de
// acordo com a rota para não exibir dados obsoletos.
watch(
  () => route.params.id,
  () => {
    if (isEditing.value) {
      loadResident(Number(route.params.id));
    } else {
      resetForm();
    }
  },
);

// Derived
const birthDateError = computed(() => {
  if (!formData.birth_date) return false;
  const birth = new Date(formData.birth_date);
  return birth > new Date();
});

watch(
  () => photoUrl.value,
  () => {
    photoFailed.value = false;
  },
);

async function handlePhotoUpload(e: Event) {
  const input = e.target as HTMLInputElement;
  const file = input.files?.[0];
  if (!file) return;

  const allowedTypes = ["image/jpeg", "image/png", "image/webp"];
  if (!allowedTypes.includes(file.type)) {
    push("Formato de imagem inválido. Use JPEG, PNG ou WebP.", "error");
    input.value = "";
    return;
  }
  if (file.size > 5 * 1024 * 1024) {
    push("Arquivo muito grande. Tamanho máximo: 5MB.", "error");
    input.value = "";
    return;
  }

  if (!isEditing.value) {
    clearPendingPhoto();
    pendingPhoto.value = file;
    photoUrl.value = URL.createObjectURL(file);
    input.value = "";
    return;
  }

  uploading.value = true;
  try {
    const newPhotoUrl = await updateResidentPhoto(Number(route.params.id), file);
    photoUrl.value = newPhotoUrl;
    store.patchPhotoUrl(Number(route.params.id), newPhotoUrl);
    push("Foto atualizada com sucesso.", "success");
  } catch {
    push("Erro ao fazer upload da foto.", "error");
  } finally {
    uploading.value = false;
    input.value = "";
  }
}

async function handlePhotoDelete() {
  if (isEditing.value && !photoUrl.value) return;

  if (!isEditing.value) {
    clearPendingPhoto();
    push("Foto selecionada removida.", "success");
    return;
  }

  deletingPhoto.value = true;
  try {
    await deleteResidentPhoto(Number(route.params.id));
    photoUrl.value = "";
    store.patchPhotoUrl(Number(route.params.id), null);
    push("Foto removida com sucesso.", "success");
  } catch {
    push("Erro ao remover a foto.", "error");
  } finally {
    deletingPhoto.value = false;
  }
}

// Submit handler
const onSubmit = async (e: Event) => {
  e.preventDefault();

  if (birthDateError.value) return;

  const payload = {
    name: formData.name,
    birth_date: formData.birth_date,
    cpf: formData.cpf ? formData.cpf.replace(/\D/g, "") : null,
    admission_date: formData.admission_date,
    room: formData.room || null,
    status: formData.status,
    care_status: formData.care_status,
    emergency_contact_name: formData.emergency_contact_name || null,
    emergency_contact_phone: formData.emergency_contact_phone || null,
    discharge_date: isEditing.value ? currentResident.value?.discharge_date ?? null : null,
  };

  try {
    let createdResident: Awaited<ReturnType<typeof store.create>> | null = null;
    if (isEditing.value && currentResident.value?.id) {
      await store.update(currentResident.value.id, payload);
    } else {
      createdResident = await store.create(payload);
    }

    if (createdResident && pendingPhoto.value) {
      try {
        await updateResidentPhoto(createdResident.id, pendingPhoto.value);
      } catch {
        push("Residente criado, mas houve erro ao enviar a foto.", "error");
      }
    }
    clearPendingPhoto();
    router.push({ name: "resident-list" });
  } catch (e: unknown) {
    // 422: as mensagens do Laravel vêm em inglês — traduz por campo para não
    // vazar "The cpf format is invalid." na tela (TASK-600).
    const apiErrors = (
      e as { response?: { data?: { errors?: Record<string, string[]> } } }
    )?.response?.data?.errors;

    if (apiErrors) {
      error.value = Object.entries(apiErrors)
        .map(([field, messages]) =>
          translateValidationMessage(translator, field, messages?.[0]),
        )
        .join(" ");
    } else {
      error.value = extractApiErrorLocalized(translator, e, "errors.api.unknown");
    }
  }
};

// Navigate back
const goBack = () => {
  router.push({ name: "resident-list" });
};
</script>
