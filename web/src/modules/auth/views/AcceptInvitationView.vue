<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from "vue";
import { useRoute, useRouter } from "vue-router";
import BrandMark from "@/components/BrandMark.vue";
import { useLocale, useTranslator } from "@/i18n";
import PasswordField from "@/shared/components/PasswordField.vue";
import { extractApiErrorLocalized, translateValidationMessage } from "@/shared/errors";
import { passwordPolicyError } from "@/shared/password-policy";
import { useAuthStore } from "@/shared/stores/auth";
import { acceptInvitation } from "../api";

// Convite por e-mail (TASK-781c). O token chega depois do `#`, que o navegador
// nunca envia ao servidor; a página o tira da barra de endereço e o manda só
// no corpo do POST.
const route = useRoute();
const router = useRouter();
const auth = useAuthStore();
const { t } = useLocale();
const translator = useTranslator();

function readToken(hash: string): string {
  return new URLSearchParams(hash.replace(/^#/, "")).get("token") ?? "";
}

const token = ref("");
const password = ref("");
const confirmation = ref("");
const busy = ref(false);
const invalid = ref(false);
const fieldError = ref("");
const error = ref("");

// A limpeza passa pelo router: ele guarda o endereço completo em
// `history.state` e o regravaria, com o token, na próxima navegação. O
// observador também lê um segundo link aberto na mesma aba.
watch(
  () => route.hash,
  (hash) => {
    if (route.name !== "accept-invitation" || !hash) return;
    token.value = readToken(hash);
    invalid.value = token.value === "";
    password.value = "";
    confirmation.value = "";
    fieldError.value = "";
    error.value = "";
    void router.replace({ path: route.path, hash: "" });
  },
  { immediate: true },
);
if (!token.value) invalid.value = true;

const mismatch = computed(() => confirmation.value !== "" && password.value !== confirmation.value);
const canSubmit = computed(() => !busy.value && !invalid.value && password.value !== "" && password.value === confirmation.value);

// Nenhum pedido feito a partir desta página leva o endereço dela.
let referrerMeta: HTMLMetaElement | null = null;
onMounted(() => {
  referrerMeta = document.createElement("meta");
  referrerMeta.name = "referrer";
  referrerMeta.content = "no-referrer";
  document.head.appendChild(referrerMeta);
});
onBeforeUnmount(() => referrerMeta?.remove());

async function submit() {
  if (!canSubmit.value) return;
  error.value = "";
  fieldError.value = "";
  const policyError = passwordPolicyError(password.value);
  if (policyError) {
    fieldError.value = t(policyError);
    return;
  }
  busy.value = true;
  try {
    await acceptInvitation({ token: token.value, password: password.value, password_confirmation: confirmation.value });
    // Outra sessão aberta neste navegador termina também no servidor.
    if (localStorage.getItem("token")) await auth.logout();
    auth.resetAuthState();
    await router.replace({ name: "login", state: { passwordCreated: true } });
  } catch (failure) {
    const response = (failure as { response?: { status?: number; data?: { errors?: Record<string, string[]> } } })?.response;
    const errors = response?.status === 422 ? response.data?.errors : undefined;
    if (errors?.token) {
      invalid.value = true;
      password.value = "";
      confirmation.value = "";
    } else if (errors?.password?.[0]) {
      fieldError.value = translateValidationMessage(translator, "password", errors.password[0]);
    } else {
      error.value = extractApiErrorLocalized(translator, failure, "auth.invitation.error");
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
      <h1 class="headline-lg text-center text-primary">{{ t("auth.invitation.title") }}</h1>
      <p v-if="invalid" class="body-md my-5" role="alert" data-test="invitation-invalid">{{ t("auth.invitation.invalid") }}</p>
      <form v-else class="mt-6 space-y-4" data-test="invitation-form" @submit.prevent="submit">
        <p class="body-sm text-on-surface-variant">{{ t("auth.invitation.instructions") }}</p>
        <p v-if="error" class="body-sm rounded-md bg-error-container p-3 text-on-error-container" role="alert">{{ error }}</p>
        <label for="invitation-password" class="label-md block">{{ t("auth.invitation.password") }}</label>
        <PasswordField
          id="invitation-password" v-model="password" name="password" autocomplete="new-password" required
          :show-label="t('auth.login.showPassword')" :hide-label="t('auth.login.hidePassword')"
          :aria-invalid="!!fieldError" :aria-describedby="fieldError ? 'invitation-password-help invitation-field-error' : 'invitation-password-help'"
        />
        <p id="invitation-password-help" class="body-sm text-on-surface-variant">{{ t("common.passwordPolicy.help") }}</p>
        <p v-if="fieldError" id="invitation-field-error" class="body-sm text-error" role="alert">{{ fieldError }}</p>
        <label for="invitation-confirmation" class="label-md block">{{ t("auth.invitation.confirmPassword") }}</label>
        <PasswordField
          id="invitation-confirmation" v-model="confirmation" name="password_confirmation" autocomplete="new-password" required
          :show-label="t('auth.recovery.showConfirmation')" :hide-label="t('auth.recovery.hideConfirmation')"
          :aria-invalid="mismatch" :aria-describedby="mismatch ? 'invitation-mismatch' : undefined"
        />
        <p v-if="mismatch" id="invitation-mismatch" class="body-sm text-error" role="alert">{{ t("auth.recovery.mismatch") }}</p>
        <button type="submit" class="btn-primary w-full" :disabled="!canSubmit">{{ t("auth.invitation.submit") }}</button>
      </form>
      <RouterLink :to="{ name: 'login' }" class="label-md mt-6 block text-center text-primary hover:underline">
        {{ t("auth.recovery.back") }}
      </RouterLink>
    </div>
  </section>
</template>
