<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { useRoute, useRouter } from "vue-router";
import BrandMark from "@/components/BrandMark.vue";
import { isSupportedLocale, useLocale, useTranslator } from "@/i18n";
import PasswordField from "@/shared/components/PasswordField.vue";
import { extractApiErrorLocalized, translateValidationMessage } from "@/shared/errors";
import { passwordPolicyError } from "@/shared/password-policy";
import { useAuthStore } from "@/shared/stores/auth";
import { changeOwnPassword } from "@/modules/settings/api";
import { acceptTerms, fetchPublishedTerms, type PublishedTerms } from "@/modules/legal/api";
import { termsContentHash } from "@/modules/legal/hash";
import { TERMS_REVISION } from "@/modules/legal/constants";
import { authDestination } from "../destination";

const { t, locale } = useLocale();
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

const showTerms = computed(() => !auth.needsPasswordChange && auth.needsTermsAcceptance);
const publishedTerms = ref<PublishedTerms | null>(null);
const checked = ref(false);
const loadingTerms = ref(false);
const rejectedText = ref(false);
const termsUnavailable = ref(false);

const termsOutdated = computed(() => rejectedText.value ||
  (publishedTerms.value !== null && publishedTerms.value.revision !== TERMS_REVISION));
const canAccept = computed(() => publishedTerms.value?.final === true && !termsOutdated.value);

async function loadTerms() {
  loadingTerms.value = true;
  termsUnavailable.value = false;
  publishedTerms.value = null;
  checked.value = false;
  try {
    publishedTerms.value = await fetchPublishedTerms();
    if (!publishedTerms.value.final) await refreshAccount();
  } catch {
    termsUnavailable.value = true;
  } finally {
    loadingTerms.value = false;
  }
}

watch(showTerms, (pending) => {
  if (pending) void loadTerms();
}, { immediate: true });
watch(locale, () => { checked.value = false; });

async function refreshAccount() {
  const redirect = authDestination(router, route.query.redirect);
  const account = await auth.fetchMe();
  if (account && !account.pending_actions?.length) await router.replace(redirect);
  else if (!account && !auth.getSessionToken()) await router.replace({ name: "login", query: { redirect } });
}

async function submit() {
  if (busy.value || (showTerms.value && (!canAccept.value || !checked.value))) return;
  passwordError.value = "";
  confirmationError.value = "";
  error.value = "";

  if (auth.needsPasswordChange) {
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

  const session = auth.getSessionToken();
  busy.value = true;
  try {
    if (auth.needsPasswordChange) {
      await changeOwnPassword({ password: password.value, password_confirmation: confirmation.value });
      password.value = "";
      confirmation.value = "";
    } else if (showTerms.value) {
      const acceptedLocale = locale.value;
      if (!isSupportedLocale(acceptedLocale)) {
        error.value = t("auth.firstAccess.termsError");
        return;
      }
      const contentHash = await termsContentHash(acceptedLocale);
      if (session !== auth.getSessionToken() || locale.value !== acceptedLocale || !checked.value) return;
      await acceptTerms({
        revision: TERMS_REVISION,
        locale: acceptedLocale,
        content_hash: contentHash,
      });
    }

    if (session === auth.getSessionToken()) await refreshAccount();
  } catch (failure) {
    const response = (failure as { response?: { data?: { code?: string; errors?: { password?: string[] } } } })?.response;
    const passwordMessage = response?.data?.errors?.password?.[0];
    if (passwordMessage) {
      passwordError.value = translateValidationMessage(translator, "password", passwordMessage);
    } else if (response?.data?.code === "terms_revision_mismatch") {
      rejectedText.value = true;
      await loadTerms();
    } else {
      error.value = extractApiErrorLocalized(
        translator, failure, showTerms.value ? "auth.firstAccess.termsError" : "auth.firstAccess.error",
      );
    }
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
      <h1 class="headline-lg text-center text-primary">{{ t(showTerms ? "auth.firstAccess.termsTitle" : "auth.firstAccess.title") }}</h1>
      <p class="body-md mt-3">{{ t(showTerms ? "auth.firstAccess.termsInstructions" : "auth.firstAccess.instructions") }}</p>

      <form class="mt-6 space-y-4" data-test="first-access-form" @submit.prevent="submit">
        <p v-if="error" class="body-sm text-error" role="alert">{{ error }}</p>

        <template v-if="auth.needsPasswordChange">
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

        <template v-if="showTerms">
          <p class="body-sm text-on-surface-variant">
            <RouterLink :to="{ name: 'terms' }" target="_blank" rel="noopener noreferrer" class="font-semibold text-primary hover:underline" data-test="first-access-terms-link">{{ t("auth.firstAccess.termsLink") }}</RouterLink>
            <span class="mx-1" aria-hidden="true">·</span>
            <RouterLink :to="{ name: 'privacy' }" target="_blank" rel="noopener noreferrer" class="font-semibold text-primary hover:underline" data-test="first-access-privacy-link">{{ t("auth.firstAccess.privacyLink") }}</RouterLink>
          </p>
          <label class="flex items-start gap-2">
            <input
              v-model="checked"
              :disabled="!canAccept || busy"
              type="checkbox"
              class="mt-1 size-4 accent-primary"
              data-test="first-access-terms-checkbox"
            />
            <span class="body-md">{{ t("auth.firstAccess.termsLabel") }}</span>
          </label>
          <p v-if="termsOutdated" class="body-sm text-error" role="alert" data-test="first-access-terms-error">
            {{ t("auth.firstAccess.termsReload") }}
          </p>
          <template v-else-if="termsUnavailable || (publishedTerms && !publishedTerms.final)">
            <p class="body-sm text-error" role="alert">{{ t("auth.firstAccess.termsUnavailable") }}</p>
            <button type="button" class="btn-secondary w-full" :disabled="loadingTerms || busy" @click="loadTerms">
              {{ t("auth.firstAccess.termsRetry") }}
            </button>
          </template>
        </template>

        <button type="submit" class="btn-primary w-full" :disabled="busy || (showTerms && (!canAccept || !checked))" data-test="first-access-submit">
          {{ showTerms ? t("auth.firstAccess.termsSubmit") : t("auth.firstAccess.submit") }}
        </button>
        <button type="button" class="btn-secondary w-full" :disabled="busy" @click="signOut">{{ t("auth.firstAccess.signOut") }}</button>
      </form>
    </section>
  </main>
</template>
