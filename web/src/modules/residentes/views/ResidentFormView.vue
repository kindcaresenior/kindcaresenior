<template>
  <div class="resident-form-view p-4 md:p-6">
    <!-- Cabeçalho com trilha de navegação -->
    <header class="mb-8">
      <nav
        class="flex body-sm text-on-surface-variant mb-2"
        :aria-label="t('residents.form.breadcrumbAriaLabel')"
      >
        <ol class="flex items-center gap-2">
          <li>
            <router-link :to="{ name: 'resident-list' }" class="hover:text-primary transition-colors">
              {{ t("common.nav.residents") }}
            </router-link>
          </li>
          <li>
            <span class="material-symbols-outlined text-sm">chevron_right</span>
          </li>
          <li class="text-primary font-semibold">
            {{ isEditing ? t("common.actions.edit") : t("residents.form.breadcrumbRegister") }}
          </li>
        </ol>
      </nav>
      <div class="flex items-center justify-between gap-4">
        <div>
          <h2 class="display-lg font-bold text-on-surface font-headline">
            {{ isEditing ? t("residents.form.title.edit") : t("residents.form.title.new") }}
          </h2>
          <p class="body-md text-on-surface-variant mt-1">
            {{ isEditing ? t("residents.form.subtitle.edit") : t("residents.form.subtitle.new") }}
          </p>
        </div>
        <div
          class="bg-primary/10 text-primary px-3 py-1 rounded-full flex items-center gap-2 border border-primary/20"
        >
          <span class="w-2 h-2 bg-primary rounded-full"></span>
          <span class="font-bold label-md">
            {{ isEditing ? t("residents.form.badge.edit") : t("residents.form.badge.new") }}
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
      v-if="!loading && (error || submitError)"
      class="rounded-lg p-4 bg-error-container text-on-error-container body-md mb-6"
      role="alert"
    >
      {{ error || submitError }}
    </section>

    <form v-if="!loading && !error" @submit.prevent="onSubmit" class="max-w-4xl mx-auto space-y-6" novalidate>
      <template v-if="isEditing">
        <input type="hidden" name="id" :value="currentResident?.id" />
      </template>

      <!-- Seção 1: Identificação -->
      <section class="bg-surface-container-lowest rounded-lg p-6 shadow-sm border border-surface-variant/50">
        <h3 class="headline-md font-headline font-semibold text-primary mb-6 flex items-center gap-2">
          <span class="material-symbols-outlined">badge</span>{{ t("residents.form.sections.identification") }}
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
                <span class="label-md">{{ t("residents.form.photo.label") }}</span>
              </template>
            </div>
            <p class="body-sm text-on-surface-variant">{{ t("residents.form.photo.caption") }}</p>
            <div v-if="canEdit" class="flex items-center gap-2">
              <label
                for="photoFileInput"
                class="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border border-outline-variant bg-surface-container-lowest text-on-surface hover:bg-surface-container-low transition-colors cursor-pointer"
              >
                <span class="material-symbols-outlined text-sm">photo_camera</span>
                {{
                  uploading
                    ? t("residents.form.photo.uploading")
                    : photoUrl
                      ? t("residents.form.photo.change")
                      : t("residents.form.photo.upload")
                }}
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
                {{ deletingPhoto ? t("residents.form.photo.removing") : t("residents.form.photo.remove") }}
              </button>
            </div>
          </div>

          <div class="flex-1 grid grid-cols-1 md:grid-cols-2 gap-6">
            <div class="form-group md:col-span-2">
              <label class="field-label" for="nome">
                {{ t("residents.form.fields.name") }} <span class="text-error">*</span>
              </label>
              <input
                id="nome"
                v-model="formData.name"
                type="text"
                class="field"
                :placeholder="t('residents.form.fields.namePlaceholder')"
                required
                :disabled="!canEdit"
                autocomplete="name"
                autofocus
              />
            </div>

            <div class="form-group">
              <label class="field-label" for="data-nascimento">
                {{ t("residents.form.fields.birthDate") }} <span class="text-error">*</span>
              </label>
              <input
                id="data-nascimento"
                v-model="formData.birth_date"
                type="date"
                class="field"
                required
                :disabled="!canEdit"
              />
              <p v-if="birthDateError" class="text-error body-sm mt-1">
                {{ t("residents.form.fields.birthDateInFuture") }}
              </p>
            </div>

            <div class="form-group">
              <label class="field-label" for="cpf">{{ t("residents.form.fields.cpf") }}</label>
              <input
                id="cpf"
                v-model="formData.cpf"
                v-mask="maskCpf"
                type="text"
                class="field"
                :placeholder="t('residents.form.fields.cpfPlaceholder')"
                autocomplete="off"
                inputmode="numeric"
              />
            </div>

            <div class="form-group">
              <label class="field-label" for="data-admissao">
                {{ t("residents.form.fields.admissionDate") }} <span class="text-error">*</span>
              </label>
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
              <label class="field-label" for="data-alta">{{ t("residents.form.fields.dischargeDate") }}</label>
              <input
                id="data-alta"
                v-model="formData.discharge_date"
                type="date"
                class="field"
                :min="dischargeMin"
                :disabled="!canEdit"
                :aria-invalid="dischargeDateError || undefined"
                :aria-describedby="datesOutOfOrder || legacyNotice ? 'alta-validacao' : undefined"
              />
              <p v-if="datesOutOfOrder || legacyNotice" id="alta-validacao" class="body-sm mt-1 text-error" role="alert">
                {{ datesOutOfOrder
                  ? t("errors.validation.after", { field: t("common.fields.discharge_date"), date: t("common.fields.admission_date") })
                  : t("residents.form.fields.legacyDischargeDate", { date: legacyDischarge }) }}
              </p>
            </div>

            <div class="form-group">
              <label class="field-label" for="quarto">{{ t("residents.form.fields.room") }}</label>
              <input
                id="quarto"
                v-model="formData.room"
                type="text"
                class="field"
                :placeholder="t('residents.form.fields.roomPlaceholder')"
                autocomplete="room-number"
              />
            </div>

            <div class="form-group">
              <label class="field-label" for="wing">{{ t("residents.form.fields.wing") }}</label>
              <select id="wing" v-model="formData.wing_id" class="field" data-test="input-wing">
                <option value="">{{ t("residents.form.fields.wingNone") }}</option>
                <option v-for="option in wingOptions" :key="option.id" :value="String(option.id)">{{ option.label }}</option>
              </select>
              <p v-if="wingsError" class="mt-1 body-sm text-error" role="alert" data-test="wing-load-error">
                {{ t("residents.form.fields.wingLoadError") }}
                <button type="button" class="underline min-h-11" @click="loadWings">{{ t("common.actions.retry") }}</button>
              </p>
            </div>

            <div class="form-group">
              <label class="field-label" for="status">
                {{ t("residents.form.fields.status") }}<span class="text-error">*</span>
              </label>
              <select
                id="status"
                v-model="formData.status"
                class="field appearance-none"
                required
                :disabled="!canEdit"
              >
                <option
                  v-for="option in statusOptions"
                  :key="option"
                  :value="option"
                >
                  {{ t(`residents.status.${option}`) }}
                </option>
              </select>
            </div>

            <div class="form-group">
              <label class="field-label" for="care_status">
                {{ t("residents.form.fields.careStatus") }}
              </label>
              <select
                id="care_status"
                v-model="formData.care_status"
                class="field appearance-none"
                :disabled="!canEdit"
              >
                <option
                  v-for="option in careStatusOptions"
                  :key="option"
                  :value="option"
                >
                  {{ t(`residents.careStatus.${option}`) }}
                </option>
              </select>
            </div>
          </div>
        </div>
      </section>

      <!-- Seção 2: Contatos de Emergência -->
      <section class="bg-surface-container-lowest rounded-lg p-6 shadow-sm border border-surface-variant/50">
        <h3 class="headline-md font-headline font-semibold text-primary mb-6 flex items-center gap-2">
          <span class="material-symbols-outlined">contact_phone</span>{{ t("residents.form.sections.emergencyContacts") }}
        </h3>

        <div class="space-y-6">
          <div class="form-group">
            <label class="field-label" for="contato-nome">
              {{ t("residents.form.fields.emergencyContactName") }}
            </label>
            <input
              id="contato-nome"
              v-model="formData.emergency_contact_name"
              type="text"
              class="field"
              :placeholder="t('residents.form.fields.emergencyContactNamePlaceholder')"
              autocomplete="name"
            />
          </div>

          <div class="form-group">
            <label class="field-label" for="contato-telefone">
              {{ t("residents.form.fields.emergencyContactPhone") }}
            </label>
            <input
              id="contato-telefone"
              v-model="formData.emergency_contact_phone"
              v-mask="maskPhoneBR"
              type="tel"
              class="field"
              :placeholder="t('residents.form.fields.emergencyContactPhonePlaceholder')"
              autocomplete="tel-area-code tel-local tel mobile"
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
          :title="t('common.actions.cancel')"
        >
          {{ t("common.actions.cancel") }}
        </button>
        <button
          type="submit"
          :disabled="!canEdit || loading"
          class="btn-primary w-full sm:w-auto"
          :title="
            isEditing
              ? t('residents.form.actions.saveTitle.update')
              : t('residents.form.actions.saveTitle.create')
          "
        >
          <template v-if="loading">{{ t("residents.actions.saving") }}</template>
          <template v-else>{{ t("common.actions.save") }}</template>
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
import { useLocale, useTranslator } from "@/i18n";
import { extractApiErrorLocalized, translateValidationMessage } from "@/shared/errors";
import { listWings, type Wing } from "@/modules/wings";

const route = useRoute();
const router = useRouter();
const { hasRole } = usePermission();
const { push } = useToast();
const translator = useTranslator();
const { t } = translator;
const { d } = useLocale();
const store = useResidentsStore();

// Rótulos dos <select> saem de `residents.status.<valor>` /
// `residents.careStatus.<valor>` — as mesmas chaves do badge e do filtro, para
// o mesmo status nunca aparecer escrito de dois jeitos na tela.
const statusOptions = [
  "active",
  "leave",
  "hospitalized",
  "pre_admission",
  "discharged",
  "transferred",
  "deceased",
] as const;
const careStatusOptions = ["stable", "under_observation", "special_care"] as const;

const isEditing = computed(() => route.params.id !== undefined);
const canEdit = computed(() => hasRole(["admin", "nurse"]));

const loading = ref(false);
const error = ref<string | null>(null);
const submitError = ref<string | null>(null);
// Saved legacy discharge (formatted) that was not after admission; the field
// opens empty and the notice stays until a date is filled in.
const legacyDischarge = ref<string | null>(null);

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
  discharge_date: "",
  room: "",
  wing_id: "",
  status: "active" as ResidentStatus,
  care_status: "stable" as ResidentCareStatus,
  emergency_contact_name: "",
  emergency_contact_phone: "",
});

// Form state
const formData = reactive(emptyForm());

// Current resident when editing
const currentResident = computed(() => store.currentResident);

// Wings of the user's facility (TASK-711). Only active wings are offered, but a
// resident already in an inactive wing keeps it visible in the field.
const wings = ref<Wing[]>([]);
const wingsError = ref(false);
const wingOptions = computed(() => {
  const options = wings.value
    .filter((wing) => wing.status === "active")
    .map((wing) => ({ id: wing.id, label: wing.name }));
  const current = currentResident.value?.wing;
  if (current && formData.wing_id === String(current.id) && !options.some((option) => option.id === current.id)) {
    options.unshift({ id: current.id, label: t("residents.form.fields.wingInactive", { name: current.name }) });
  }
  return options;
});

const loadWings = async () => {
  wingsError.value = false;
  try {
    wings.value = await listWings();
  } catch {
    wingsError.value = true;
  }
};

// Converte data ISO ("2026-09-04T00:00:00.000000Z") para o formato YYYY-MM-DD,
// exigido pelo <input type="date"> do HTML.
const toDateInputValue = (value: string | null | undefined): string => {
  if (!value) return "";
  // Pega apenas a parte da data (antes do 'T').
  const match = value.match(/^\d{4}-\d{2}-\d{2}/);
  return match ? match[0] : "";
};

const resetForm = () => {
  submitError.value = null;
  legacyDischarge.value = null;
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
  submitError.value = null;
  try {
      const resident = await store.loadOne(id);
      if (resident) {
        formData.name = resident.name;
        formData.birth_date = toDateInputValue(resident.birth_date);
        formData.cpf = resident.cpf ?? "";
        formData.admission_date = toDateInputValue(resident.admission_date);
        formData.discharge_date = toDateInputValue(resident.discharge_date);
        // A legacy discharge that is not after admission opens empty: the
        // message shows the saved value so it can be filled in correctly.
        legacyDischarge.value = null;
        if (formData.discharge_date && formData.discharge_date <= formData.admission_date) {
          legacyDischarge.value = d(new Date(`${formData.discharge_date}T00:00:00Z`), {
            day: "2-digit", month: "2-digit", year: "numeric", timeZone: "UTC",
          });
          formData.discharge_date = "";
        }
        formData.room = resident.room ?? "";
        formData.wing_id = resident.wing ? String(resident.wing.id) : "";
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
  loadWings();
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

const admissionChanged = computed(() => formData.admission_date !== toDateInputValue(currentResident.value?.admission_date));
const dischargeChanged = computed(() => formData.discharge_date !== toDateInputValue(currentResident.value?.discharge_date));
// Discharge is at least one day after admission (same rule as the API).
const dischargeMin = computed(() => {
  if (!formData.admission_date) return undefined;
  const next = new Date(`${formData.admission_date}T00:00:00Z`);
  next.setUTCDate(next.getUTCDate() + 1);
  return next.toISOString().slice(0, 10);
});
const datesOutOfOrder = computed(() => Boolean(
  formData.admission_date && formData.discharge_date && formData.discharge_date <= formData.admission_date,
));
// An invalid discharge date never saves.
const dischargeDateError = datesOutOfOrder;
const legacyNotice = computed(() => Boolean(legacyDischarge.value && !formData.discharge_date));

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
    push(t("residents.form.toasts.invalidImageFormat"), "error");
    input.value = "";
    return;
  }
  if (file.size > 5 * 1024 * 1024) {
    push(t("residents.form.toasts.fileTooLarge"), "error");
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
    push(t("residents.form.toasts.photoUpdated"), "success");
  } catch {
    push(t("residents.form.toasts.photoUploadError"), "error");
  } finally {
    uploading.value = false;
    input.value = "";
  }
}

async function handlePhotoDelete() {
  if (isEditing.value && !photoUrl.value) return;

  if (!isEditing.value) {
    clearPendingPhoto();
    push(t("residents.form.toasts.photoRemovedFromSelection"), "success");
    return;
  }

  deletingPhoto.value = true;
  try {
    await deleteResidentPhoto(Number(route.params.id));
    photoUrl.value = "";
    store.patchPhotoUrl(Number(route.params.id), null);
    push(t("residents.form.toasts.photoRemoved"), "success");
  } catch {
    push(t("residents.form.toasts.photoRemoveError"), "error");
  } finally {
    deletingPhoto.value = false;
  }
}

// Submit handler
const onSubmit = async (e: Event) => {
  e.preventDefault();

  submitError.value = null;
  if (birthDateError.value) return;
  if (dischargeDateError.value) {
    document.getElementById("data-alta")?.focus();
    return;
  }

  const payload = {
    name: formData.name,
    birth_date: formData.birth_date,
    cpf: formData.cpf ? formData.cpf.replace(/\D/g, "") : null,
    admission_date: formData.admission_date,
    room: formData.room || null,
    wing_id: formData.wing_id ? Number(formData.wing_id) : null,
    status: formData.status,
    care_status: formData.care_status,
    emergency_contact_name: formData.emergency_contact_name || null,
    emergency_contact_phone: formData.emergency_contact_phone || null,
    discharge_date: formData.discharge_date || null,
  };

  try {
    let createdResident: Awaited<ReturnType<typeof store.create>> | null = null;
    if (isEditing.value && currentResident.value?.id) {
      const { admission_date, discharge_date, ...fields } = payload;
      await store.update(currentResident.value.id, {
        ...fields,
        ...(admissionChanged.value ? { admission_date } : {}),
        ...(dischargeChanged.value ? { discharge_date } : {}),
      });
    } else {
      createdResident = await store.create(payload);
    }

    if (createdResident && pendingPhoto.value) {
      try {
        await updateResidentPhoto(createdResident.id, pendingPhoto.value);
      } catch {
        push(t("residents.form.toasts.createdWithPhotoError"), "error");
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
      submitError.value = Object.entries(apiErrors)
        .map(([field, messages]) =>
          translateValidationMessage(translator, field, messages?.[0]),
        )
        .join(" ");
    } else {
      submitError.value = extractApiErrorLocalized(translator, e, "errors.api.unknown");
    }
  }
};

// Navigate back
const goBack = () => {
  router.push({ name: "resident-list" });
};
</script>
