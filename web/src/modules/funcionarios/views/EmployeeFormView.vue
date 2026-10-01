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
import { roleLabelKey } from "@/shared/composables/usePermission";
import { useToast } from "@/shared/composables/useToast";
import { useEmployeeStore } from "@/modules/funcionarios";
import {
  createWing,
  deleteEmployeePhoto,
  listEmployeePositions,
  listWings,
  updateEmployeePhoto,
} from "@/modules/funcionarios/api";
import type {
  EmployeePayload,
  EmployeePosition,
  EmployeeRole,
  EmployeeStatus,
  Wing,
  WingPayload,
  WingType,
} from "@/modules/funcionarios/types";
import { extractApiErrorLocalized, translateValidationMessage } from "@/shared/errors";
import { useLocale, useTranslator } from "@/i18n";

const route = useRoute();
const router = useRouter();
const store = useEmployeeStore();
const { t } = useLocale();
const translator = useTranslator();
const { push } = useToast();

const isEditing = computed(() => route.params.id !== undefined);
const loading = ref(false);
const loadingCatalogs = ref(false);
const saving = ref(false);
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

const statusOptions = [
  { value: "active", label: "Ativo (Regular)" },
  { value: "inactive", label: "Inativo / Desligado" },
];

const wingTypeOptions: { value: WingType; label: string }[] = [
  { value: "wing", label: "Ala" },
  { value: "care_station", label: "Posto de Atendimento" },
];

const selectedPositionLabel = computed(() => {
  if (!formData.position_id) return "Selecione o cargo...";
  const pos = positions.value.find((p) => String(p.id) === String(formData.position_id));
  return pos ? pos.name : "Selecione o cargo...";
});

const selectedStatusLabel = computed(() => {
  const opt = statusOptions.find((s) => s.value === formData.status);
  return opt ? opt.label : "Ativo (Regular)";
});

const selectedWingLabel = computed(() => {
  if (!formData.wing_id) return "Selecione a ala...";
  const wing = wings.value.find((w) => String(w.id) === String(formData.wing_id));
  return wing ? `${wing.name}${wing.floor ? ` (${wing.floor})` : ""}` : "Selecione a ala...";
});

const selectedRoleLabel = computed(() => {
  const role = roleOptions.find((r) => r.value === formData.access_role);
  return role ? role.label : "Selecione o perfil...";
});

const selectedWingTypeLabel = computed(() => {
  const t = wingTypeOptions.find((opt) => opt.value === wingForm.type);
  return t ? t.label : "Ala";
});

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

const cpfModel = computed({
  get: () => formData.cpf,
  set: (value: string) => {
    formData.cpf = maskCpf(value);
  },
});

function maskPhone(value: string): string {
  const digits = value.replace(/\D/g, "").slice(0, 11);
  if (digits.length > 6) {
    return digits.replace(/(\d{2})(\d{5})(\d{0,4})/, "($1) $2-$3");
  }
  if (digits.length > 2) {
    return digits.replace(/(\d{2})(\d{0,5})/, "($1) $2");
  }
  if (digits.length > 0) {
    return digits.replace(/(\d{0,2})/, "($1");
  }
  return digits;
}

const phoneModel = computed({
  get: () => formData.phone,
  set: (value: string) => {
    formData.phone = maskPhone(value);
  },
});

const toDateInputValue = (value: string | null | undefined): string => {
  if (!value) return "";
  const match = value.match(/^\d{4}-\d{2}-\d{2}/);
  return match ? match[0] : "";
};

function maskCpf(value: string): string {
  const digits = value.replace(/\D/g, "").slice(0, 11);
  if (digits.length > 9) {
    return digits.replace(/(\d{3})(\d{3})(\d{3})(\d{0,2})/, "$1.$2.$3-$4");
  }
  if (digits.length > 6) {
    return digits.replace(/(\d{3})(\d{3})(\d{0,3})/, "$1.$2.$3");
  }
  if (digits.length > 3) {
    return digits.replace(/(\d{3})(\d{0,3})/, "$1.$2");
  }
  return digits;
}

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
      formData.cpf = maskCpf(employee.cpf ?? "");
      formData.status = employee.status;
      formData.phone = employee.phone ?? "";
      formData.birth_date = toDateInputValue(employee.birth_date);
      formData.position_id = employee.position?.id != null ? String(employee.position.id) : "";
      formData.registry = employee.registry ?? "";
      formData.wing_id = employee.wing?.id != null ? String(employee.wing.id) : "";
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

const loadCatalogs = async () => {
  loadingCatalogs.value = true;
  try {
    const [positionList, wingList] = await Promise.all([
      listEmployeePositions(true),
      listWings(),
    ]);
    positions.value = positionList;
    wings.value = wingList;
  } catch {
    push("Não foi possível carregar cargos e alas.", "error");
  } finally {
    loadingCatalogs.value = false;
  }
};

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
    wingErrors.name = "Informe o nome da ala/posto.";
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
    push("Ala cadastrada com sucesso.", "success");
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

  if (!formData.name.trim()) fieldErrors.name = "Nome é obrigatório.";
  if (!formData.email.trim()) fieldErrors.email = "E-mail é obrigatório.";
  else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) fieldErrors.email = "E-mail inválido.";
  if (!formData.cpf.trim()) fieldErrors.cpf = "CPF é obrigatório.";
  else if (!isValidCpf(formData.cpf)) fieldErrors.cpf = "CPF inválido.";
  if (!formData.birth_date) fieldErrors.birth_date = "Data de nascimento é obrigatória.";
  if (!formData.position_id) fieldErrors.position_id = "Cargo é obrigatório.";
  if (formData.access_enabled) {
    if (!formData.access_role) fieldErrors.access_role = "Perfil de permissão é obrigatório.";
    if (!hasLinkedUser.value && !formData.password) fieldErrors.password = "Defina uma senha para o primeiro acesso.";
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
    formData.photo_url = URL.createObjectURL(file);
    input.value = "";
    return;
  }

  uploading.value = true;
  try {
    const employeeId = Number(route.params.id);
    const newPhotoUrl = await updateEmployeePhoto(employeeId, file);
    formData.photo_url = newPhotoUrl;
    push("Foto atualizada com sucesso.", "success");
  } catch {
    push("Erro ao fazer upload da foto.", "error");
  } finally {
    uploading.value = false;
    input.value = "";
  }
}

async function handlePhotoDelete() {
  if (isEditing.value && !formData.photo_url) return;

  if (!isEditing.value) {
    clearPendingPhoto();
    push("Foto selecionada removida.", "success");
    return;
  }

  deletingPhoto.value = true;
  try {
    const employeeId = Number(route.params.id);
    await deleteEmployeePhoto(employeeId);
    formData.photo_url = "";
    push("Foto removida com sucesso.", "success");
  } catch {
    push("Erro ao remover a foto.", "error");
  } finally {
    deletingPhoto.value = false;
  }
}

/* ---------- Submit ---------- */
const onSubmit = async () => {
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

  if (formData.access_enabled) {
    payload.access_enabled = true;
    payload.role = formData.access_role;
    if (formData.password) payload.password = formData.password;
    if (!hasLinkedUser.value && formData.send_instructions) payload.send_instructions = true;
  } else if (hasLinkedUser.value) {
    payload.access_enabled = false;
  }

  try {
    let createdId: number | null = null;
    if (isEditing.value && store.currentEmployee?.id) {
      await store.update(store.currentEmployee.id, payload as EmployeePayload);
      push("Funcionário atualizado com sucesso.", "success");
    } else {
      const created = await store.create(payload as EmployeePayload);
      createdId = created.id;
      push("Funcionário cadastrado com sucesso.", "success");
    }

    if (createdId && pendingPhoto.value) {
      try {
        await updateEmployeePhoto(createdId, pendingPhoto.value);
      } catch {
        push("Funcionário cadastrado, mas houve erro ao enviar a foto.", "error");
      }
    }
    clearPendingPhoto();
    router.push({ name: "funcionarios-list" });
  } catch (e: unknown) {
    const apiErrors = (e as { response?: { data?: { errors?: Record<string, string[]> } } })?.response?.data?.errors;
    if (apiErrors) {
      for (const [key, messages] of Object.entries(apiErrors)) {
        fieldErrors[key] = translateValidationMessage(translator, key, messages[0]);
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
    resetPasswordError.value = "A nova senha deve ter no mínimo 8 caracteres.";
    return;
  }
  if (newPassword.value !== newPasswordConfirmation.value) {
    resetPasswordError.value = "As senhas não coincidem.";
    return;
  }
  formData.password = newPassword.value;
  resetPasswordOpen.value = false;
  newPassword.value = "";
  newPasswordConfirmation.value = "";
  push("Redefinição de senha pronta. Salve para aplicar.", "success");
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
            {{ isEditing ? "Editar" : "Cadastro" }}
          </li>
        </ol>
      </nav>
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-2 border-b border-outline-variant/60">
        <div>
          <div class="flex items-center gap-3">
            <h1 class="text-2xl font-black tracking-tight text-on-surface">
              {{ isEditing ? "Editar Funcionário" : "Novo Funcionário" }}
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
              {{ formData.status === "active" ? "Ativo" : "Inativo" }}
            </span>
          </div>
          <p class="text-sm text-on-surface-variant mt-1">
            {{
              isEditing
                ? "Preencha as informações para atualizar o cadastro e as atribuições do colaborador na instituição."
                : "Preencha as informações para cadastrar o colaborador e definir suas atribuições na instituição."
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
      @submit.prevent="onSubmit"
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
                  {{ uploading ? "Enviando..." : "+ Adicionar Foto" }}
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
                  {{ deletingPhoto ? "Removendo..." : "Remover" }}
                </button>
                <span class="text-[11px] text-outline">Formatos aceitos: JPG, PNG ou WebP até 5MB</span>
              </div>
            </div>
          </div>

          <!-- Form Inputs Grid -->
          <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
            <!-- Nome Completo (Full Width) -->
            <div class="sm:col-span-2 lg:col-span-4 space-y-1.5">
              <label for="name" class="block text-xs font-bold text-on-surface">
                Nome Completo <span class="text-error">*</span>
              </label>
              <div class="relative">
                <span class="form-icon material-symbols-outlined">person</span>
                <input
                  id="name"
                  v-model="formData.name"
                  type="text"
                  autocomplete="name"
                  autofocus
                  class="form-field form-field-icon"
                  :class="{ 'form-field-error': fieldErrors.name }"
                  :aria-invalid="!!fieldErrors.name"
                  data-test="input-name"
                />
              </div>
              <p v-if="fieldErrors.name" class="mt-1 body-sm text-error" data-test="error-name">
                {{ fieldErrors.name }}
              </p>
            </div>

            <!-- E-mail Institucional -->
            <div class="space-y-1.5">
              <label for="email" class="block text-xs font-bold text-on-surface">
                E-mail Institucional <span class="text-error">*</span>
              </label>
              <div class="relative">
                <span class="form-icon material-symbols-outlined">mail</span>
                <input
                  id="email"
                  v-model="formData.email"
                  type="email"
                  autocomplete="email"
                  class="form-field form-field-icon"
                  :class="{ 'form-field-error': fieldErrors.email }"
                  :aria-invalid="!!fieldErrors.email"
                  data-test="input-email"
                />
              </div>
              <p v-if="fieldErrors.email" class="mt-1 body-sm text-error" data-test="error-email">
                {{ fieldErrors.email }}
              </p>
            </div>

            <!-- CPF -->
            <div class="space-y-1.5">
              <label for="cpf" class="block text-xs font-bold text-on-surface">
                CPF <span class="text-error">*</span>
              </label>
              <div class="relative">
                <span class="form-icon material-symbols-outlined">fingerprint</span>
                <input
                  id="cpf"
                  v-model="cpfModel"
                  type="text"
                  inputmode="numeric"
                  placeholder="000.000.000-00"
                  class="form-field form-field-icon"
                  :class="{ 'form-field-error': fieldErrors.cpf }"
                  :aria-invalid="!!fieldErrors.cpf"
                  data-test="input-cpf"
                />
              </div>
              <p v-if="fieldErrors.cpf" class="mt-1 body-sm text-error" data-test="error-cpf">
                {{ fieldErrors.cpf }}
              </p>
            </div>

            <!-- Telefone / WhatsApp -->
            <div class="space-y-1.5">
              <label for="phone" class="block text-xs font-bold text-on-surface">Telefone / WhatsApp</label>
              <div class="relative">
                <span class="form-icon material-symbols-outlined">call</span>
                <input
                  id="phone"
                  v-model="phoneModel"
                  type="tel"
                  placeholder="(00) 00000-0000"
                  autocomplete="tel"
                  class="form-field form-field-icon"
                  data-test="input-phone"
                />
              </div>
            </div>

            <!-- Data de Nascimento -->
            <div class="space-y-1.5">
              <label for="birth_date" class="block text-xs font-bold text-on-surface">
                Data de Nascimento <span class="text-error">*</span>
              </label>
              <div class="relative">
                <span class="form-icon material-symbols-outlined">calendar_today</span>
                <input
                  id="birth_date"
                  v-model="formData.birth_date"
                  type="date"
                  class="form-field form-field-icon"
                  :class="{ 'form-field-error': fieldErrors.birth_date }"
                  :aria-invalid="!!fieldErrors.birth_date"
                  data-test="input-birth-date"
                />
              </div>
              <p v-if="fieldErrors.birth_date" class="mt-1 body-sm text-error" data-test="error-birth-date">
                {{ fieldErrors.birth_date }}
              </p>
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
            {{ formData.status === "active" ? "Ativo" : "Inativo" }}
          </span>
        </div>

        <div class="space-y-6">
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-5">
            <!-- Cargo / Função -->
            <div class="space-y-1.5">
              <label id="label_position_id" class="block text-xs font-bold text-on-surface">
                Cargo / Função <span class="text-error">*</span>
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
                          <span class="font-normal block truncate">Selecione o cargo...</span>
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
                  <option value="">Selecione o cargo...</option>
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
              <label id="label_status" class="block text-xs font-bold text-on-surface">Status Operacional</label>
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
                        v-for="s in statusOptions"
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
                            {{ s.label }}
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
              </div>
            </div>

            <!-- Registro Profissional / CBO -->
            <div class="space-y-1.5">
              <label for="registry" class="block text-xs font-bold text-on-surface">Registro Profissional / CBO</label>
              <div class="relative">
                <span class="form-icon material-symbols-outlined">clinical_notes</span>
                <input
                  id="registry"
                  v-model="formData.registry"
                  type="text"
                  placeholder="Ex.: CBO 5162-10 (Cuidador)"
                  class="form-field form-field-icon"
                  data-test="input-registry"
                />
              </div>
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
                            <span class="font-normal block truncate">Selecione a ala...</span>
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
                    <option value="">Selecione a ala...</option>
                    <option v-for="w in activeWings" :key="w.id" :value="String(w.id)">
                      {{ w.name }}{{ w.floor ? ` (${w.floor})` : "" }}
                    </option>
                  </select>
                </div>
                <button
                  type="button"
                  class="px-3 py-2.5 rounded-field border border-outline-variant bg-surface-container-lowest text-xs font-semibold text-primary hover:bg-primary/5 transition-colors inline-flex items-center gap-1.5 shrink-0"
                  data-test="btn-new-wing"
                  @click="openWingModal"
                >
                  <span class="material-symbols-outlined text-sm">add</span> Nova Ala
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
                {{ hasLinkedUser ? "Vínculo de Acesso ao Sistema" : "Acesso ao Sistema" }}
              </h2>
            </div>
            <p class="text-xs text-on-surface-variant mt-1">
              {{
                hasLinkedUser
                  ? "Usuário vinculado a este funcionário."
                  : "Opcional. Crie uma conta para permitir que este funcionário acesse o sistema."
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
            <span class="text-xs font-semibold text-on-surface">Criar acesso</span>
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
              {{ formData.access_enabled ? "Ativo" : "Desabilitado" }}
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
                formData.access_enabled ? "Desabilitar acesso" : "Habilitar acesso"
              }}</span>
            </label>
          </div>
        </div>

        <div class="space-y-6">
          <!-- ESTADO 1: criar conta (funcionário sem usuário vinculado) -->
          <template v-if="!hasLinkedUser">
            <p v-if="!formData.access_enabled" class="text-sm text-on-surface-variant">
              Nenhum acesso configurado. O acesso é opcional.
            </p>

            <div v-if="formData.access_enabled" class="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-5">
              <!-- Login de Acesso -->
              <div class="space-y-1.5">
                <label for="suggested_login" class="block text-xs font-bold text-on-surface">Login de Acesso</label>
                <div class="relative">
                  <span class="form-icon material-symbols-outlined">alternate_email</span>
                  <input
                    id="suggested_login"
                    :value="formData.email"
                    type="text"
                    readonly
                    class="form-field form-field-icon bg-surface-container-low text-on-surface-variant"
                    data-test="suggested-login"
                  />
                </div>
                <span class="text-[11px] text-outline block">O login será o e-mail cadastrado.</span>
              </div>

              <!-- Perfil de Permissão -->
              <div class="space-y-1.5">
                <label id="label_access_role_create" class="block text-xs font-bold text-on-surface">
                  Perfil de Permissão <span class="text-error">*</span>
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
              <div class="space-y-1.5" data-test="password-block">
                <label for="password" class="block text-xs font-bold text-on-surface">
                  Senha <span class="text-error">*</span>
                </label>
                <div class="relative">
                  <span class="form-icon material-symbols-outlined">key</span>
                  <input
                    id="password"
                    v-model="formData.password"
                    type="password"
                    autocomplete="new-password"
                    class="form-field form-field-icon"
                    :class="{ 'form-field-error': fieldErrors.password }"
                    :aria-invalid="!!fieldErrors.password"
                    minlength="8"
                    placeholder="Mín. 8 caracteres"
                    data-test="input-password"
                  />
                </div>
                <p v-if="fieldErrors.password" class="mt-1 body-sm text-error" data-test="error-password">
                  {{ fieldErrors.password }}
                </p>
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
                  Enviar e-mail com instruções de primeiro acesso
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
              Este usuário está vinculado ao funcionário, mas o acesso está desabilitado.
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-5">
              <!-- Login de acesso -->
              <div class="space-y-1.5">
                <label for="employee_access_login" class="block text-xs font-bold text-on-surface">Login de Acesso</label>
                <div class="relative">
                  <span class="form-icon material-symbols-outlined">alternate_email</span>
                  <input
                    id="employee_access_login"
                    :value="store.currentEmployee?.access?.email ?? formData.email"
                    type="text"
                    readonly
                    class="form-field form-field-icon bg-surface-container-low text-on-surface-variant"
                    data-test="input-access-login"
                  />
                </div>
              </div>

              <!-- Perfil de Permissão -->
              <div class="space-y-1.5">
                <label id="label_access_role_manage" class="block text-xs font-bold text-on-surface">Perfil de Permissão</label>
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
                <div class="space-y-1.5">
                  <label for="new_password" class="block text-xs font-bold text-on-surface">Nova senha</label>
                  <div class="relative">
                    <span class="form-icon material-symbols-outlined">key</span>
                    <input
                      id="new_password"
                      v-model="newPassword"
                      type="password"
                      autocomplete="new-password"
                      placeholder="Mín. 8 caracteres"
                      class="form-field form-field-icon"
                      data-test="input-new-password"
                    />
                  </div>
                </div>

                <!-- Confirmar nova senha -->
                <div class="space-y-1.5">
                  <label for="new_password_confirmation" class="block text-xs font-bold text-on-surface">
                    Confirmar nova senha
                  </label>
                  <div class="relative">
                    <span class="form-icon material-symbols-outlined">verified_user</span>
                    <input
                      id="new_password_confirmation"
                      v-model="newPasswordConfirmation"
                      type="password"
                      autocomplete="new-password"
                      placeholder="Repita a nova senha"
                      class="form-field form-field-icon"
                      data-test="input-new-password-confirmation"
                    />
                  </div>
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
            <template v-if="saving">Salvando...</template>
            <template v-else>{{ isEditing ? "Salvar Alterações" : "Cadastrar Funcionário" }}</template>
          </button>
        </div>
      </footer>
    </form>

    <!-- Nova Ala modal -->
    <AppModal
      :open="wingModalOpen"
      title="Nova Ala / Posto de Atendimento"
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
            placeholder="Ex.: Ala D - Reabilitação"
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
                      v-for="opt in wingTypeOptions"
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
                          {{ opt.label }}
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
                <option value="wing">Ala</option>
                <option value="care_station">Posto de Atendimento</option>
              </select>
            </div>
          </div>
          <div class="space-y-1.5">
            <label for="wing_floor" class="block text-xs font-bold text-on-surface">Andar / Localização</label>
            <input
              id="wing_floor"
              v-model="wingForm.floor"
              type="text"
              placeholder="Ex.: Térreo"
              class="form-field"
              data-test="input-wing-floor"
            />
          </div>
        </div>

        <div class="space-y-1.5">
          <label for="wing_description" class="block text-xs font-bold text-on-surface">Descrição</label>
          <textarea
            id="wing_description"
            v-model="wingForm.description"
            rows="3"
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
          {{ wingSaving ? "Salvando..." : "Cadastrar Ala" }}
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