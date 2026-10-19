<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from "vue";
import { AVAILABLE_ROLES, roleLabelKey } from "@/shared/composables/usePermission";
import { vMask, maskPhoneBR } from "@/shared/directives/mask";
import { useToast } from "@/shared/composables/useToast";
import { useLocale, useTranslator } from "@/i18n";
import { translateValidationMessage } from "@/shared/errors";
import {
  createUser,
  fetchUser,
  updateUser,
  type UserPayload,
  type UserRole,
} from "../api";

const props = defineProps<{
  open: boolean;
  userId: number | null;
}>();

const emit = defineEmits<{ (e: "saved"): void; (e: "close"): void }>();

const { push } = useToast();
const { t, te } = useLocale();
const translator = useTranslator();

// Status da API — os valores seguem em inglês; só o rótulo vem do catálogo.
const USER_STATUSES = ["active", "inactive"] as const;

// Rótulo de enum com queda para o valor cru: status novo da API não pode virar
// caminho de chave na tela.
function statusLabel(status: string): string {
  const key = `users.status.${status}`;
  return te(key) ? t(key) : status;
}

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

const errors = ref<Record<string, string>>({});
const isSaving = ref(false);
const showPassword = ref(false);
const showPasswordConfirmation = ref(false);

const isEdit = computed(() => props.userId !== null);

// Rótulos de role vêm de `common.roles.*` (via `roleLabelKey`); as descrições
// são do módulo e ficam em `users.form.roleDescriptions.*`.
function roleDescription(role: string): string {
  return t(`users.form.roleDescriptions.${role}`);
}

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

function resetForm() {
  form.name = "";
  form.email = "";
  form.phone = "";
  form.photo_url = "";
  form.password = "";
  form.password_confirmation = "";
  form.role = "" as UserRole;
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
      form.phone = user.phone ?? "";
      form.photo_url = user.photo_url ?? "";
      form.password = "";
      form.password_confirmation = "";
      form.status = user.status;
      form.role = (user.roles.length > 0 ? user.roles[0] : "") as UserRole;
    } catch {
      push(t("users.messages.loadFailed"), "error");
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
  if (form.phone) payload.phone = form.phone;
  if (form.photo_url) payload.photo_url = form.photo_url;
  if (form.password) {
    payload.password = form.password;
    payload.password_confirmation = form.password_confirmation;
  }

  try {
    if (isEdit.value && props.userId !== null) {
      await updateUser(props.userId, payload);
      push(t("users.messages.updated"), "success");
    } else {
      await createUser(payload);
      push(t("users.messages.created"), "success");
    }
    emit("saved");
    emit("close");
  } catch (error: unknown) {
    const response = (error as { response?: { status?: number; data?: { errors?: Record<string, string[]> } } }).response;
    if (response?.status === 422 && response.data?.errors) {
      const fieldErrors = response.data.errors;
      const mapped: Record<string, string> = {};
      for (const key of Object.keys(fieldErrors)) {
        mapped[key] = translateValidationMessage(translator, key, fieldErrors[key][0]);
      }
      errors.value = mapped;
    } else if (passwordMismatch.value) {
      errors.value = { password_confirmation: t("users.form.password.mismatch") };
    } else {
      push(t("users.messages.saveFailed"), "error");
    }
  } finally {
    isSaving.value = false;
  }
}
</script>

<template>
  <form data-test="user-form" class="space-y-6" novalidate @submit.prevent="submit">
    <!-- Seção 1: Identificação & Avatar -->
    <section class="rounded-lg border border-surface-variant/50 bg-surface-container-lowest p-5">
      <h3 class="mb-4 flex items-center gap-2 headline-md font-semibold text-primary">
        <span class="material-symbols-outlined">badge</span>
        {{ t("users.form.sections.identification") }}
      </h3>

      <div class="flex flex-col items-center gap-4 sm:flex-row sm:items-start">
        <div class="flex flex-col items-center gap-2">
          <div
            class="w-20 h-20 rounded-full bg-primary-container flex items-center justify-center text-on-primary-container font-bold text-xl overflow-hidden"
            aria-hidden="true"
          >
            <img
              v-if="form.photo_url"
              :src="form.photo_url"
              alt=""
              class="w-full h-full object-cover"
            />
            <span v-else>{{ initials }}</span>
          </div>
          <span class="body-sm text-on-surface-variant">
            {{ t("users.form.photo.initialsHint") }}
          </span>
        </div>

        <div class="form-group flex-1">
          <label class="field-label" for="photo-url">
            {{ t("users.form.photo.urlLabel") }}
          </label>
          <input
            id="photo-url"
            v-model="form.photo_url"
            name="photo_url"
            type="url"
            class="field"
            :placeholder="t('users.form.photo.urlPlaceholder')"
          />
          <p v-if="errors.photo_url" class="mt-1 body-sm text-error">{{ errors.photo_url }}</p>
        </div>
      </div>

      <div class="mt-4 space-y-4">
        <div class="form-group">
          <label class="field-label" for="name">{{ t("users.form.fields.name") }}</label>
          <input
            id="name"
            v-model="form.name"
            name="name"
            class="field"
            :placeholder="t('users.form.fields.namePlaceholder')"
            :class="{ 'border-error': errors.name }"
            :aria-invalid="!!errors.name"
            required
          />
          <p v-if="errors.name" class="mt-1 body-sm text-error">{{ errors.name }}</p>
        </div>

        <div class="form-group">
          <label class="field-label" for="email">{{ t("users.form.fields.email") }}</label>
          <input
            id="email"
            v-model="form.email"
            name="email"
            type="email"
            class="field"
            :placeholder="t('users.form.fields.emailPlaceholder')"
            :class="{ 'border-error': errors.email }"
            :aria-invalid="!!errors.email"
            required
          />
          <p v-if="errors.email" class="mt-1 body-sm text-error">{{ errors.email }}</p>
        </div>

        <div class="form-group">
          <label class="field-label" for="phone">
            {{ t("users.form.fields.phoneModal") }}
          </label>
          <input
            id="phone"
            v-model="form.phone"
            v-mask="maskPhoneBR"
            name="phone"
            type="tel"
            class="field"
            :placeholder="t('users.form.fields.phonePlaceholder')"
            maxlength="15"
          />
          <p v-if="errors.phone" class="mt-1 body-sm text-error">{{ errors.phone }}</p>
        </div>
      </div>
    </section>

    <!-- Seção 2: Perfil de Acesso & Papel -->
    <section class="rounded-lg border border-surface-variant/50 bg-surface-container-lowest p-5">
      <h3 class="mb-4 flex items-center gap-2 headline-md font-semibold text-primary">
        <span class="material-symbols-outlined">admin_panel_settings</span>
        {{ t("users.form.sections.access") }}
      </h3>

      <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <label
          v-for="role in AVAILABLE_ROLES"
          :key="role"
          class="flex cursor-pointer rounded-lg border-2 p-4 transition-colors"
          :class="
            form.role === role
              ? 'border-primary bg-primary/5'
              : 'border-outline-variant hover:bg-surface-container-low'
          "
        >
          <input
            v-model="form.role"
            type="radio"
            name="role"
            :value="role"
            class="sr-only"
            data-test="role-option"
          />
          <span class="flex flex-col gap-1">
            <span class="label-md text-on-surface">{{ t(roleLabelKey(role)) }}</span>
            <span class="body-sm text-on-surface-variant">
              {{ roleDescription(role) }}
            </span>
          </span>
        </label>
      </div>
      <p v-if="errors.role" class="mt-2 body-sm text-error">{{ errors.role }}</p>
    </section>

    <!-- Seção 3: Credenciais & Segurança -->
    <section class="rounded-lg border border-surface-variant/50 bg-surface-container-lowest p-5">
      <h3 class="mb-4 flex items-center gap-2 headline-md font-semibold text-primary">
        <span class="material-symbols-outlined">lock</span>
        {{ t("users.form.sections.credentials") }}
      </h3>

      <div class="space-y-4">
        <div class="form-group">
          <label class="field-label" for="password">
            {{ t("users.form.fields.password")
            }}{{ isEdit ? ` ${t("users.form.fields.passwordKeepHint")}` : "" }}
          </label>
          <div class="relative">
            <input
              id="password"
              v-model="form.password"
              name="password"
              :type="showPassword ? 'text' : 'password'"
              class="field pr-11"
              :class="{ 'border-error': errors.password }"
              :aria-invalid="!!errors.password"
              :placeholder="t('users.form.fields.passwordPlaceholder')"
              :required="!isEdit"
              minlength="8"
            />
            <button
              type="button"
              class="absolute right-3 top-1/2 -translate-y-1/2 text-on-surface-variant hover:text-on-surface"
              :aria-label="showPassword ? t('users.form.password.hide') : t('users.form.password.show')"
              @click="showPassword = !showPassword"
            >
              <span class="material-symbols-outlined">
                {{ showPassword ? "visibility_off" : "visibility" }}
              </span>
            </button>
          </div>
          <p v-if="errors.password" class="mt-1 body-sm text-error">{{ errors.password }}</p>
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
          :type="showPasswordConfirmation ? 'text' : 'password'"
          class="field pr-11"
          :class="{ 'border-error': errors.password_confirmation || passwordMismatch }"
          :aria-invalid="!!errors.password_confirmation || passwordMismatch"
          :placeholder="t('users.form.fields.passwordConfirmPlaceholder')"
          @input="errors.password_confirmation = ''"
        />
        <button
          type="button"
          class="absolute right-3 top-1/2 -translate-y-1/2 text-on-surface-variant hover:text-on-surface"
          :aria-label="
            showPasswordConfirmation ? t('users.form.password.hide') : t('users.form.password.show')
          "
          @click="showPasswordConfirmation = !showPasswordConfirmation"
        >
          <span class="material-symbols-outlined">
            {{ showPasswordConfirmation ? "visibility_off" : "visibility" }}
          </span>
        </button>
      </div>
      <p v-if="errors.password_confirmation" class="mt-1 body-sm text-error">
        {{ errors.password_confirmation }}
      </p>
      <p v-else-if="passwordMismatch" class="mt-1 body-sm text-error">
        {{ t("users.form.password.mismatch") }}
      </p>
    </div>
      </div>
    </section>

    <!-- Status -->
    <div class="form-group">
      <label class="field-label" for="status">{{ t("users.form.fields.status") }}</label>
      <select id="status" v-model="form.status" name="status" class="field">
        <option v-for="status in USER_STATUSES" :key="status" :value="status">
          {{ statusLabel(status) }}
        </option>
      </select>
    </div>

    <div class="flex flex-col-reverse sm:flex-row gap-3 justify-end pt-2">
      <button type="button" class="btn-secondary w-full sm:w-auto" @click="emit('close')">
        {{ t("users.form.actions.cancel") }}
      </button>
      <button type="submit" class="btn-primary w-full sm:w-auto" data-test="submit-user" :disabled="isSaving">
        {{
          isSaving
            ? t("users.form.actions.saving")
            : t("users.form.actions.save")
        }}
      </button>
    </div>
  </form>
</template>