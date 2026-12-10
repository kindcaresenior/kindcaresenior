<script setup lang="ts">
import { passwordPolicyError } from "@/shared/password-policy";
import { computed, onMounted, reactive, ref, watch } from "vue";
import { useRoute, useRouter } from "vue-router";
import { AVAILABLE_ROLES, usePermission } from "@/shared/composables/usePermission";
import { vMask, maskPhoneBR } from "@/shared/directives/mask";
import { useToast } from "@/shared/composables/useToast";
import { useUsersStore } from "../store";
import { updateUserPhoto, deleteUserPhoto } from "../api";
import type { User, UserInvitationSummary, UserPayload, UserRole } from "../api";
import { canResendInvitation, canRevokeInvitation, invitationBadgeClass, invitationStatusKey } from "../invitation";
import { useLocale, useTranslator } from "@/i18n";
import { extractApiErrorLocalized, translateValidationMessage } from "@/shared/errors";
import { useAuthStore } from "@/shared/stores/auth";
import RoleSelector from "../components/RoleSelector.vue";
import FacilitySelect from "@/modules/facilities/components/FacilitySelect.vue";

const route = useRoute();
const router = useRouter();
const store = useUsersStore();
const { t, te, d } = useLocale();
const translator = useTranslator();
const { push } = useToast();
const { isAdmin } = usePermission();
const authStore = useAuthStore();
const facilityId = ref<number | null>(null);

const isEditing = computed(() => route.params.id !== undefined);
const isOwnAccount = computed(() => isEditing.value && Number(route.params.id) === authStore.user?.id);
const loading = ref(false);
const saving = ref(false);
const loadError = ref<string | null>(null);
const uploading = ref(false);
const deletingPhoto = ref(false);
const photoFailed = ref(false);
const pendingPhoto = ref<File | null>(null);

// Convite por e-mail (TASK-781c). O estado efetivo da instalação vem do /me.
const invitationsEnabled = computed(() => authStore.user?.features?.invitations === true);
const sendInvitation = ref(false);
const invitation = ref<UserInvitationSummary | null>(null);
const invitationBusy = ref(false);
const eligibleForInvitation = ref(false);
const canResend = computed(() =>
  canResendInvitation({ can_send_invitation: eligibleForInvitation.value }, invitationsEnabled.value),
);
const canRevoke = computed(() => canRevokeInvitation(invitation.value));
// O convite vai para o e-mail salvo: com alteração pendente, salvar primeiro.
const saved = ref({ email: "", status: "" });
const unsavedForInvitation = computed(
  () => form.email.trim() !== saved.value.email || form.status !== saved.value.status,
);

const form = reactive<UserPayload>({
  name: "",
  email: "",
  phone: "",
  photo_url: "",
  password: "",
  password_confirmation: "",
  role: "" as UserRole,
  status: "active",
});

// Status da API — os valores seguem em inglês; só o rótulo vem do catálogo.
const USER_STATUSES = ["active", "inactive"] as const;

// Rótulo de enum com queda para o valor cru: status novo da API não pode virar
// caminho de chave na tela.
function statusLabel(status: string): string {
  const key = `users.status.${status}`;
  return te(key) ? t(key) : status;
}

const fieldErrors = reactive<Record<string, string>>({});

const initials = computed(() => {
  const parts = (form.name ?? "").trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  return parts
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
});

const passwordMismatch = computed(() =>
  !!form.password && !!form.password_confirmation && form.password !== form.password_confirmation,
);

const emptyForm = (): UserPayload => ({
  name: "",
  email: "",
  phone: "",
  photo_url: "",
  password: "",
  password_confirmation: "",
  role: "" as UserRole,
  status: "active",
});

const resetForm = () => {
  clearPendingPhoto();
  Object.assign(form, emptyForm());
  sendInvitation.value = false;
  invitation.value = null;
  eligibleForInvitation.value = false;
  facilityId.value = authStore.user?.facility_id ?? null;
  fieldErrors.name = "";
  fieldErrors.email = "";
  fieldErrors.phone = "";
  fieldErrors.password = "";
  fieldErrors.password_confirmation = "";
  fieldErrors.role = "";
  fieldErrors.status = "";
};

const revokePreviewUrl = () => {
  if (form.photo_url?.startsWith("blob:")) {
    URL.revokeObjectURL(form.photo_url);
  }
};

const clearPendingPhoto = () => {
  pendingPhoto.value = null;
  revokePreviewUrl();
  form.photo_url = "";
};

const loadUser = async (id: number) => {
  loading.value = true;
  loadError.value = null;
  try {
    const user = await store.loadOne(id);
    if (user) {
      form.name = user.name;
      form.email = user.email;
      form.phone = user.phone ?? "";
      form.photo_url = user.photo_url ?? "";
      form.password = "";
      form.password_confirmation = "";
      form.status = user.status;
      saved.value = { email: user.email, status: user.status };
      form.role = (user.roles.length > 0 ? user.roles[0] : "") as UserRole;
      facilityId.value = user.facility_id;
      invitation.value = user.invitation ?? null;
      eligibleForInvitation.value = user.can_send_invitation === true;
    }
  } catch {
    loadError.value = t("users.messages.loadFailed");
  } finally {
    loading.value = false;
  }
};

onMounted(() => {
  if (isEditing.value) {
    loadUser(Number(route.params.id));
  } else {
    resetForm();
  }
});

watch(
  () => form.photo_url,
  () => {
    photoFailed.value = false;
  },
);

watch(
  () => route.params.id,
  () => {
    if (isEditing.value) {
      loadUser(Number(route.params.id));
    } else {
      resetForm();
    }
  },
);

function validate(): boolean {
  fieldErrors.name = "";
  fieldErrors.email = "";
  fieldErrors.phone = "";
  fieldErrors.password = "";
  fieldErrors.password_confirmation = "";
  fieldErrors.role = "";
  fieldErrors.send_invitation = "";

  if (!form.name.trim()) fieldErrors.name = t("users.messages.errors.name");
  if (!form.email.trim()) fieldErrors.email = t("users.messages.errors.email");
  else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) {
    fieldErrors.email = t("users.messages.errors.emailInvalid");
  }
  const invited = !isEditing.value && sendInvitation.value;
  if (!isEditing.value && !invited && !form.password) {
    fieldErrors.password = t("users.messages.errors.password");
  }
  if (form.password && !invited) {
    const policyError = passwordPolicyError(form.password);
    if (policyError) fieldErrors.password = t(policyError);
  }
  // A new password needs a matching confirmation, also when it was left
  // empty: a typo would lock the person out (TASK-767). Both empty on edit
  // keeps the current password.
  if (form.password && !invited && form.password !== form.password_confirmation) {
    fieldErrors.password_confirmation = t(
      form.password_confirmation ? "users.form.password.mismatch" : "users.form.password.confirmRequired",
    );
  }
  if (!form.role) fieldErrors.role = t("users.messages.errors.role");

  return !fieldErrors.name && !fieldErrors.email && !fieldErrors.password
    && !fieldErrors.password_confirmation && !fieldErrors.role;
}

async function handlePhotoUpload(e: Event) {
  const input = e.target as HTMLInputElement;
  const file = input.files?.[0];
  if (!file) return;

  const allowedTypes = ["image/jpeg", "image/png", "image/webp"];
  if (!allowedTypes.includes(file.type)) {
    push(t("users.form.photo.errors.invalidFormat"), "error");
    input.value = "";
    return;
  }
  if (file.size > 2 * 1024 * 1024) {
    push(t("users.form.photo.errors.tooLarge"), "error");
    input.value = "";
    return;
  }

  if (!isEditing.value) {
    clearPendingPhoto();
    pendingPhoto.value = file;
    form.photo_url = URL.createObjectURL(file);
    input.value = "";
    return;
  }

  uploading.value = true;
  try {
    const userId = Number(route.params.id);
    const newPhotoUrl = await updateUserPhoto(userId, file);
    form.photo_url = newPhotoUrl;
    push(t("users.form.photo.errors.updated"), "success");
  } catch {
    push(t("users.form.photo.errors.uploadFailed"), "error");
  } finally {
    uploading.value = false;
    input.value = "";
  }
}

async function handlePhotoDelete() {
  if (isEditing.value && !form.photo_url) return;

  if (!isEditing.value) {
    clearPendingPhoto();
    push(t("users.form.photo.errors.pendingRemoved"), "success");
    return;
  }

  deletingPhoto.value = true;
  try {
    const userId = Number(route.params.id);
    await deleteUserPhoto(userId);
    form.photo_url = "";
    push(t("users.form.photo.errors.removed"), "success");
  } catch {
    push(t("users.form.photo.errors.removeFailed"), "error");
  } finally {
    deletingPhoto.value = false;
  }
}

const onSubmit = async () => {
  if (saving.value || !isAdmin.value) return;
  if (!validate()) return;

  saving.value = true;

  const payload: UserPayload = {
    name: form.name.trim(),
    email: form.email.trim(),
    role: form.role,
    status: form.status,
  };
  if (form.phone) payload.phone = form.phone;
  if (facilityId.value !== null) payload.facility_id = facilityId.value;
  if (!isEditing.value && sendInvitation.value) {
    payload.send_invitation = true;
  } else if (form.password) {
    payload.password = form.password;
    payload.password_confirmation = form.password_confirmation;
  }

  try {
    let createdUser: User | null = null;
    if (isEditing.value) {
      await store.update(Number(route.params.id), payload);
      push(t("users.messages.updated"), "success");
    } else {
      createdUser = await store.create(payload);
      push(t("users.messages.created"), "success");
    }

    if (createdUser && pendingPhoto.value) {
      try {
        await updateUserPhoto(createdUser.id, pendingPhoto.value);
      } catch {
        push(t("users.messages.createdPhotoFailed"), "error");
      }
    }
    clearPendingPhoto();
    router.push({ name: "users" });
  } catch (error: unknown) {
    const apiErrors = (error as { response?: { data?: { errors?: Record<string, string[]> } } })
      ?.response?.data?.errors;
    if (apiErrors) {
      for (const [key, messages] of Object.entries(apiErrors)) {
        fieldErrors[key] = translateValidationMessage(translator, key, messages[0]);
      }
    } else {
      push(t("users.messages.saveFailed"), "error");
    }
  } finally {
    saving.value = false;
  }
};

async function changeInvitation(action: "resend" | "revoke") {
  if (invitationBusy.value || !isEditing.value) return;
  invitationBusy.value = true;
  try {
    const id = Number(route.params.id);
    const user = action === "resend" ? await store.resendInvitation(id) : await store.revokeInvitation(id);
    const firstInvitation = invitation.value === null;
    invitation.value = user.invitation ?? null;
    eligibleForInvitation.value = user.can_send_invitation === true;
    const message = firstInvitation ? "users.invitation.queued" : "users.invitation.resent";
    push(t(action === "resend" ? message : "users.invitation.revoked"), "success");
  } catch (failure) {
    push(extractApiErrorLocalized(translator, failure, "users.invitation.failed"), "error");
  } finally {
    invitationBusy.value = false;
  }
}

const goBack = () => {
  router.push({ name: "users" });
};
</script>

<template>
  <section class="w-full max-w-4xl mx-auto px-4 sm:px-6 py-10">
    <header class="mb-8">
      <nav
        class="flex body-sm text-on-surface-variant mb-2"
        :aria-label="t('users.form.breadcrumbAriaLabel')"
      >
        <ol class="flex items-center gap-2">
          <li>
            <RouterLink :to="{ name: 'users' }" class="hover:text-primary transition-colors">
              {{ t("users.list.title") }}
            </RouterLink>
          </li>
          <li>
            <span class="material-symbols-outlined text-sm">chevron_right</span>
          </li>
          <li class="text-primary font-semibold">
            {{ isEditing ? t("users.form.breadcrumbEdit") : t("users.form.breadcrumbNew") }}
          </li>
        </ol>
      </nav>
      <div class="flex items-center justify-between gap-4">
        <div>
          <h1 class="headline-md text-on-surface">
            {{ isEditing ? t("users.form.editTitle") : t("users.form.newTitle") }}
          </h1>
          <p class="body-md text-on-surface-variant mt-1">
            {{
              isEditing
                ? t("users.form.subtitleUpdate")
                : t("users.form.subtitleCreate")
            }}
          </p>
        </div>
        <div class="bg-primary/10 text-primary px-3 py-1 rounded-full flex items-center gap-2 border border-primary/20">
          <span class="w-2 h-2 bg-primary rounded-full"></span>
          <span class="font-bold label-md">
            {{ isEditing ? t("users.form.breadcrumbEdit") : t("users.form.breadcrumbNew") }}
          </span>
        </div>
      </div>
    </header>

    <div v-if="loading" aria-busy="true">
      <div class="h-12 bg-surface-container-high rounded animate-pulse mb-4" />
      <div class="h-12 bg-surface-container-high rounded animate-pulse mb-4" />
      <div class="h-12 bg-surface-container-high rounded animate-pulse" />
    </div>

    <div
      v-else-if="loadError"
      class="rounded-lg p-4 bg-error-container text-on-error-container body-md mb-6"
      role="alert"
    >
      {{ loadError }}
    </div>

    <form
      v-else
      data-test="user-form"
      class="space-y-6"
      novalidate
      @submit.prevent="onSubmit"
    >
      <!-- CARD 1: Identificação & Avatar -->
      <section class="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        <div class="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-gradient-to-r from-white to-slate-50/70">
          <div class="flex items-center gap-2.5">
            <span class="material-symbols-outlined text-primary text-2xl">badge</span>
            <h2 class="text-base font-bold text-slate-800">{{ t("users.form.sections.identification") }}</h2>
          </div>
          <span class="text-xs text-slate-400 font-medium">{{ t("users.form.requiredHint") }}</span>
        </div>

        <div class="p-6 sm:p-7 space-y-6">
          <!-- Avatar & Picture Upload Preview -->
          <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-5 p-4 rounded-xl bg-slate-50 border border-slate-200/80">
            <div class="flex items-center gap-4">
              <div class="relative w-20 h-20 rounded-full bg-primary flex items-center justify-center text-white text-2xl font-extrabold shadow-md shadow-primary/20 ring-4 ring-white shrink-0">
                <img
                  v-if="form.photo_url && !photoFailed"
                  :src="form.photo_url"
                  :alt="form.name"
                  class="w-full h-full object-cover rounded-full"
                  @error="photoFailed = true"
                />
                <span v-else>{{ initials }}</span>
              </div>
              <div class="space-y-1">
                <h3 class="text-sm font-bold text-slate-900">
                  {{ t("users.form.photo.title") }}
                </h3>
                <p class="text-xs text-slate-500">
                  {{ t("users.form.photo.description") }}
                </p>
              </div>
            </div>
            <div class="flex items-center gap-2 self-start sm:self-center">
              <label
                for="photoFileInput"
                class="px-3.5 py-2 text-xs font-bold rounded-lg bg-white border border-slate-300 text-slate-700 hover:bg-slate-100 hover:border-slate-400 transition shadow-xs inline-flex items-center gap-1.5 cursor-pointer"
              >
                <span class="material-symbols-outlined text-sm text-slate-500">photo_camera</span>
                <span>{{ t("users.form.photo.change") }}</span>
              </label>
              <input
                type="file"
                id="photoFileInput"
                accept="image/png, image/jpeg, image/webp"
                class="hidden"
                @change="handlePhotoUpload"
              />
              <button
                v-if="form.photo_url"
                type="button"
                :disabled="deletingPhoto"
                class="px-3 py-2 text-xs font-bold rounded-lg text-rose-600 hover:bg-rose-50 transition"
                @click="handlePhotoDelete"
              >
                {{
                  deletingPhoto
                    ? t("users.form.photo.removing")
                    : t("users.form.photo.remove")
                }}
              </button>
            </div>
          </div>

          <!-- Form Inputs Grid -->
          <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            <!-- Nome Completo -->
            <div class="sm:col-span-2 lg:col-span-1 space-y-1.5">
              <label for="fullNameInput" class="block text-xs font-bold text-slate-700 uppercase tracking-wider">
                {{ t("users.form.fields.name") }} <span class="text-rose-600">*</span>
              </label>
              <div class="relative flex items-center">
                <span class="material-symbols-outlined absolute left-3.5 text-slate-400 pointer-events-none text-xl">person</span>
                <input
                  type="text"
                  id="name"
                  v-model="form.name"
                  name="name"
                  required
                  class="block w-full pl-11 pr-4 py-2.5 text-sm bg-white border border-slate-300 rounded-xl focus:ring-2 focus:ring-primary/20 focus:border-primary text-slate-800 font-medium transition"
                  :placeholder="t('users.form.fields.namePlaceholder')"
                  :class="{ 'border-error': fieldErrors.name }"
                  :aria-invalid="!!fieldErrors.name"
                />
              </div>
              <p v-if="fieldErrors.name" class="mt-1 body-sm text-error">{{ fieldErrors.name }}</p>
            </div>

            <div class="space-y-1.5">
              <label for="emailInput" class="block text-xs font-bold text-slate-700 uppercase tracking-wider">
                {{ t("users.form.fields.email") }} <span class="text-rose-600">*</span>
              </label>
              <div class="relative flex items-center">
                <span class="material-symbols-outlined absolute left-3.5 text-slate-400 pointer-events-none text-xl">mail</span>
                <input
                  type="email"
                  id="email"
                  v-model="form.email"
                  name="email"
                  required
                  class="block w-full pl-11 pr-4 py-2.5 text-sm bg-white border border-slate-300 rounded-xl focus:ring-2 focus:ring-primary/20 focus:border-primary text-slate-800 font-medium transition"
                  :placeholder="t('users.form.fields.emailPlaceholder')"
                  :class="{ 'border-error': fieldErrors.email }"
                  :aria-invalid="!!fieldErrors.email"
                />
              </div>
              <p v-if="fieldErrors.email" class="mt-1 body-sm text-error">{{ fieldErrors.email }}</p>
            </div>

            <!-- Telefone / WhatsApp -->
            <div class="space-y-1.5">
              <label for="phoneInput" class="block text-xs font-bold text-slate-700 uppercase tracking-wider">
                {{ t("users.form.fields.phone") }}
              </label>
              <div class="relative flex items-center">
                <span class="material-symbols-outlined absolute left-3.5 text-slate-400 pointer-events-none text-xl">call</span>
                <input
                  type="tel"
                  id="phone"
                  v-model="form.phone"
                  v-mask="maskPhoneBR"
                  name="phone"
                  :placeholder="t('users.form.fields.phonePlaceholder')"
                  maxlength="15"
                  class="block w-full pl-11 pr-4 py-2.5 text-sm bg-white border border-slate-300 rounded-xl focus:ring-2 focus:ring-primary/20 focus:border-primary text-slate-800 font-medium transition"
                  :class="{ 'border-error': fieldErrors.phone }"
                  :aria-invalid="!!fieldErrors.phone"
                />
              </div>
              <p v-if="fieldErrors.phone" class="mt-1 body-sm text-error">{{ fieldErrors.phone }}</p>
            </div>
          </div>
        </div>
      </section>

      <!-- Seção 2: Perfil de acesso -->
      <section class="bg-surface-container-lowest rounded-lg p-6 shadow-sm border border-surface-variant/50">
        <RoleSelector :roles="AVAILABLE_ROLES" :model-value="form.role" @update:model-value="form.role = $event as UserRole" />
        <p v-if="fieldErrors.role" class="mt-2 body-sm text-error">{{ fieldErrors.role }}</p>
      </section>

      <!-- Seção 3: Credenciais & Segurança -->
      <section class="bg-surface-container-lowest rounded-lg p-6 shadow-sm border border-surface-variant/50">
        <h2 class="headline-sm font-semibold text-primary mb-6 flex items-center gap-2">
          <span class="material-symbols-outlined">lock</span> {{ t("users.form.sections.credentials") }}
        </h2>

        <div class="space-y-4">
          <div v-if="!isEditing" class="form-group" data-test="invitation-option">
            <label class="flex items-start gap-3" :class="invitationsEnabled ? 'cursor-pointer' : 'cursor-not-allowed opacity-70'">
              <input
                id="send-invitation"
                v-model="sendInvitation"
                type="checkbox"
                name="send_invitation"
                class="mt-1 h-4 w-4 accent-primary"
                :disabled="!invitationsEnabled"
                aria-describedby="send-invitation-help"
                data-test="input-send-invitation"
              />
              <span class="body-md font-semibold text-on-surface">{{ t("users.invitation.send") }}</span>
            </label>
            <p id="send-invitation-help" class="mt-1 ml-7 body-sm text-on-surface-variant" data-test="send-invitation-help">
              {{ t(invitationsEnabled ? "users.invitation.sendHelp" : "users.invitation.disabledHelp") }}
            </p>
            <p v-if="fieldErrors.send_invitation" class="mt-1 ml-7 body-sm text-error">{{ fieldErrors.send_invitation }}</p>
          </div>

          <div
            v-if="isEditing && (invitation || canResend)"
            class="rounded-lg border border-outline-variant/50 p-4 space-y-3"
            data-test="invitation-panel"
          >
            <div class="flex flex-wrap items-center gap-2">
              <span class="body-md font-semibold text-on-surface">{{ t("users.invitation.title") }}</span>
              <span v-if="invitation" :class="invitationBadgeClass(invitation.status)" data-test="invitation-status">
                {{ t(invitationStatusKey(invitation.status)) }}
              </span>
              <span v-if="invitation && canRevoke" class="body-sm text-on-surface-variant">
                {{ t("users.invitation.expiresAt", { date: d(new Date(invitation.expires_at), { dateStyle: "short", timeStyle: "short" }) }) }}
              </span>
            </div>
            <p
              v-if="canResend && unsavedForInvitation"
              id="invitation-save-first"
              class="body-sm text-on-surface-variant"
              data-test="invitation-save-first"
            >
              {{ t("users.invitation.saveFirst") }}
            </p>
            <div class="flex flex-wrap gap-2">
              <button
                v-if="canResend"
                type="button"
                class="btn-secondary"
                :disabled="invitationBusy || unsavedForInvitation"
                :aria-describedby="unsavedForInvitation ? 'invitation-save-first' : undefined"
                data-test="btn-resend-invitation"
                @click="changeInvitation('resend')"
              >
                <span class="material-symbols-outlined" aria-hidden="true">forward_to_inbox</span>
                {{ t(invitation ? "users.invitation.resend" : "users.invitation.send") }}
              </button>
              <button
                v-if="canRevoke"
                type="button"
                class="btn-tertiary"
                :disabled="invitationBusy"
                data-test="btn-revoke-invitation"
                @click="changeInvitation('revoke')"
              >
                {{ t("users.invitation.revoke") }}
              </button>
            </div>
          </div>

          <template v-if="isEditing || !sendInvitation">
          <div class="form-group">
            <label class="field-label" for="password">
              {{ t("users.form.fields.password")
              }}{{ isEditing ? ` ${t("users.form.fields.passwordKeepHint")}` : "" }}
            </label>
            <div class="relative">
              <input
                id="password"
                v-model="form.password"
                name="password"
                type="password"
                class="field pr-11"
                :class="{ 'border-error': fieldErrors.password }"
                :aria-invalid="!!fieldErrors.password"
                :placeholder="t('users.form.fields.passwordPlaceholder')"
                :required="!isEditing"
                aria-describedby="user-password-help"
                data-test="input-password"
              />
            </div>
            <p id="user-password-help" class="mt-1 body-sm text-on-surface-variant">{{ t("common.passwordPolicy.help") }}</p>
            <p v-if="fieldErrors.password" class="mt-1 body-sm text-error">{{ fieldErrors.password }}</p>
            <p
              v-if="isEditing && form.password"
              class="mt-1 flex items-start gap-1.5 body-sm text-on-surface-variant"
              role="status"
              data-test="password-sessions-notice"
            >
              <span aria-hidden="true" class="material-symbols-outlined shrink-0 text-lg leading-5 text-primary">info</span>
              <span>{{ t(isOwnAccount ? "users.form.password.ownSessionsEnd" : "users.form.password.sessionsEnd") }}</span>
            </p>
          </div>

          <div class="form-group">
            <label class="field-label" for="password-confirmation">{{
              t("users.form.password.confirmPassword")
            }}</label>
            <div class="relative">
              <input
                id="password-confirmation"
                v-model="form.password_confirmation"
                name="password_confirmation"
                type="password"
                class="field pr-11"
                :class="{ 'border-error': fieldErrors.password_confirmation || passwordMismatch }"
                :aria-invalid="!!fieldErrors.password_confirmation || passwordMismatch"
                :placeholder="t('users.form.fields.passwordConfirmPlaceholder')"
                data-test="input-password-confirmation"
              />
            </div>
            <p v-if="fieldErrors.password_confirmation" class="mt-1 body-sm text-error">
              {{ fieldErrors.password_confirmation }}
            </p>
            <p v-else-if="passwordMismatch" class="mt-1 body-sm text-error">
              {{ t("users.form.password.mismatch") }}
            </p>
          </div>
          </template>
        </div>
      </section>

      <FacilitySelect v-if="isAdmin" id="facility" v-model="facilityId" class="form-group" />
      <p v-if="fieldErrors.facility_id" class="body-sm text-error">{{ fieldErrors.facility_id }}</p>

      <!-- Status -->
      <div class="form-group">
        <label class="field-label" for="status">{{ t("users.form.fields.status") }}</label>
        <select id="status" v-model="form.status" name="status" class="field">
          <option v-for="status in USER_STATUSES" :key="status" :value="status">
            {{ statusLabel(status) }}
          </option>
        </select>
      </div>

      <!-- Ações -->
      <footer class="flex flex-col-reverse sm:flex-row justify-end gap-3 sm:gap-4 pt-6 border-t border-surface-variant">
        <button type="button" class="btn-secondary w-full sm:w-auto" :disabled="saving" data-test="btn-cancel" @click="goBack">
          {{ t("users.form.actions.cancel") }}
        </button>
        <button type="submit" class="btn-primary w-full sm:w-auto" :disabled="saving" data-test="btn-submit">
          <template v-if="saving">{{ t("users.form.actions.saving") }}</template>
          <template v-else>{{ t("users.form.actions.save") }}</template>
        </button>
      </footer>
    </form>
  </section>
</template>