<script setup lang="ts">
import { ref } from "vue";
import { useRoute, useRouter } from "vue-router";
import BrandMark from "@/components/BrandMark.vue";
import { useLocale, useTranslator } from "@/i18n";
import PasswordField from "@/shared/components/PasswordField.vue";
import { extractApiErrorLocalized, translateValidationMessage } from "@/shared/errors";
import { passwordPolicyError } from "@/shared/password-policy";
import { useAuthStore } from "@/shared/stores/auth";
import { changeOwnPassword } from "@/modules/settings/api";
import { authDestination } from "../destination";

const { t } = useLocale();
const translator = useTranslator();
const auth = useAuthStore();
const route = useRoute();
const router = useRouter();
const password = ref("");
const confirmation = ref("");
const passwordError = ref("");
const confirmationError = ref("");
const error = ref("");
const busy = ref(false);
const saved = ref(false);

async function submit() {
  if (busy.value) return;
  passwordError.value = "";
  confirmationError.value = "";
  error.value = "";

  if (!saved.value) {
    const policyError = passwordPolicyError(password.value);
    if (policyError) {
      passwordError.value = t(policyError);
      return;
    }
    if (password.value !== confirmation.value) {
      confirmationError.value = t("auth.recovery.mismatch");
      return;
    }
  }

  const redirect = authDestination(router, route.query.redirect);
  busy.value = true;
  try {
    if (!saved.value) {
      await changeOwnPassword({ password: password.value, password_confirmation: confirmation.value });
      saved.value = true;
      password.value = "";
      confirmation.value = "";
    }
    if (await auth.fetchMe()) await router.replace(redirect);
    else if (!auth.getSessionToken()) await router.replace({ name: "login", query: { redirect } });
  } catch (failure) {
    const response = (failure as { response?: { data?: { errors?: { password?: string[] } } } })?.response;
    const message = response?.data?.errors?.password?.[0];
    if (message) passwordError.value = translateValidationMessage(translator, "password", message);
    else error.value = extractApiErrorLocalized(translator, failure, "auth.firstAccess.error");
  } finally {
    busy.value = false;
  }
}

async function signOut() {
  await auth.logout();
  await router.replace({ name: "login" });
}
</script>

<template>
  <main class="grid min-h-dvh place-items-center bg-surface p-4">
    <section class="w-full max-w-md rounded-md border-t-[8px] border-primary bg-surface-container-lowest p-6 shadow-[var(--shadow-soft)] md:p-8">
      <BrandMark class="mx-auto mb-3 h-20 w-20 text-primary" />
      <h1 class="headline-lg text-center text-primary">{{ t("auth.firstAccess.title") }}</h1>
      <p class="body-md mt-3">{{ t("auth.firstAccess.instructions") }}</p>

      <form class="mt-6 space-y-4" data-test="first-access-form" @submit.prevent="submit">
        <p v-if="error" class="body-sm text-error" role="alert">{{ error }}</p>
        <template v-if="!saved">
          <label for="first-access-password" class="label-md block">{{ t("auth.recovery.newPassword") }}</label>
          <PasswordField
            id="first-access-password" v-model="password" name="password" autocomplete="new-password" required
            :show-label="t('auth.login.showPassword')" :hide-label="t('auth.login.hidePassword')"
            :aria-invalid="!!passwordError"
            :aria-describedby="passwordError ? 'first-access-help first-access-error' : 'first-access-help'"
          />
          <p id="first-access-help" class="body-sm text-on-surface-variant">{{ t("common.passwordPolicy.help") }}</p>
          <p v-if="passwordError" id="first-access-error" class="body-sm text-error" role="alert">{{ passwordError }}</p>

          <label for="first-access-confirmation" class="label-md block">{{ t("auth.recovery.confirmPassword") }}</label>
          <PasswordField
            id="first-access-confirmation" v-model="confirmation" name="password_confirmation" autocomplete="new-password" required
            :show-label="t('auth.recovery.showConfirmation')" :hide-label="t('auth.recovery.hideConfirmation')"
            :aria-invalid="!!confirmationError"
            :aria-describedby="confirmationError ? 'first-access-confirmation-error' : undefined"
          />
          <p v-if="confirmationError" id="first-access-confirmation-error" class="body-sm text-error" role="alert">{{ confirmationError }}</p>
        </template>

        <button type="submit" class="btn-primary w-full" :disabled="busy">{{ t("auth.firstAccess.submit") }}</button>
        <button type="button" class="btn-secondary w-full" :disabled="busy" @click="signOut">{{ t("auth.firstAccess.signOut") }}</button>
      </form>
    </section>
  </main>
</template>
