<script setup lang="ts">
import { computed, nextTick, onUnmounted, ref } from "vue";
import { useRoute, useRouter } from "vue-router";
import { useAuthStore } from "@/shared/stores/auth";
import { useTranslator } from "@/i18n";
import BrandMark from "@/components/BrandMark.vue";
import { authDestination } from "../destination";
import { clearLoginChallenge, readLoginChallenge, saveLoginChallenge, updateLoginResend, type StoredLoginChallenge } from "../loginChallenge";

const route = useRoute();
const router = useRouter();
const authStore = useAuthStore();
const { t } = useTranslator();

const passwordReset = router.options.history.state.passwordReset === true;
// Senha criada pelo convite por e-mail (TASK-781c).
const passwordCreated = router.options.history.state.passwordCreated === true;
if (passwordReset || passwordCreated) {
  router.options.history.replace(route.fullPath, { passwordReset: false, passwordCreated: false });
}

const isLoading = ref(false);
const error = ref<string | null>(null);
const showPassword = ref(false);

const credentials = ref({
  email: "",
  password: "",
});

const handleSubmit = async (e: Event) => {
  e.preventDefault();
  isLoading.value = true;
  error.value = null;

  const result = await authStore.login(credentials.value);

  if (result.success) {
    router.push(result.existingSession ? "/dashboard" : authDestination(router, route.query.redirect));
  } else if (result.challenge) {
    credentials.value.password = "";
    openCodeStep(saveLoginChallenge(result.challenge));
  } else {
    error.value = result.message || t("auth.messages.loginFailed");
  }

  isLoading.value = false;
};

// ─── Código por e-mail ───
const pending = ref<StoredLoginChallenge | null>(null);
const code = ref("");
const codeInput = ref<HTMLInputElement | null>(null);
const isConfirming = ref(false);
const resent = ref(false);
const clock = ref(Date.now());
const resendSeconds = computed(() => Math.max(0, Math.ceil(((pending.value?.resendAt ?? 0) - clock.value) / 1000)));
// No último minuto, o código novo venceria antes de chegar.
const canStillResend = computed(() => !!pending.value &&
  Math.max(clock.value, pending.value.resendAt ?? 0) <= pending.value.expiresAt - 60_000);
let countdown: ReturnType<typeof setInterval> | undefined;
let deadline: ReturnType<typeof setTimeout> | undefined;

function openCodeStep(challenge: StoredLoginChallenge) {
  pending.value = challenge;
  clock.value = Date.now();
  clearInterval(countdown);
  countdown = setInterval(() => { clock.value = Date.now(); }, 1000);
  clearTimeout(deadline);
  deadline = setTimeout(() => closeCodeStep(t("auth.code.ended")), challenge.expiresAt - Date.now());
  void nextTick(() => codeInput.value?.focus());
}

function closeCodeStep(message: string | null = null) {
  clearTimeout(deadline);
  clearInterval(countdown);
  clearLoginChallenge();
  pending.value = null;
  code.value = "";
  resent.value = false;
  error.value = message;
}

async function submitCode() {
  const current = pending.value;
  if (!current || isLoading.value) return;
  isLoading.value = true;
  isConfirming.value = true;
  error.value = null;
  resent.value = false;

  const result = await authStore.loginWithCode(current.challenge, code.value.replace(/\s/g, ""));

  if (result.success) {
    closeCodeStep();
    router.push(result.existingSession ? "/dashboard" : authDestination(router, route.query.redirect));
  } else if (result.temporaryPasswordExpired) {
    closeCodeStep(result.message);
  } else if (result.challengeEnded) {
    closeCodeStep(t("auth.code.ended"));
  } else if (pending.value) {
    // Se o prazo acabou durante o envio, a tela já voltou à senha.
    code.value = "";
    error.value = result.message;
  }

  isConfirming.value = false;
  isLoading.value = false;
}

async function backToPassword() {
  const current = pending.value;
  if (!current || isLoading.value) return;
  isLoading.value = true;
  error.value = null;
  resent.value = false;

  // Sem o cancelamento, a senha certa seria recusada até o prazo acabar.
  const cancelled = await authStore.cancelLoginCode(current.challenge);
  if (cancelled) closeCodeStep();
  else if (pending.value) error.value = t("auth.code.cancelFailed");

  isLoading.value = false;
}

async function resendCode() {
  const current = pending.value;
  if (!current || isLoading.value || resendSeconds.value > 0 || !canStillResend.value || current.resendsRemaining === 0) return;
  isLoading.value = true;
  error.value = null;
  resent.value = false;

  const result = await authStore.resendLoginCode(current.challenge);
  if (pending.value?.challenge === current.challenge) {
    if (result.success) {
      pending.value = updateLoginResend(current, result.resend);
      code.value = "";
      resent.value = true;
      void nextTick(() => codeInput.value?.focus());
    } else if (result.challengeEnded) {
      closeCodeStep(t("auth.code.ended"));
    } else {
      error.value = result.message;
      if (Number.isFinite(result.retryIn)) {
        pending.value = updateLoginResend(current, {
          resend_in: Math.max(0, result.retryIn),
          resends_remaining: result.remaining ?? current.resendsRemaining ?? 3,
        });
      }
    }
    clock.value = Date.now();
  }
  isLoading.value = false;
}

const stored = readLoginChallenge();
if (stored) openCodeStep(stored);
onUnmounted(() => {
  clearTimeout(deadline);
  clearInterval(countdown);
});
</script>

<template>
  <section
    class="login-view relative min-h-screen flex items-center justify-center bg-background font-body-md text-on-background"
    data-test="login-view"
  >
    <div class="absolute inset-0 bg-surface/80 backdrop-blur-sm z-0"></div>

    <div class="relative z-10 w-full max-w-md px-4 md:px-0">
      <div
        class="bg-surface-container-lowest rounded-md shadow-[0_4px_24px_rgba(13,148,136,0.08)] border-t-[8px] border-primary p-6 md:p-8 flex flex-col items-center"
      >
        <div class="flex flex-col items-center mb-8">
          <BrandMark data-test="login-brand" class="w-20 h-20 mb-3 text-primary" />

          <h1 class="headline-lg text-primary text-center m-0">
            {{ t("common.brand") }}
          </h1>

          <p class="body-md text-on-surface-variant text-center mt-1">
            {{ t("auth.login.welcomeBack") }}
          </p>
        </div>

        <form v-if="pending" class="w-full flex flex-col gap-6" data-test="login-code-form" @submit.prevent="submitCode">
          <p id="login-code-help" class="body-md text-on-surface-variant" role="status">{{ t("auth.code.instructions") }}</p>
          <p v-if="resent" class="body-sm text-primary" role="status">{{ t("auth.code.resent") }}</p>
          <div v-if="error" id="login-code-error" class="bg-error-container text-on-error-container body-sm rounded-md p-3" role="alert">
            {{ error }}
          </div>

          <div class="flex flex-col gap-1">
            <label class="label-md text-on-surface" for="login-code">{{ t("auth.code.label") }}</label>
            <input
              id="login-code"
              ref="codeInput"
              v-model="code"
              name="code"
              type="text"
              inputmode="numeric"
              autocomplete="one-time-code"
              maxlength="20"
              required
              class="field w-full text-center tracking-widest"
              :aria-invalid="!!error"
              :aria-describedby="error ? 'login-code-help login-code-error' : 'login-code-help'"
            />
          </div>

          <button type="submit" class="btn-primary w-full" :disabled="isLoading" data-test="login-code-submit">
            {{ t(isConfirming ? "auth.code.submitting" : "auth.code.submit") }}
          </button>
          <button
            v-if="pending.resendsRemaining !== 0 && canStillResend"
            type="button"
            class="label-md text-primary hover:underline self-center p-1 disabled:opacity-60"
            :disabled="isLoading || resendSeconds > 0"
            data-test="login-code-resend"
            @click="resendCode"
          >
            {{ resendSeconds > 0 ? t("auth.code.resendIn", { seconds: resendSeconds }) : t("auth.code.resend") }}
          </button>
          <p v-else-if="pending.resendsRemaining === 0" class="body-sm text-on-surface-variant">{{ t("auth.code.resendLimit") }}</p>
          <button
            type="button"
            class="label-md text-primary hover:underline self-center p-1 disabled:opacity-60"
            :disabled="isLoading"
            data-test="login-code-back"
            @click="backToPassword"
          >
            {{ t("auth.code.back") }}
          </button>
        </form>

        <form
          v-else
          class="w-full flex flex-col gap-6"
          data-test="login-form"
          @submit.prevent="handleSubmit"
        >
          <p v-if="passwordReset" class="body-sm text-primary" role="status">{{ t("auth.recovery.saved") }}</p>
          <p v-else-if="passwordCreated" class="body-sm text-primary" role="status">{{ t("auth.invitation.saved") }}</p>
          <p v-else-if="authStore.expiredTemporaryPassword" class="body-sm text-error" role="alert">{{ t("errors.api.temporaryPasswordExpired") }}</p>
          <p v-else-if="authStore.sessionExpired" class="body-sm text-on-surface-variant" role="status" data-test="session-expired">{{ t("errors.api.sessionExpired") }}</p>
          <div v-if="error" class="bg-error-container text-on-error-container body-sm rounded-md p-3" role="alert">
            {{ error }}
          </div>

          <div class="flex flex-col gap-1">
            <label class="label-md text-on-surface" for="email">{{ t("auth.login.emailLabel") }}</label>
            <input
              id="email"
              v-model="credentials.email"
              name="email"
              type="email"
              class="w-full h-[48px] px-4 bg-surface-container-low border-2 border-outline-variant rounded focus:border-primary focus:ring-0 focus:outline-none transition-colors body-md text-on-surface placeholder:text-outline"
              :placeholder="t('auth.login.emailPlaceholder')"
              required
              autocomplete="email"
            />
          </div>

          <div class="flex flex-col gap-1">
            <label class="label-md text-on-surface" for="password">{{ t("auth.login.passwordLabel") }}</label>
            <div class="relative">
              <!-- ms-reveal: Edge adds its own eye button to password inputs. -->
              <input
                id="password"
                v-model="credentials.password"
                name="password"
                :type="showPassword ? 'text' : 'password'"
                class="w-full h-[48px] px-4 pr-12 [&::-ms-reveal]:hidden bg-surface-container-low border-2 border-outline-variant rounded focus:border-primary focus:ring-0 focus:outline-none transition-colors body-md text-on-surface placeholder:text-outline"
                :placeholder="t('auth.login.passwordPlaceholder')"
                required
                autocomplete="current-password"
              />

              <button
                type="button"
                class="absolute right-4 top-1/2 -translate-y-1/2 text-on-surface-variant hover:text-primary transition-colors flex items-center justify-center h-full focus:outline-none focus:ring-2 focus:ring-primary rounded-sm"
                :aria-label="showPassword ? t('auth.login.hidePassword') : t('auth.login.showPassword')"
                @click="showPassword = !showPassword"
              >
                <span class="material-symbols-outlined text-[20px]">
                  {{ showPassword ? "visibility_off" : "visibility" }}
                </span>
              </button>
            </div>
          </div>

          <button
            type="submit"
            :disabled="isLoading"
            class="w-full h-[48px] mt-2 bg-primary hover:bg-primary-container text-on-primary label-md rounded shadow-sm transition-all duration-200 hover:shadow-md active:scale-[0.98] flex items-center justify-center gap-2 disabled:opacity-60 disabled:cursor-not-allowed"
            data-test="login-submit"
          >
            <span v-if="isLoading">{{ t("auth.login.loggingIn") }}</span>
            <span v-else>{{ t("auth.login.signIn") }}</span>
          </button>

          <div class="flex justify-center mt-1">
            <RouterLink
              :to="{ name: 'forgot-password' }"
              class="label-md text-primary hover:text-primary-container hover:underline transition-colors focus:outline-none focus:ring-2 focus:ring-primary rounded-sm p-1"
            >
              {{ t("auth.login.forgotPassword") }}
            </RouterLink>
          </div>
        </form>
      </div>
    </div>
  </section>
</template>
