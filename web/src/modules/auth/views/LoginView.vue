<script setup lang="ts">
import { ref } from "vue";
import { useRoute, useRouter } from "vue-router";
import { useAuthStore } from "@/shared/stores/auth";
import { useTranslator } from "@/i18n";
import BrandMark from "@/components/BrandMark.vue";

const route = useRoute();
const router = useRouter();
const authStore = useAuthStore();
const { t } = useTranslator();

const passwordReset = router.options.history.state.passwordReset === true;
if (passwordReset) {
  router.options.history.replace(route.fullPath, { passwordReset: false });
}

const isLoading = ref(false);
const error = ref<string | null>(null);
const showPassword = ref(false);

const credentials = ref({
  email: "",
  password: "",
});

// Só rotas protegidas da própria aplicação; o guard confere a permissão.
function destination(): string {
  const { redirect } = route.query;
  if (typeof redirect !== "string" || !/^\/(?!\/)/.test(redirect)) return "/dashboard";
  return router.resolve(redirect).meta.requiresAuth ? redirect : "/dashboard";
}

const handleSubmit = async (e: Event) => {
  e.preventDefault();
  isLoading.value = true;
  error.value = null;

  const result = await authStore.login(credentials.value);

  if (result.success) {
    router.push(result.existingSession ? "/dashboard" : destination());
  } else {
    error.value = result.message || t("auth.messages.loginFailed");
  }

  isLoading.value = false;
};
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
            KindCareSenior
          </h1>

          <p class="body-md text-on-surface-variant text-center mt-1">
            {{ t("auth.login.welcomeBack") }}
          </p>
        </div>

        <form
          class="w-full flex flex-col gap-6"
          data-test="login-form"
          @submit.prevent="handleSubmit"
        >
          <p v-if="passwordReset" class="body-sm text-primary" role="status">{{ t("auth.recovery.saved") }}</p>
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
