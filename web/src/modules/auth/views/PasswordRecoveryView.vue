<script setup lang="ts">
import { passwordPolicyError } from "@/shared/password-policy";
import { computed, ref, watch } from "vue";
import { useRoute, useRouter } from "vue-router";
import BrandMark from "@/components/BrandMark.vue";
import { useLocale, useTranslator } from "@/i18n";
import PasswordField from "@/shared/components/PasswordField.vue";
import { extractApiErrorLocalized, translateValidationMessage } from "@/shared/errors";
import { useAuthStore } from "@/shared/stores/auth";
import { requestPasswordReset, resetPassword } from "../api";

const route = useRoute();
const router = useRouter();
const auth = useAuthStore();
const { t } = useLocale();
const translator = useTranslator();

const isResetRoute = computed(() => route.name === "reset-password");
const token = computed(() => typeof route.query.token === "string" ? route.query.token : "");
const linkEmail = computed(() => typeof route.query.email === "string" ? route.query.email : "");
const email = ref("");
const password = ref("");
const confirmation = ref("");
const busy = ref(false);
const sent = ref(false);
const invalid = ref(false);
const requestingAgain = ref(false);
const fieldError = ref("");
const error = ref("");

const badLink = computed(() => isResetRoute.value && (!token.value || !linkEmail.value || invalid.value));
const showInvalid = computed(() => badLink.value && !requestingAgain.value);
const resetting = computed(() => isResetRoute.value && !badLink.value);
const mismatch = computed(() => confirmation.value !== "" && password.value !== confirmation.value);
const canSubmit = computed(() => !busy.value && !showInvalid.value && (
  resetting.value ? password.value !== "" && password.value === confirmation.value : email.value !== ""
));

watch(() => route.fullPath, () => {
  email.value = "";
  password.value = "";
  confirmation.value = "";
  sent.value = false;
  invalid.value = false;
  requestingAgain.value = false;
  fieldError.value = "";
  error.value = "";
});

async function submit() {
  if (!canSubmit.value) return;
  busy.value = true;
  error.value = "";
  fieldError.value = "";
  const reset = resetting.value;
  const policyError = reset ? passwordPolicyError(password.value) : undefined;
  if (policyError) {
    fieldError.value = t(policyError);
    busy.value = false;
    return;
  }
  try {
    if (reset) {
      await resetPassword({
        email: linkEmail.value,
        token: token.value,
        password: password.value,
        password_confirmation: confirmation.value,
      });
      auth.resetAuthState();
      await router.replace({ name: "login", state: { passwordReset: true } });
    } else {
      await requestPasswordReset(email.value);
      sent.value = true;
    }
  } catch (failure) {
    const response = (failure as { response?: { status?: number; data?: { errors?: Record<string, string[]> } } })?.response;
    const errors = response?.status === 422 ? response.data?.errors : undefined;
    if (reset && (errors?.token || errors?.email)) {
      invalid.value = true;
      password.value = "";
      confirmation.value = "";
    } else {
      const field = reset ? "password" : "email";
      const message = errors?.[field]?.[0];
      if (message) {
        fieldError.value = translateValidationMessage(translator, field, message);
      } else {
        error.value = extractApiErrorLocalized(translator, failure, "auth.recovery.error");
      }
    }
  } finally {
    busy.value = false;
  }
}
</script>

<template>
  <section class="min-h-screen flex items-center justify-center bg-surface p-4">
    <div class="w-full max-w-md rounded-md border-t-[8px] border-primary bg-surface-container-lowest p-6 shadow-[var(--shadow-soft)] md:p-8">
      <BrandMark class="mx-auto mb-3 h-20 w-20 text-primary" />
      <h1 class="headline-lg text-center text-primary">
        {{ t(resetting ? "auth.recovery.resetTitle" : "auth.recovery.requestTitle") }}
      </h1>
      <p v-if="showInvalid" class="body-md my-5" role="alert">{{ t("auth.recovery.invalid") }}</p>
      <button v-if="showInvalid" type="button" class="btn-primary w-full" @click="requestingAgain = true">
        {{ t("auth.recovery.requestAgain") }}
      </button>
      <p v-else-if="sent" class="body-md my-5" role="status">{{ t("auth.recovery.sent") }}</p>
      <form v-else class="mt-6 space-y-4" @submit.prevent="submit">
        <p v-if="!resetting" class="body-sm text-on-surface-variant">{{ t("auth.recovery.instructions") }}</p>
        <p v-if="error" class="body-sm rounded-md bg-error-container p-3 text-on-error-container" role="alert">{{ error }}</p>
        <template v-if="resetting">
          <label for="reset-password" class="label-md block">{{ t("auth.recovery.newPassword") }}</label>
          <PasswordField
            id="reset-password" v-model="password" name="password" autocomplete="new-password" required
            :show-label="t('auth.login.showPassword')" :hide-label="t('auth.login.hidePassword')"
            :aria-invalid="!!fieldError" :aria-describedby="fieldError ? 'recovery-password-help recovery-field-error' : 'recovery-password-help'"
          />
          <p id="recovery-password-help" class="body-sm text-on-surface-variant">{{ t("common.passwordPolicy.help") }}</p>
          <p v-if="fieldError" id="recovery-field-error" class="body-sm text-error" role="alert">{{ fieldError }}</p>
          <label for="reset-confirmation" class="label-md block">{{ t("auth.recovery.confirmPassword") }}</label>
          <PasswordField
            id="reset-confirmation" v-model="confirmation" name="password_confirmation" autocomplete="new-password" required
            :show-label="t('auth.recovery.showConfirmation')" :hide-label="t('auth.recovery.hideConfirmation')"
            :aria-invalid="mismatch" :aria-describedby="mismatch ? 'recovery-mismatch' : undefined"
          />
          <p v-if="mismatch" id="recovery-mismatch" class="body-sm text-error" role="alert">{{ t("auth.recovery.mismatch") }}</p>
        </template>
        <template v-else>
          <label for="recovery-email" class="label-md block">{{ t("auth.login.emailLabel") }}</label>
          <input
            id="recovery-email" v-model="email" name="email" type="email" autocomplete="email" class="field w-full" required
            :aria-invalid="!!fieldError" :aria-describedby="fieldError ? 'recovery-field-error' : undefined"
          />
          <p v-if="fieldError" id="recovery-field-error" class="body-sm text-error" role="alert">{{ fieldError }}</p>
        </template>
        <button type="submit" class="btn-primary w-full" :disabled="!canSubmit">
          {{ t(resetting ? "auth.recovery.resetSubmit" : "auth.recovery.requestSubmit") }}
        </button>
      </form>
      <RouterLink :to="{ name: 'login' }" class="label-md mt-6 block text-center text-primary hover:underline">
        {{ t("auth.recovery.back") }}
      </RouterLink>
    </div>
  </section>
</template>
