<script setup lang="ts">
import { ref } from "vue";
import { useRoute, useRouter } from "vue-router";
import { useAuthStore } from "@/shared/stores/auth";
import { useTranslator } from "@/i18n";
import { NUTRITION_ENTRY_PATH, NUTRITION_ROUTES } from "@/modules/nutrition/constants";

const route = useRoute();
const router = useRouter();
const authStore = useAuthStore();
const { t } = useTranslator();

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

  const { success, message } = await authStore.login(credentials.value);

  if (success) {
    router.push(
      route.query.redirect === NUTRITION_ENTRY_PATH
        ? { name: NUTRITION_ROUTES.entry }
        : "/dashboard",
    );
  } else {
    error.value = message || t("auth.messages.loginFailed");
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
          <div
            class="w-24 h-24 mb-2 rounded-md bg-primary-container flex items-center justify-center"
          >
            <svg
              class="w-14 h-14 text-primary"
              viewBox="0 0 24 24"
              aria-hidden="true"
            >
              <path
                d="M12 21s-7.5-4.6-9.7-9C1 8.6 2.7 5.5 5.8 5.5c1.9 0 3.2 1 4.2 2.3C11 6.5 12.3 5.5 14.2 5.5c3.1 0 4.8 3.1 3.5 6.5C19.5 16.4 12 21 12 21z"
              />
            </svg>
          </div>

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
              <input
                id="password"
                v-model="credentials.password"
                name="password"
                :type="showPassword ? 'text' : 'password'"
                class="w-full h-[48px] px-4 pr-12 bg-surface-container-low border-2 border-outline-variant rounded focus:border-primary focus:ring-0 focus:outline-none transition-colors body-md text-on-surface placeholder:text-outline"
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
            <a
              href="#"
              class="label-md text-primary hover:text-primary-container hover:underline transition-colors focus:outline-none focus:ring-2 focus:ring-primary rounded-sm p-1"
              @click.prevent
            >
              {{ t("auth.login.forgotPassword") }}
            </a>
          </div>
        </form>
      </div>
    </div>
  </section>
</template>
