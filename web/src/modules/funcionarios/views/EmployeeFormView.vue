<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from "vue";
import { useRoute, useRouter } from "vue-router";
import {
  Listbox,
  ListboxButton,
  ListboxOption,
  ListboxOptions,
} from "@headlessui/vue";
import AppModal from "@/shared/components/AppModal.vue";
import AppTextField from "@/shared/components/AppTextField.vue";
import { roleLabelKey, usePermission } from "@/shared/composables/usePermission";
import { useAuthStore } from "@/shared/stores/auth";
import FacilitySelect from "@/modules/facilities/components/FacilitySelect.vue";
import { useToast } from "@/shared/composables/useToast";
import { useEmployeeStore } from "@/modules/funcionarios";
import {
  deleteEmployeePhoto,
  listEmployeePositions,
  updateEmployeePhoto,
} from "@/modules/funcionarios/api";
import type {
  EmployeePayload,
  EmployeePosition,
  EmployeeRole,
  EmployeeStatus,
} from "@/modules/funcionarios/types";
import { createWing, listWings, type Wing, type WingPayload, type WingType } from "@/modules/wings";
import { extractApiErrorLocalized, translateValidationMessage } from "@/shared/errors";
import { maskCpf, maskPhoneBR } from "@/shared/directives/mask";
import { useLocale, useTranslator } from "@/i18n";

const route = useRoute();
const router = useRouter();
const store = useEmployeeStore();
const { t, te } = useLocale();
const translator = useTranslator();
const { push } = useToast();
const { isAdmin } = usePermission();
const authStore = useAuthStore();
// Only admins pick the facility (TASK-709); others always use their own.
const facilityId = ref<number | null>(null);

const isEditing = computed(() => route.params.id !== undefined);
const loading = ref(false);
const loadingCatalogs = ref(false);
const saving = ref(false);
const linkCandidate = ref<{ id: number; name: string; roles: string[] } | null>(null);
const linkPayload = ref<EmployeePayload | null>(null);
const linkRole = ref<EmployeeRole | "">("");
const loadError = ref<string | null>(null);
const uploading = ref(false);
const deletingPhoto = ref(false);
const photoFailed = ref(false);
const pendingPhoto = ref<File | null>(null);
const resettingPassword = ref(false);
const resetPasswordOpen = ref(false);
const newPassword = ref("");
const newPasswordConfirmation = ref("");
const resetPasswordError = ref("");

const positions = ref<EmployeePosition[]>([]);
const wings = ref<Wing[]>([]);

const activePositions = computed(() => positions.value.filter((p) => p.status !== "inactive"));
const activeWings = computed(() => wings.value.filter((w) => w.status === "active"));

interface EmployeeForm {
  name: string;
  email: string;
  cpf: string;
  phone: string;
  birth_date: string;
  position_id: string;
  status: EmployeeStatus;
  registry: string;
  wing_id: string;
  access_enabled: boolean;
  access_role: EmployeeRole;
  password: string;
  send_instructions: boolean;
  photo_url: string;
}

const roleOptions: { value: EmployeeRole; label: string }[] = [
  { value: "nurse", label: t(roleLabelKey("nurse")) },
  { value: "caregiver", label: t(roleLabelKey("caregiver")) },
];

// Opções carregadas de catálogo: o rótulo é resolvido na view para que a troca
// de locale reaja sem remontar o array.
const STATUS_OPTIONS: { value: EmployeeStatus; labelKey: string }[] = [
  { value: "active", labelKey: "employees.form.statusOptions.active" },
  { value: "inactive", labelKey: "employees.form.statusOptions.inactive" },
];

const WING_TYPE_OPTIONS: { value: WingType; labelKey: string }[] = [
  { value: "wing", labelKey: "employees.wingType.wing" },
  { value: "care_station", labelKey: "employees.wingType.care_station" },
];

function statusOptionLabel(status: EmployeeStatus): string {
  return t(`employees.form.statusOptions.${status}`);
}

function wingTypeOptionLabel(type: WingType): string {
  const key = `employees.wingType.${type}`;
  return te(key) ? t(key) : type;
}

// Rótulo de enum com queda para o valor cru: status novo da API não pode virar
// caminho de chave na tela.
function statusLabel(status: string): string {
  const key = `employees.status.${status}`;
  return te(key) ? t(key) : status;
}

const selectedPositionLabel = computed(() => {
  if (!formData.position_id) return t("employees.form.fields.positionPlaceholder");
  const pos = positions.value.find((p) => String(p.id) === String(formData.position_id));
  return pos ? pos.name : t("employees.form.fields.positionPlaceholder");
});

const selectedStatusLabel = computed(() => statusOptionLabel(formData.status));

const selectedWingLabel = computed(() => {
  if (!formData.wing_id) return t("employees.form.fields.wingPlaceholder");
  const wing = wings.value.find((w) => String(w.id) === String(formData.wing_id));
  return wing
    ? `${wing.name}${wing.floor ? ` (${wing.floor})` : ""}`
    : t("employees.form.fields.wingPlaceholder");
});

const selectedRoleLabel = computed(() => {
  if (!formData.access_role) return t("employees.form.access.profilePlaceholder");
  return t(roleLabelKey(formData.access_role));
});

const selectedWingTypeLabel = computed(() =>
  wingForm.type ? wingTypeOptionLabel(wingForm.type) : wingTypeOptionLabel("wing"),
);

const DEFAULT_ROLE: EmployeeRole = "caregiver";

const emptyForm = (): EmployeeForm => ({
  name: "",
  email: "",
  cpf: "",
  phone: "",
  birth_date: "",
  position_id: "",
  status: "active",
  registry: "",
  wing_id: "",
  access_enabled: false,
  access_role: DEFAULT_ROLE,
  password: "",
  send_instructions: false,
  photo_url: "",
});

const formData = reactive<EmployeeForm>(emptyForm());
const fieldErrors = reactive<Record<string, string>>({});

const hasLinkedUser = computed(() => store.currentEmployee?.access != null);

const toDateInputValue = (value: string | null | undefined): string => {
  if (!value) return "";
  const match = value.match(/^\d{4}-\d{2}-\d{2}/);
  return match ? match[0] : "";
};

const revokePreviewUrl = () => {
  if (formData.photo_url.startsWith("blob:")) {
    URL.revokeObjectURL(formData.photo_url);
  }
};

const clearPendingPhoto = () => {
  pendingPhoto.value = null;
  revokePreviewUrl();
  formData.photo_url = "";
};

const resetForm = () => {
  clearPendingPhoto();
  Object.assign(formData, emptyForm());
  facilityId.value = authStore.user?.facility_id ?? null;
  for (const key of Object.keys(fieldErrors)) {
    fieldErrors[key] = "";
  }
  resettingPassword.value = false;
  resetPasswordOpen.value = false;
  newPassword.value = "";
  newPasswordConfirmation.value = "";
  resetPasswordError.value = "";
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
      // A diretiva `v-mask` formata o valor carregado no próprio input.
      formData.cpf = employee.cpf ?? "";
      formData.status = employee.status;
      formData.phone = employee.phone ?? "";
      formData.birth_date = toDateInputValue(employee.birth_date);
      formData.position_id = employee.position?.id != null ? String(employee.position.id) : "";
      formData.registry = employee.registry ?? "";
      formData.wing_id = employee.wing?.id != null ? String(employee.wing.id) : "";
      facilityId.value = employee.facility_id;
      if (isAdmin.value && wingsFacilityId.value !== employee.facility_id) await loadWings();
      formData.photo_url = employee.photo_url ?? "";
      formData.access_role =
        employee.access?.role === "nurse" || employee.access?.role === "caregiver"
          ? employee.access.role
          : DEFAULT_ROLE;
      formData.password = "";
      formData.send_instructions = false;
      formData.access_enabled = employee.access?.status === "active";
      resettingPassword.value = false;
      resetPasswordOpen.value = false;
      newPassword.value = "";
      newPasswordConfirmation.value = "";
      resetPasswordError.value = "";
    }
  } catch (e: unknown) {
    loadError.value = extractApiErrorLocalized(
      translator,
      e,
      "errors.api.unknown",
    );
  } finally {
    loading.value = false;
  }
};

// Wings always come from the employee's final facility (TASK-711). Only the
// latest request may fill the list, so a slow answer for an earlier facility
// never offers wings of the wrong one.
let wingsRequest = 0;
const wingsFacilityId = ref<number | null>(null);

const loadWings = async () => {
  const request = ++wingsRequest;
  const facility = isAdmin.value ? facilityId.value : null;
  try {
    const list = await listWings(facility);
    if (request !== wingsRequest) return;
    wings.value = list;
    wingsFacilityId.value = facility ?? authStore.user?.facility_id ?? null;
  } catch {
    if (request === wingsRequest) push(t("employees.messages.catalogsFailed"), "error");
  }
};

const loadCatalogs = async () => {
  loadingCatalogs.value = true;
  try {
    const [positionList] = await Promise.all([listEmployeePositions(true), loadWings()]);
    positions.value = positionList;
  } catch {
    push(t("employees.messages.catalogsFailed"), "error");
  } finally {
    loadingCatalogs.value = false;
  }
};

// An admin changing the facility drops the wing: it belongs to the old one.
const onFacilityChange = (value: number | null) => {
  facilityId.value = value;
  formData.wing_id = "";
  wings.value = [];
  loadWings();
};

// New wings are created in the user's own facility, so the shortcut only
// makes sense while the form uses it.
const canCreateWing = computed(() => !isAdmin.value || facilityId.value === (authStore.user?.facility_id ?? null));

onMounted(async () => {
  await loadCatalogs();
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

watch(
  () => formData.photo_url,
  () => {
    photoFailed.value = false;
  },
);

/* ---------- Wing modal ---------- */
const wingModalOpen = ref(false);
const wingSaving = ref(false);
const wingForm = reactive<WingPayload>({
  name: "",
  description: null,
  floor: null,
  type: "wing",
});
const wingErrors = reactive<{ name: string }>({ name: "" });

const openWingModal = () => {
  wingForm.name = "";
  wingForm.description = null;
  wingForm.floor = null;
  wingForm.type = "wing";
  wingErrors.name = "";
  wingModalOpen.value = true;
};

const saveWing = async () => {
  wingErrors.name = "";
  if (!wingForm.name.trim()) {
    wingErrors.name = t("employees.messages.wingErrors.name");
    return;
  }
  wingSaving.value = true;
  try {
    const created = await createWing({
      name: wingForm.name.trim(),
      description: wingForm.description?.trim() || null,
      floor: wingForm.floor?.trim() || null,
      type: wingForm.type as WingType,
    });
    wings.value.push(created);
    formData.wing_id = String(created.id);
    wingModalOpen.value = false;
    push(t("employees.messages.wingCreated"), "success");
  } catch (e: unknown) {
    push(extractApiErrorLocalized(translator, e, "errors.api.unknown"), "error");
  } finally {
    wingSaving.value = false;
  }
};

/* ---------- Client-side validation ---------- */
function isValidCpf(value: string): boolean {
  const digits = value.replace(/\D/g, "");
  if (digits.length !== 11) return false;
  if (/^(\d)\1{10}$/.test(digits)) return false;
  for (let t = 9; t < 11; t++) {
    let sum = 0;
    for (let i = 0; i < t; i++) {
      sum += Number(digits[i]) * (t + 1 - i);
    }
    const check = ((sum * 10) % 11) % 10;
    if (Number(digits[t]) !== check) return false;
  }
  return true;
}

function validate(): boolean {
  fieldErrors.name = "";
  fieldErrors.email = "";
  fieldErrors.cpf = "";
  fieldErrors.birth_date = "";
  fieldErrors.position_id = "";
  fieldErrors.access_role = "";
  fieldErrors.password = "";
  fieldErrors.status = "";

  if (!formData.name.trim()) fieldErrors.name = t("employees.messages.errors.name");
  if (!formData.email.trim()) fieldErrors.email = t("employees.messages.errors.email");
  else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) {
    fieldErrors.email = t("employees.messages.errors.emailInvalid");
  }
  if (!formData.cpf.trim()) fieldErrors.cpf = t("employees.messages.errors.cpf");
  else if (!isValidCpf(formData.cpf)) fieldErrors.cpf = t("employees.messages.errors.cpfInvalid");
  if (!formData.birth_date) {
    fieldErrors.birth_date = t("employees.messages.errors.birthDate");
  }
  if (!formData.position_id) {
    fieldErrors.position_id = t("employees.messages.errors.position");
  }
  if (formData.access_enabled) {
    if (!formData.access_role) {
      fieldErrors.access_role = t("employees.messages.errors.accessRole");
    }
  }

  return (
    !fieldErrors.name &&
    !fieldErrors.email &&
    !fieldErrors.cpf &&
    !fieldErrors.birth_date &&
    !fieldErrors.position_id &&
    !fieldErrors.access_role &&
    !fieldErrors.password
  );
}

/* ---------- Photo upload ---------- */
async function handlePhotoUpload(e: Event) {
  const input = e.target as HTMLInputElement;
  const file = input.files?.[0];
  if (!file) return;

  const allowedTypes = ["image/jpeg", "image/png", "image/webp"];
  if (!allowedTypes.includes(file.type)) {
    push(t("employees.form.photo.errors.invalidFormat"), "error");
    input.value = "";
    return;
  }
  if (file.size > 5 * 1024 * 1024) {
    push(t("employees.form.photo.errors.tooLarge"), "error");
    input.value = "";
    return;
  }

  if (!isEditing.value) {
    clearPendingPhoto();
    pendingPhoto.value = file;
    formData.photo_url = URL.createObjectURL(file);
    input.value = "";
    return;
  }

  uploading.value = true;
  try {
    const employeeId = Number(route.params.id);
    const newPhotoUrl = await updateEmployeePhoto(employeeId, file);
    formData.photo_url = newPhotoUrl;
    push(t("employees.form.photo.errors.updated"), "success");
  } catch {
    push(t("employees.form.photo.errors.uploadFailed"), "error");
  } finally {
    uploading.value = false;
    input.value = "";
  }
}

async function handlePhotoDelete() {
  if (isEditing.value && !formData.photo_url) return;

  if (!isEditing.value) {
    clearPendingPhoto();
    push(t("employees.form.photo.errors.pendingRemoved"), "success");
    return;
  }

  deletingPhoto.value = true;
  try {
    const employeeId = Number(route.params.id);
    await deleteEmployeePhoto(employeeId);
    formData.photo_url = "";
    push(t("employees.form.photo.errors.removed"), "success");
  } catch {
    push(t("employees.form.photo.errors.removeFailed"), "error");
  } finally {
    deletingPhoto.value = false;
  }
}

/* ---------- Submit ---------- */
const onSubmit = async (confirmed = false) => {
  if (saving.value) return;
  if (!validate()) return;

  saving.value = true;

  const payload: Record<string, unknown> = {
    name: formData.name.trim(),
    email: formData.email.trim(),
    cpf: formData.cpf.replace(/\D/g, ""),
    status: formData.status,
    position_id: Number(formData.position_id),
  };
  if (formData.phone.trim()) payload.phone = formData.phone.trim();
  if (formData.birth_date) payload.birth_date = formData.birth_date;
  if (formData.registry.trim()) payload.registry = formData.registry.trim();
  if (formData.wing_id) payload.wing_id = Number(formData.wing_id);
  if (isAdmin.value && facilityId.value !== null) payload.facility_id = facilityId.value;

  if (formData.access_enabled) {
    payload.access_enabled = true;
    payload.role = formData.access_role;
    if (formData.password) payload.password = formData.password;
    if (!hasLinkedUser.value && formData.send_instructions) payload.send_instructions = true;
  } else if (hasLinkedUser.value) {
    payload.access_enabled = false;
  }

  if (confirmed && linkCandidate.value && linkPayload.value && linkRole.value) {
    Object.assign(payload, linkPayload.value, { link_user_id: linkCandidate.value.id, role: linkRole.value });
    delete payload.password;
  }

  try {
    let createdId: number | null = null;
    if (isEditing.value && store.currentEmployee?.id) {
      await store.update(store.currentEmployee.id, payload as EmployeePayload);
      push(t("employees.messages.updated"), "success");
    } else {
      const created = await store.create(payload as EmployeePayload);
      createdId = created.id;
      push(t("employees.messages.created"), "success");
    }

    if (createdId && pendingPhoto.value) {
      try {
        await updateEmployeePhoto(createdId, pendingPhoto.value);
      } catch {
        push(t("employees.messages.createdPhotoFailed"), "error");
      }
    }
    clearPendingPhoto();
    router.push({ name: "funcionarios-list" });
  } catch (e: unknown) {
    const response = (e as { response?: { status?: number; data?: { user?: { id: number; name: string; roles: string[] } } } }).response;
    if (response?.status === 409 && response.data?.user) {
      linkCandidate.value = response.data.user;
      linkPayload.value = { ...payload } as EmployeePayload;
      linkRole.value = formData.access_enabled ? formData.access_role : "";
      return;
    }
    // A failed confirmation closes the modal so the field errors are visible.
    linkCandidate.value = null;
    const apiErrors = (e as { response?: { data?: { errors?: Record<string, string[]> } } })?.response?.data?.errors;
    if (apiErrors) {
      for (const [key, messages] of Object.entries(apiErrors)) {
        // The API names the access role field "role".
        const field = key === "role" ? "access_role" : key;
        fieldErrors[field] = translateValidationMessage(translator, key, messages[0]);
      }
    } else {
      push(extractApiErrorLocalized(translator, e, "errors.api.unknown"), "error");
    }
  } finally {
    saving.value = false;
  }
};

const toggleResetPassword = () => {
  resetPasswordOpen.value = !resetPasswordOpen.value;
  resetPasswordError.value = "";
  if (!resetPasswordOpen.value) {
    newPassword.value = "";
    newPasswordConfirmation.value = "";
    formData.password = "";
  }
};

const applyResetPassword = () => {
  resetPasswordError.value = "";
  if (newPassword.value.length < 8) {
    resetPasswordError.value = t("employees.form.password.tooShort");
    return;
  }
  if (newPassword.value !== newPasswordConfirmation.value) {
    resetPasswordError.value = t("employees.form.password.mismatch");
    return;
  }
  formData.password = newPassword.value;
  resetPasswordOpen.value = false;
  newPassword.value = "";
  newPasswordConfirmation.value = "";
  push(t("employees.messages.passwordResetReady"), "success");
};

const deactivate = () => {
  formData.status = "inactive";
  onSubmit();
};

const goBack = () => {
  router.push({ name: "funcionarios-list" });
};
</script>

<template>
  <section class="w-full max-w-5xl mx-auto px-4 sm:px-6 py-10">
    <!-- Title & Page Header Context -->
    <header class="mb-8">
      <nav class="flex body-sm text-on-surface-variant mb-2" aria-label="Trilha de navegação">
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
            {{ isEditing ? t("employees.form.breadcrumbEdit") : t("employees.form.breadcrumbNew") }}
          </li>
        </ol>
      </nav>
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-2 border-b border-outline-variant/60">
        <div>
          <div class="flex items-center gap-3">
            <h1 class="text-2xl font-black tracking-tight text-on-surface">
              {{ isEditing ? t("employees.form.editTitle") : t("employees.form.newTitle") }}
            </h1>
            <span
              v-if="isEditing && formData.status"
              class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold"
              :class="formData.status === 'active' ? 'bg-emerald-50 text-emerald-700 border border-emerald-200/80' : 'bg-slate-100 text-slate-600 border border-slate-200'"
            >
              <span
                class="w-2 h-2 rounded-full"
                :class="formData.status === 'active' ? 'bg-emerald-500' : 'bg-slate-400'"
              ></span>
              {{ statusLabel(formData.status) }}
            </span>
          </div>
          <p class="text-sm text-on-surface-variant mt-1">
            {{
              isEditing
                ? t("employees.form.subtitleUpdate")
                : t("employees.form.subtitleCreate")
            }}
          </p>
        </div>
      </div>
    </header>

    <!-- Loading skeleton -->
    <div v-if="loading" aria-busy="true">
      <div class="h-40 bg-surface-container-high rounded-2xl animate-pulse mb-6" />
      <div class="h-40 bg-surface-container-high rounded-2xl animate-pulse mb-6" />
      <div class="h-40 bg-surface-container-high rounded-2xl animate-pulse" />
    </div>

    <!-- Global error (load failures only) -->
    <div
      v-else-if="loadError"
      class="rounded-xl p-4 bg-error-container text-on-error-container body-md mb-6"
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
      @submit.prevent="onSubmit()"
    >
      <!-- CARD 1: Dados Pessoais -->
      <section
        class="bg-surface-container-lowest rounded-card border border-outline-variant/50 shadow-sm p-6 sm:p-7"
        data-test="card-personal-data"
      >
        <div class="flex items-center justify-between pb-4 border-b border-outline-variant/50 mb-6">
          <div class="flex items-center gap-2.5">
            <div class="w-8 h-8 rounded-field bg-primary/10 flex items-center justify-center text-primary">
              <span class="material-symbols-outlined text-lg">badge</span>
            </div>
            <h2 class="text-base font-bold text-on-surface">Dados Pessoais</h2>
          </div>
          <span class="text-xs text-on-surface-variant font-medium">* Campos obrigatórios</span>
        </div>

        <div class="space-y-6">
          <!-- Avatar & Picture Upload Preview -->
          <div class="flex flex-col sm:flex-row items-center gap-5 p-5 rounded-card bg-surface-container-low border border-dashed border-outline-variant/70">
            <div class="relative w-20 h-20 rounded-full shrink-0">
              <img
                v-if="formData.photo_url && !photoFailed"
                :src="formData.photo_url"
                :alt="formData.name"
                class="w-full h-full object-cover rounded-full ring-4 ring-white"
                @error="photoFailed = true"
              />
              <div
                v-else
                class="w-full h-full rounded-full bg-primary/10 border-2 border-dashed border-primary/40 flex flex-col items-center justify-center text-primary/70"
              >
                <span class="material-symbols-outlined text-2xl">add_a_photo</span>
              </div>
            </div>
            <div class="flex-1 space-y-1 text-center sm:text-left">
              <h3 class="text-sm font-bold text-on-surface">Foto de Perfil &amp; Identificação do Crachá</h3>
              <p class="text-xs text-on-surface-variant">
                Foto nítida em alta resolução para exibição nas prescrições, crachá funcional e prontuários.
              </p>
              <div class="flex flex-wrap items-center gap-3 pt-1.5 justify-center sm:justify-start">
                <label
                  for="photoFileInput"
                  class="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-field border border-outline-variant bg-surface-container-lowest text-on-surface hover:bg-surface-container-low transition-colors cursor-pointer"
                >
                  <span class="material-symbols-outlined text-sm">photo_camera</span>
                  {{
                    uploading
                      ? t("employees.form.photo.uploading")
                      : t("employees.form.photo.add")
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
                  v-if="formData.photo_url"
                  type="button"
                  :disabled="deletingPhoto"
                  class="px-2.5 py-1.5 text-xs font-semibold rounded-field text-rose-600 hover:bg-rose-50 transition-colors"
                  @click="handlePhotoDelete"
                >
                  {{
                    deletingPhoto
                      ? t("employees.form.photo.removing")
                      : t("employees.form.photo.remove")
                  }}
                </button>
                <span class="text-[11px] text-outline">Formatos aceitos: JPG, PNG ou WebP até 5MB</span>
              </div>
            </div>
          </div>

          <!-- Form Inputs Grid -->
          <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
            <!-- Nome Completo (Full Width) -->
            <div class="sm:col-span-2 lg:col-span-4">
              <AppTextField
                id="name"
                v-model="formData.name"
                :label="t('employees.form.fields.name')"
                icon="person"
                required
                autocomplete="name"
                :placeholder="t('employees.form.fields.namePlaceholder')"
                autofocus
                data-test="input-name"
                :error="fieldErrors.name"
              />
            </div>

            <!-- E-mail Institucional -->
            <div>
              <AppTextField
                id="email"
                v-model="formData.email"
                :label="t('employees.form.fields.email')"
                icon="mail"
                type="email"
                required
                autocomplete="email"
                :placeholder="t('employees.form.fields.emailPlaceholder')"
                data-test="input-email"
                :error="fieldErrors.email"
              />
            </div>

            <!-- CPF -->
            <div>
              <AppTextField
                id="cpf"
                v-model="formData.cpf"
                :label="t('employees.form.fields.cpf')"
                icon="fingerprint"
                required
                inputmode="numeric"
                :placeholder="t('employees.form.fields.cpfPlaceholder')"
                autocomplete="off"
                maxlength="14"
                :mask="maskCpf"
                data-test="input-cpf"
                :error="fieldErrors.cpf"
              />
            </div>

            <!-- Telefone / WhatsApp -->
            <div>
              <AppTextField
                id="phone"
                v-model="formData.phone"
                :label="t('employees.form.fields.phone')"
                icon="call"
                type="tel"
                autocomplete="tel"
                :placeholder="t('employees.form.fields.phonePlaceholder')"
                maxlength="15"
                :mask="maskPhoneBR"
                data-test="input-phone"
                :error="fieldErrors.phone"
              />
            </div>

            <!-- Data de Nascimento -->
            <div>
              <AppTextField
                id="birth_date"
                v-model="formData.birth_date"
                :label="t('employees.form.fields.birthDate')"
                icon="calendar_today"
                type="date"
                required
                data-test="input-birth-date"
                :error="fieldErrors.birth_date"
              />
            </div>
          </div>
        </div>
      </section>

      <!-- CARD 2: Dados Profissionais & Lotação -->
      <section
        class="bg-surface-container-lowest rounded-card border border-outline-variant/50 shadow-sm p-6 sm:p-7"
        data-test="card-professional-data"
      >
        <div class="flex items-center justify-between pb-4 border-b border-outline-variant/50 mb-6">
          <div class="flex items-center gap-2.5">
            <div class="w-8 h-8 rounded-field bg-primary/10 flex items-center justify-center text-primary">
              <span class="material-symbols-outlined text-lg">work</span>
            </div>
            <h2 class="text-base font-bold text-on-surface">Dados Profissionais &amp; Lotação</h2>
          </div>
          <span
            class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-field bg-emerald-50 border border-emerald-100 text-emerald-700 text-xs font-medium"
          >
            <span
              class="w-1.5 h-1.5 rounded-full"
              :class="formData.status === 'active' ? 'bg-emerald-500' : 'bg-slate-400'"
            ></span>
            {{ statusLabel(formData.status) }}
          </span>
        </div>

        <div class="space-y-6">
          <div v-if="isAdmin">
            <FacilitySelect id="facility" :model-value="facilityId" class="sm:max-w-sm" @update:model-value="onFacilityChange" />
            <p v-if="fieldErrors.facility_id" class="mt-1 body-sm text-error">{{ fieldErrors.facility_id }}</p>
          </div>
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-5">
            <!-- Cargo / Função -->
            <div class="space-y-1.5">
              <label id="label_position_id" class="block text-xs font-bold text-on-surface">
                {{ t("employees.form.fields.position") }}
                <span class="text-error">*</span>
              </label>
              <div class="relative">
                <Listbox v-model="formData.position_id" :disabled="loadingCatalogs" as="div" class="relative">
                  <span class="form-icon material-symbols-outlined z-10">health_and_safety</span>
                  <ListboxButton
                    class="form-field form-field-icon form-field-select text-left flex items-center justify-between w-full cursor-pointer select-none"
                    :class="{ 'form-field-error': fieldErrors.position_id }"
                    :aria-invalid="!!fieldErrors.position_id"
                    aria-labelledby="label_position_id"
                  >
                    <span class="block truncate" :class="{ 'text-outline': !formData.position_id }">
                      {{ selectedPositionLabel }}
                    </span>
                    <span class="form-icon form-icon-right material-symbols-outlined">expand_more</span>
                  </ListboxButton>

                  <transition
                    leave-active-class="transition duration-100 ease-in"
                    leave-from-class="opacity-100"
                    leave-to-class="opacity-0"
                  >
                    <ListboxOptions
                      class="absolute z-30 mt-1 max-h-60 w-full overflow-auto rounded-field bg-surface-container-lowest py-1 text-sm shadow-lg ring-1 ring-outline-variant/50 focus:outline-none"
                    >
                      <ListboxOption v-slot="{ active }" value="" as="template">
                        <li
                          :class="[
                            active ? 'bg-primary/10 text-primary' : 'text-on-surface-variant',
                            'relative cursor-pointer select-none py-2 pl-4 pr-10 text-sm flex items-center justify-between'
                          ]"
                        >
                          <span class="font-normal block truncate">
                            {{ t("employees.form.fields.positionPlaceholder") }}
                          </span>
                        </li>
                      </ListboxOption>
                      <ListboxOption
                        v-slot="{ active, selected }"
                        v-for="p in activePositions"
                        :key="p.id"
                        :value="String(p.id)"
                        as="template"
                      >
                        <li
                          :class="[
                            active ? 'bg-primary/10 text-primary' : 'text-on-surface',
                            'relative cursor-pointer select-none py-2 pl-4 pr-10 text-sm flex items-center justify-between'
                          ]"
                        >
                          <span :class="[selected ? 'font-bold' : 'font-normal', 'block truncate']">
                            {{ p.name }}
                          </span>
                          <span v-if="selected" class="material-symbols-outlined text-primary text-base">check</span>
                        </li>
                      </ListboxOption>
                    </ListboxOptions>
                  </transition>
                </Listbox>

                <select
                  id="position_id"
                  v-model="formData.position_id"
                  class="sr-only"
                  tabindex="-1"
                  aria-hidden="true"
                  data-test="input-position"
                  :disabled="loadingCatalogs"
                >
                  <option value="">{{ t("employees.form.fields.positionPlaceholder") }}</option>
                  <option v-for="p in activePositions" :key="p.id" :value="String(p.id)">
                    {{ p.name }}
                  </option>
                </select>
              </div>
              <p v-if="fieldErrors.position_id" class="mt-1 body-sm text-error" data-test="error-position">
                {{ fieldErrors.position_id }}
              </p>
            </div>

            <!-- Status Operacional -->
            <div class="space-y-1.5">
              <label id="label_status" class="block text-xs font-bold text-on-surface">
                {{ t("employees.form.fields.operationalStatus") }}
              </label>
              <div class="relative">
                <Listbox v-model="formData.status" as="div" class="relative">
                  <span class="form-icon material-symbols-outlined z-10">toggle_on</span>
                  <ListboxButton
                    class="form-field form-field-icon form-field-select text-left flex items-center justify-between w-full cursor-pointer select-none"
                    aria-labelledby="label_status"
                  >
                    <span class="block truncate">
                      {{ selectedStatusLabel }}
                    </span>
                    <span class="form-icon form-icon-right material-symbols-outlined">expand_more</span>
                  </ListboxButton>

                  <transition
                    leave-active-class="transition duration-100 ease-in"
                    leave-from-class="opacity-100"
                    leave-to-class="opacity-0"
                  >
                    <ListboxOptions
                      class="absolute z-30 mt-1 max-h-60 w-full overflow-auto rounded-field bg-surface-container-lowest py-1 text-sm shadow-lg ring-1 ring-outline-variant/50 focus:outline-none"
                    >
                      <ListboxOption
                        v-slot="{ active, selected }"
                        v-for="s in STATUS_OPTIONS"
                        :key="s.value"
                        :value="s.value"
                        as="template"
                      >
                        <li
                          :class="[
                            active ? 'bg-primary/10 text-primary' : 'text-on-surface',
                            'relative cursor-pointer select-none py-2 pl-4 pr-10 text-sm flex items-center justify-between'
                          ]"
                        >
                          <span :class="[selected ? 'font-bold' : 'font-normal', 'block truncate']">
                            {{ statusOptionLabel(s.value) }}
                          </span>
                          <span v-if="selected" class="material-symbols-outlined text-primary text-base">check</span>
                        </li>
                      </ListboxOption>
                    </ListboxOptions>
                  </transition>
                </Listbox>

                <select
                  id="status"
                  v-model="formData.status"
                  class="sr-only"
                  tabindex="-1"
                  aria-hidden="true"
                  data-test="input-status"
                >
                  <option value="active">Ativo (Regular)</option>
                  <option value="inactive">Inativo / Desligado</option>
                </select>
                <p v-if="fieldErrors.status" class="mt-1 body-sm text-error" role="alert">{{ fieldErrors.status }}</p>
              </div>
            </div>

            <!-- Registro Profissional / CBO -->
            <div>
              <AppTextField
                id="registry"
                v-model="formData.registry"
                :label="t('employees.form.fields.registry')"
                icon="clinical_notes"
                :placeholder="t('employees.form.fields.registryPlaceholder')"
                data-test="input-registry"
              />
            </div>

            <!-- Ala / Posto de Atendimento Principal -->
            <div class="space-y-1.5">
              <label id="label_wing_id" class="block text-xs font-bold text-on-surface">
                Ala / Posto de Atendimento Principal
              </label>
              <div class="flex items-center gap-2">
                <div class="relative flex-1">
                  <Listbox v-model="formData.wing_id" :disabled="loadingCatalogs" as="div" class="relative">
                    <span class="form-icon material-symbols-outlined z-10">meeting_room</span>
                    <ListboxButton
                      class="form-field form-field-icon form-field-select text-left flex items-center justify-between w-full cursor-pointer select-none"
                      aria-labelledby="label_wing_id"
                    >
                      <span class="block truncate" :class="{ 'text-outline': !formData.wing_id }">
                        {{ selectedWingLabel }}
                      </span>
                      <span class="form-icon form-icon-right material-symbols-outlined">expand_more</span>
                    </ListboxButton>

                    <transition
                      leave-active-class="transition duration-100 ease-in"
                      leave-from-class="opacity-100"
                      leave-to-class="opacity-0"
                    >
                      <ListboxOptions
                        class="absolute z-30 mt-1 max-h-60 w-full overflow-auto rounded-field bg-surface-container-lowest py-1 text-sm shadow-lg ring-1 ring-outline-variant/50 focus:outline-none"
                      >
                        <ListboxOption v-slot="{ active }" value="" as="template">
                          <li
                            :class="[
                              active ? 'bg-primary/10 text-primary' : 'text-on-surface-variant',
                              'relative cursor-pointer select-none py-2 pl-4 pr-10 text-sm flex items-center justify-between'
                            ]"
                          >
                            <span class="font-normal block truncate">
                              {{ t("employees.form.fields.wingPlaceholder") }}
                            </span>
                          </li>
                        </ListboxOption>
                        <ListboxOption
                          v-slot="{ active, selected }"
                          v-for="w in activeWings"
                          :key="w.id"
                          :value="String(w.id)"
                          as="template"
                        >
                          <li
                            :class="[
                              active ? 'bg-primary/10 text-primary' : 'text-on-surface',
                              'relative cursor-pointer select-none py-2 pl-4 pr-10 text-sm flex items-center justify-between'
                            ]"
                          >
                            <span :class="[selected ? 'font-bold' : 'font-normal', 'block truncate']">
                              {{ w.name }}{{ w.floor ? ` (${w.floor})` : "" }}
                            </span>
                            <span v-if="selected" class="material-symbols-outlined text-primary text-base">check</span>
                          </li>
                        </ListboxOption>
                      </ListboxOptions>
                    </transition>
                  </Listbox>

                  <select
                    id="wing_id"
                    v-model="formData.wing_id"
                    class="sr-only"
                    tabindex="-1"
                    aria-hidden="true"
                    data-test="input-wing"
                    :disabled="loadingCatalogs"
                  >
                    <option value="">{{ t("employees.form.fields.wingPlaceholder") }}</option>
                    <option v-for="w in activeWings" :key="w.id" :value="String(w.id)">
                      {{ w.name }}{{ w.floor ? ` (${w.floor})` : "" }}
                    </option>
                  </select>
                </div>
                <button
                  v-if="canCreateWing"
                  type="button"
                  class="px-3 py-2.5 rounded-field border border-outline-variant bg-surface-container-lowest text-xs font-semibold text-primary hover:bg-primary/5 transition-colors inline-flex items-center gap-1.5 shrink-0"
                  data-test="btn-new-wing"
                  @click="openWingModal"
                >
                  <span class="material-symbols-outlined text-sm">add</span>
                  {{ t("employees.form.access.newWing") }}
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      <!-- CARD 3: Acesso ao Sistema / Vínculo de Acesso -->
      <section
        class="bg-surface-container-lowest rounded-card border border-outline-variant/50 shadow-sm p-6 sm:p-7"
        data-test="card-system-access"
      >
        <div class="flex items-start justify-between pb-4 border-b border-outline-variant/50 mb-5">
          <div>
            <div class="flex items-center gap-2.5">
              <div class="w-8 h-8 rounded-field bg-primary/10 flex items-center justify-center text-primary">
                <span class="material-symbols-outlined text-lg">lock_person</span>
              </div>
              <h2 class="text-base font-bold text-on-surface">
                {{
                  hasLinkedUser
                    ? t("employees.form.access.linkedTitle")
                    : t("employees.form.access.title")
                }}
              </h2>
            </div>
            <p class="text-xs text-on-surface-variant mt-1">
              {{
                hasLinkedUser
                  ? t("employees.form.access.linkedHint")
                  : t("employees.form.access.createHint")
              }}
            </p>
          </div>

          <!-- Sem usuário vinculado: ação de CRIAR acesso -->
          <label
            v-if="!hasLinkedUser"
            class="inline-flex items-center gap-2.5 cursor-pointer shrink-0 select-none mt-1"
          >
            <input
              id="access_enabled"
              v-model="formData.access_enabled"
              type="checkbox"
              class="sr-only peer"
              data-test="input-access-enabled"
            />
            <div
              class="peer relative w-11 h-6 rounded-full bg-slate-200 transition-colors after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border after:border-slate-300 after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-primary peer-checked:after:translate-x-full peer-checked:after:border-white"
            ></div>
            <span class="text-xs font-semibold text-on-surface">
              {{ t("employees.form.access.createAction") }}
            </span>
          </label>

          <!-- Com usuário vinculado: status + toggle ATIVAR/DESATIVAR -->
          <div v-else class="flex items-center gap-3 mt-1">
            <span
              class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-field text-xs font-medium border"
              :class="formData.access_enabled ? 'bg-emerald-50 border-emerald-100 text-emerald-700' : 'bg-slate-100 border-slate-200 text-slate-600'"
            >
              <span
                class="w-1.5 h-1.5 rounded-full"
                :class="formData.access_enabled ? 'bg-emerald-500' : 'bg-slate-400'"
              ></span>
              {{
                formData.access_enabled
                  ? t("employees.form.access.enabled")
                  : t("employees.form.access.disabled")
              }}
            </span>
            <label class="inline-flex items-center gap-2.5 cursor-pointer shrink-0 select-none">
              <input
                id="access_enabled"
                v-model="formData.access_enabled"
                type="checkbox"
                class="sr-only peer"
                data-test="input-access-enabled"
              />
              <div
                class="peer relative w-11 h-6 rounded-full bg-slate-200 transition-colors after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border after:border-slate-300 after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-primary peer-checked:after:translate-x-full peer-checked:after:border-white"
              ></div>
              <span class="sr-only">{{
                formData.access_enabled
                  ? t("employees.form.access.disableLabel")
                  : t("employees.form.access.enableLabel")
              }}</span>
            </label>
          </div>
        </div>

        <div class="space-y-6">
          <!-- ESTADO 1: criar conta (funcionário sem usuário vinculado) -->
          <template v-if="!hasLinkedUser">
            <p v-if="!formData.access_enabled" class="text-sm text-on-surface-variant">
              {{ t("employees.form.access.noneConfigured") }}
            </p>

            <div v-if="formData.access_enabled" class="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-5">
              <!-- Login de Acesso -->
              <div class="space-y-1.5">
                <label for="suggested_login" class="block text-xs font-bold text-on-surface">
                  {{ t("employees.form.access.suggestedLoginLabel") }}
                </label>
                <div class="relative">
                  <span class="form-icon material-symbols-outlined">alternate_email</span>
                  <input
                    id="suggested_login"
                    :value="formData.email"
                    type="text"
                    readonly
                    :placeholder="t('employees.form.fields.suggestedLoginPlaceholder')"
                    class="form-field form-field-icon bg-surface-container-low text-on-surface-variant"
                    data-test="suggested-login"
                  />
                </div>
                <span class="text-[11px] text-outline block">
                  {{ t("employees.form.access.loginHint") }}
                </span>
              </div>

              <!-- Perfil de Permissão -->
              <div class="space-y-1.5">
                <label id="label_access_role_create" class="block text-xs font-bold text-on-surface">
                  {{ t("employees.form.access.permissionProfile") }} <span class="text-error">*</span>
                </label>
                <div class="relative">
                  <Listbox v-model="formData.access_role" as="div" class="relative">
                    <span class="form-icon material-symbols-outlined z-10">verified_user</span>
                    <ListboxButton
                      class="form-field form-field-icon form-field-select text-left flex items-center justify-between w-full cursor-pointer select-none"
                      :class="{ 'form-field-error': fieldErrors.access_role }"
                      :aria-invalid="!!fieldErrors.access_role"
                      aria-labelledby="label_access_role_create"
                    >
                      <span class="block truncate">
                        {{ selectedRoleLabel }}
                      </span>
                      <span class="form-icon form-icon-right material-symbols-outlined">expand_more</span>
                    </ListboxButton>

                    <transition
                      leave-active-class="transition duration-100 ease-in"
                      leave-from-class="opacity-100"
                      leave-to-class="opacity-0"
                    >
                      <ListboxOptions
                        class="absolute z-30 mt-1 max-h-60 w-full overflow-auto rounded-field bg-surface-container-lowest py-1 text-sm shadow-lg ring-1 ring-outline-variant/50 focus:outline-none"
                      >
                        <ListboxOption
                          v-slot="{ active, selected }"
                          v-for="r in roleOptions"
                          :key="r.value"
                          :value="r.value"
                          as="template"
                        >
                          <li
                            :class="[
                              active ? 'bg-primary/10 text-primary' : 'text-on-surface',
                              'relative cursor-pointer select-none py-2 pl-4 pr-10 text-sm flex items-center justify-between'
                            ]"
                          >
                            <span :class="[selected ? 'font-bold' : 'font-normal', 'block truncate']">
                              {{ r.label }}
                            </span>
                            <span v-if="selected" class="material-symbols-outlined text-primary text-base">check</span>
                          </li>
                        </ListboxOption>
                      </ListboxOptions>
                    </transition>
                  </Listbox>

                  <select
                    id="access_role"
                    v-model="formData.access_role"
                    class="sr-only"
                    tabindex="-1"
                    aria-hidden="true"
                    data-test="input-access-role"
                  >
                    <option v-for="r in roleOptions" :key="r.value" :value="r.value">
                      {{ r.label }}
                    </option>
                  </select>
                </div>
                <p v-if="fieldErrors.access_role" class="mt-1 body-sm text-error" data-test="error-access-role">
                  {{ fieldErrors.access_role }}
                </p>
              </div>

              <!-- Senha -->
              <div data-test="password-block">
                <AppTextField
                  id="password"
                  v-model="formData.password"
                  :label="t('employees.form.password.label')"
                  icon="key"
                  type="password"
                  required
                  autocomplete="new-password"
                  minlength="8"
                  :placeholder="t('employees.form.password.placeholder')"
                  data-test="input-password"
                  :error="fieldErrors.password"
                />
              </div>

              <!-- Enviar instruções -->
              <div class="sm:col-span-2 pt-2">
                <label class="flex items-center gap-2.5 cursor-pointer text-xs text-on-surface">
                  <input
                    v-model="formData.send_instructions"
                    type="checkbox"
                    class="rounded border-outline-variant text-primary focus:ring-primary"
                    data-test="input-send-instructions"
                  />
                  {{ t("employees.form.access.sendInstructions") }}
                </label>
              </div>
            </div>
          </template>

          <!-- ESTADO 2/3: gerenciar acesso existente -->
          <template v-else>
            <div
              v-if="!formData.access_enabled"
              class="p-4 rounded-field bg-slate-50 border border-slate-200 text-sm text-slate-600"
              data-test="access-disabled-note"
            >
              {{ t("employees.form.access.disabledNote") }}
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-5">
              <!-- Login de acesso -->
              <div class="space-y-1.5">
                <label for="employee_access_login" class="block text-xs font-bold text-on-surface">
                  {{ t("employees.form.access.suggestedLoginLabel") }}
                </label>
                <div class="relative">
                  <span class="form-icon material-symbols-outlined">alternate_email</span>
                  <input
                    id="employee_access_login"
                    :value="store.currentEmployee?.access?.email ?? formData.email"
                    type="text"
                    readonly
                    :placeholder="t('employees.form.fields.suggestedLoginPlaceholder')"
                    class="form-field form-field-icon bg-surface-container-low text-on-surface-variant"
                    data-test="input-access-login"
                  />
                </div>
              </div>

              <!-- Perfil de Permissão -->
              <div class="space-y-1.5">
                <label id="label_access_role_manage" class="block text-xs font-bold text-on-surface">
                  {{ t("employees.form.access.permissionProfile") }}
                </label>
                <div class="relative">
                  <Listbox v-model="formData.access_role" as="div" class="relative">
                    <span class="form-icon material-symbols-outlined z-10">verified_user</span>
                    <ListboxButton
                      class="form-field form-field-icon form-field-select text-left flex items-center justify-between w-full cursor-pointer select-none"
                      :class="{ 'form-field-error': fieldErrors.access_role }"
                      :aria-invalid="!!fieldErrors.access_role"
                      aria-labelledby="label_access_role_manage"
                    >
                      <span class="block truncate">
                        {{ selectedRoleLabel }}
                      </span>
                      <span class="form-icon form-icon-right material-symbols-outlined">expand_more</span>
                    </ListboxButton>

                    <transition
                      leave-active-class="transition duration-100 ease-in"
                      leave-from-class="opacity-100"
                      leave-to-class="opacity-0"
                    >
                      <ListboxOptions
                        class="absolute z-30 mt-1 max-h-60 w-full overflow-auto rounded-field bg-surface-container-lowest py-1 text-sm shadow-lg ring-1 ring-outline-variant/50 focus:outline-none"
                      >
                        <ListboxOption
                          v-slot="{ active, selected }"
                          v-for="r in roleOptions"
                          :key="r.value"
                          :value="r.value"
                          as="template"
                        >
                          <li
                            :class="[
                              active ? 'bg-primary/10 text-primary' : 'text-on-surface',
                              'relative cursor-pointer select-none py-2 pl-4 pr-10 text-sm flex items-center justify-between'
                            ]"
                          >
                            <span :class="[selected ? 'font-bold' : 'font-normal', 'block truncate']">
                              {{ r.label }}
                            </span>
                            <span v-if="selected" class="material-symbols-outlined text-primary text-base">check</span>
                          </li>
                        </ListboxOption>
                      </ListboxOptions>
                    </transition>
                  </Listbox>

                  <select
                    id="access_role"
                    v-model="formData.access_role"
                    class="sr-only"
                    tabindex="-1"
                    aria-hidden="true"
                    data-test="input-access-role"
                  >
                    <option v-for="r in roleOptions" :key="r.value" :value="r.value">
                      {{ r.label }}
                    </option>
                  </select>
                </div>
                <p v-if="fieldErrors.access_role" class="mt-1 body-sm text-error" data-test="error-access-role">
                  {{ fieldErrors.access_role }}
                </p>
              </div>
            </div>

            <!-- Senha definida + Redefinir senha (apenas com acesso ativo) -->
            <div v-if="formData.access_enabled">
              <div
                class="flex items-center justify-between gap-4 p-4 rounded-field bg-surface-container-low border border-outline-variant/70"
              >
                <div class="flex items-center gap-3">
                  <span class="material-symbols-outlined text-xl text-primary">lock</span>
                  <div>
                    <p class="text-sm font-bold text-on-surface">Senha definida</p>
                    <p class="text-xs text-on-surface-variant">A senha atual não é exibida por segurança.</p>
                  </div>
                </div>
                <button
                  type="button"
                  class="px-3 py-2 text-xs font-semibold rounded-field border border-outline-variant text-primary hover:bg-primary/5 transition-colors inline-flex items-center gap-1.5 shrink-0"
                  data-test="btn-reset-password"
                  @click="toggleResetPassword"
                >
                  <span class="material-symbols-outlined text-sm">key</span>
                  Redefinir senha
                </button>
              </div>

              <div
                v-if="resetPasswordOpen"
                class="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-5 mt-5 pt-5 border-t border-outline-variant/50"
              >
                <!-- Nova senha -->
                <div>
                  <AppTextField
                    id="new_password"
                    v-model="newPassword"
                    :label="t('employees.form.password.newLabel')"
                    icon="key"
                    type="password"
                    autocomplete="new-password"
                    :placeholder="t('employees.form.password.newPlaceholder')"
                    data-test="input-new-password"
                  />
                </div>

                <!-- Confirmar nova senha -->
                <div>
                  <AppTextField
                    id="new_password_confirmation"
                    v-model="newPasswordConfirmation"
                    :label="t('employees.form.password.confirmLabel')"
                    icon="verified_user"
                    type="password"
                    autocomplete="new-password"
                    :placeholder="t('employees.form.password.confirmPlaceholder')"
                    data-test="input-new-password-confirmation"
                  />
                </div>

                <p v-if="resetPasswordError" class="sm:col-span-2 body-sm text-error" data-test="error-reset-password">
                  {{ resetPasswordError }}
                </p>

                <div class="sm:col-span-2 flex justify-end">
                  <button
                    type="button"
                    class="px-5 py-2 rounded-field bg-primary hover:bg-primary-container hover:text-on-primary-container text-white text-sm font-bold transition-colors"
                    data-test="btn-apply-reset-password"
                    @click="applyResetPassword"
                  >
                    Salvar nova senha
                  </button>
                </div>
              </div>
            </div>
          </template>
        </div>
      </section>

      <!-- Form Actions Bar -->
      <footer class="pt-4 flex flex-col-reverse sm:flex-row items-center justify-between gap-4 border-t border-outline-variant/60">
        <button
          v-if="isEditing && formData.status === 'active'"
          type="button"
          class="text-xs font-bold text-rose-600 hover:text-rose-700 hover:bg-rose-50 px-3 py-2 rounded-lg transition-colors flex items-center gap-1.5 self-start sm:self-auto"
          :disabled="saving"
          data-test="btn-deactivate"
          @click="deactivate"
        >
          <span class="material-symbols-outlined text-base">person_off</span>
          Desativar Funcionário
        </button>
        <div class="flex items-center gap-3 w-full sm:w-auto justify-end">
          <button
            type="button"
            class="px-5 py-2.5 rounded-field border border-outline-variant bg-surface-container-lowest hover:bg-surface-container-low text-on-surface text-sm font-semibold transition-colors"
            :disabled="saving"
            data-test="btn-cancel"
            @click="goBack"
          >
            Cancelar
          </button>
          <button
            type="submit"
            class="px-6 py-2.5 rounded-field bg-primary hover:bg-primary-container hover:text-on-primary-container text-white text-sm font-bold shadow-sm shadow-primary/20 inline-flex items-center justify-center gap-2 transition-colors"
            :disabled="saving"
            data-test="btn-submit"
          >
            <span class="material-symbols-outlined text-lg">person_add</span>
            <template v-if="saving">{{ t("employees.form.actions.saving") }}</template>
            <template v-else>{{
              isEditing
                ? t("employees.form.actions.save")
                : t("employees.form.actions.create")
            }}</template>
          </button>
        </div>
      </footer>
    </form>

    <!-- Nova Ala modal -->
    <AppModal :open="!!linkCandidate" :title="t('employees.linkUser.title')" trap-focus @close="linkCandidate = null">
      <p v-if="linkCandidate">{{ t('employees.linkUser.question', { name: linkCandidate.name, role: t(roleLabelKey(linkCandidate.roles[0] ?? '')) }) }}</p>
      <p class="mt-3">{{ t('employees.linkUser.details', { name: formData.name }) }}</p>
      <label v-if="!formData.access_enabled" for="link-role" class="block mt-3">{{ t('employees.linkUser.role') }}</label>
      <select v-if="!formData.access_enabled" id="link-role" v-model="linkRole" class="form-field">
        <option value="">{{ t('employees.linkUser.select') }}</option>
        <option v-for="role in roleOptions" :key="role.value" :value="role.value">{{ t(roleLabelKey(role.value)) }}</option>
      </select>
      <p v-if="linkCandidate && linkRole && linkCandidate.roles[0] !== linkRole" class="mt-3">{{ t('employees.linkUser.change', { from: t(roleLabelKey(linkCandidate.roles[0] ?? '')), to: t(roleLabelKey(linkRole)) }) }}</p>
      <p v-if="linkRole" class="mt-3">{{ t('employees.linkUser.selectedRole', { role: t(roleLabelKey(linkRole)) }) }}</p>
      <template #footer>
        <button
          type="button"
          class="px-4 py-2 rounded-field border border-outline-variant text-on-surface text-sm font-semibold hover:bg-surface-container-low transition-colors"
          data-test="btn-cancel-link"
          @click="linkCandidate = null"
        >
          {{ t('employees.linkUser.cancel') }}
        </button>
        <button
          type="button"
          class="px-5 py-2 rounded-field bg-primary hover:bg-primary-container hover:text-on-primary-container text-white text-sm font-bold transition-colors disabled:opacity-50"
          data-test="btn-confirm-link"
          :disabled="!linkRole || saving"
          @click="onSubmit(true)"
        >
          {{ t('employees.linkUser.continue') }}
        </button>
      </template>
    </AppModal>
    <AppModal
      :open="wingModalOpen"
      :title="t('employees.wingModal.title')"
      @close="wingModalOpen = false"
    >
      <div data-test="modal-wing" class="space-y-5">
        <div class="space-y-1.5">
          <label for="wing_name" class="block text-xs font-bold text-on-surface">
            Nome <span class="text-error">*</span>
          </label>
          <input
            id="wing_name"
            v-model="wingForm.name"
            type="text"
            :placeholder="t('employees.wingModal.namePlaceholder')"
            class="form-field"
            :class="{ 'form-field-error': wingErrors.name }"
            data-test="input-wing-name"
          />
          <p v-if="wingErrors.name" class="mt-1 body-sm text-error" data-test="error-wing-name">
            {{ wingErrors.name }}
          </p>
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-5">
          <div class="space-y-1.5">
            <label id="label_wing_type" class="block text-xs font-bold text-on-surface">Tipo</label>
            <div class="relative">
              <Listbox v-model="wingForm.type" as="div" class="relative">
                <ListboxButton
                  class="form-field form-field-select text-left flex items-center justify-between w-full cursor-pointer select-none pr-9"
                  aria-labelledby="label_wing_type"
                >
                  <span class="block truncate">
                    {{ selectedWingTypeLabel }}
                  </span>
                  <span class="form-icon form-icon-right material-symbols-outlined">expand_more</span>
                </ListboxButton>

                <transition
                  leave-active-class="transition duration-100 ease-in"
                  leave-from-class="opacity-100"
                  leave-to-class="opacity-0"
                >
                  <ListboxOptions
                    class="absolute z-30 mt-1 max-h-60 w-full overflow-auto rounded-field bg-surface-container-lowest py-1 text-sm shadow-lg ring-1 ring-outline-variant/50 focus:outline-none"
                  >
                    <ListboxOption
                      v-slot="{ active, selected }"
                      v-for="opt in WING_TYPE_OPTIONS"
                      :key="opt.value"
                      :value="opt.value"
                      as="template"
                    >
                      <li
                        :class="[
                          active ? 'bg-primary/10 text-primary' : 'text-on-surface',
                          'relative cursor-pointer select-none py-2 pl-4 pr-10 text-sm flex items-center justify-between'
                        ]"
                      >
                        <span :class="[selected ? 'font-bold' : 'font-normal', 'block truncate']">
                          {{ wingTypeOptionLabel(opt.value) }}
                        </span>
                        <span v-if="selected" class="material-symbols-outlined text-primary text-base">check</span>
                      </li>
                    </ListboxOption>
                  </ListboxOptions>
                </transition>
              </Listbox>

              <select
                id="wing_type"
                v-model="wingForm.type"
                class="sr-only"
                tabindex="-1"
                aria-hidden="true"
                data-test="input-wing-type"
              >
                <option value="wing">{{ wingTypeOptionLabel("wing") }}</option>
                <option value="care_station">{{ t("employees.form.access.careStation") }}</option>
              </select>
            </div>
          </div>
          <div class="space-y-1.5">
            <label for="wing_floor" class="block text-xs font-bold text-on-surface">
              {{ t("employees.wingModal.floor") }}
            </label>
            <input
              id="wing_floor"
              v-model="wingForm.floor"
              type="text"
              :placeholder="t('employees.wingModal.floorPlaceholder')"
              class="form-field"
              data-test="input-wing-floor"
            />
          </div>
        </div>

        <div class="space-y-1.5">
          <label for="wing_description" class="block text-xs font-bold text-on-surface">
            {{ t("employees.wingModal.description") }}
          </label>
          <textarea
            id="wing_description"
            v-model="wingForm.description"
            rows="3"
            :placeholder="t('employees.wingModal.descriptionPlaceholder')"
            class="form-field resize-y"
            data-test="input-wing-description"
          ></textarea>
        </div>
      </div>

      <template #footer>
        <button
          type="button"
          class="px-4 py-2 rounded-field border border-outline-variant text-on-surface text-sm font-semibold hover:bg-surface-container-low transition-colors"
          :disabled="wingSaving"
          data-test="btn-cancel-wing"
          @click="wingModalOpen = false"
        >
          Cancelar
        </button>
        <button
          type="button"
          class="px-5 py-2 rounded-field bg-primary hover:bg-primary-container hover:text-on-primary-container text-white text-sm font-bold inline-flex items-center gap-2 transition-colors"
          :disabled="wingSaving"
          data-test="btn-save-wing"
          @click="saveWing"
        >
          <span class="material-symbols-outlined text-base">add</span>
          {{
            wingSaving
              ? t("employees.wingModal.actions.saving")
              : t("employees.wingModal.actions.save")
          }}
        </button>
      </template>
    </AppModal>
  </section>
</template>

<style scoped>
.form-field {
  display: block;
  width: 100%;
  padding: 0.625rem 0.75rem;
  border: 1px solid var(--color-outline-variant);
  border-radius: var(--radius-field);
  font-family: var(--font-sans);
  font-size: 0.875rem;
  line-height: 1.25rem;
  background-color: var(--color-surface-input);
  color: var(--color-on-surface);
  transition:
    border-color 0.2s ease,
    box-shadow 0.2s ease;
}

.form-field::placeholder {
  color: var(--color-outline);
}

.form-field:focus {
  outline: none;
  border-color: var(--color-primary);
  box-shadow: 0 0 0 1px var(--color-primary);
}

.form-field:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.form-field-icon {
  padding-left: 2.5rem;
}

.form-field-select {
  padding-right: 2.5rem;
  /* Os dropdowns deste formulário têm o próprio chevron (`form-icon-right`);
     sem isso o SVG do utilitário global `form-field-select` vaza e rende um
     segundo chevron sobreposto. Os selects nativos daqui são `sr-only`. */
  background-image: none;
}

.form-field-error {
  border-color: var(--color-error);
}

.form-field-error:focus {
  border-color: var(--color-error);
  box-shadow: 0 0 0 1px var(--color-error);
}

.form-icon {
  position: absolute;
  top: 0;
  bottom: 0;
  left: 0;
  width: 2.5rem;
  display: flex;
  align-items: center;
  justify-content: center;
  /* Sem isso, o `transform: translateY(-50%)` do utilitário global `form-icon`
     (style.css) vaza — o scoped vence por especificidade, mas não redefine
     `transform` — e o ícone sobe metade da altura para fora do campo. */
  transform: none;
  pointer-events: none;
  font-size: 1.125rem;
  line-height: 1;
  color: color-mix(in srgb, var(--color-on-surface-variant) 70%, transparent);
}

.form-icon-right {
  left: auto;
  right: 0;
}
</style>
