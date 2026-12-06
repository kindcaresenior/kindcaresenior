<script setup lang="ts">
import { computed } from "vue";
import { useLocale, type Locale } from "@/i18n";
import BrandMark from "@/components/BrandMark.vue";
import { useAuthStore } from "@/shared/stores/auth";
import GuideContent from "../components/GuideContent.vue";

// Public page: opens with or without a session and never uses the app shell.
const { t, locale, locales, setLocale } = useLocale();
const authStore = useAuthStore();

const language = computed({
  get: () => locale.value as Locale,
  set: (code: Locale) => setLocale(code),
});
</script>

<template>
  <div class="min-h-screen bg-background">
    <header class="sticky top-0 z-40 border-b border-outline-variant/40 bg-surface">
      <div class="mx-auto flex min-h-16 max-w-5xl items-center justify-between gap-3 px-4 sm:px-6">
        <RouterLink :to="{ name: 'landing' }" :aria-label="t('help.homePage')" class="flex items-center gap-2 text-primary" data-test="documentation-home">
          <BrandMark class="size-9" />
          <span class="hidden text-lg font-bold sm:inline">{{ t("landing.nav.brand") }}</span>
        </RouterLink>
        <div class="flex items-center gap-2">
          <select
            v-model="language"
            :aria-label="t('help.language')"
            class="min-h-11 rounded-field border border-outline-variant bg-surface-container-lowest px-2 text-sm text-on-surface"
            data-test="documentation-language"
          >
            <option v-for="option in locales" :key="option.code" :value="option.code" :lang="option.code">{{ option.label }}</option>
          </select>
          <RouterLink
            :to="{ name: authStore.isAuthenticated ? 'dashboard' : 'login' }"
            class="inline-flex min-h-11 items-center whitespace-nowrap rounded-field bg-primary px-4 text-sm font-semibold text-on-primary hover:bg-on-primary-fixed-variant"
            data-test="documentation-entry"
          >
            {{ t(authStore.isAuthenticated ? "help.backToApp" : "help.signIn") }}
          </RouterLink>
        </div>
      </div>
    </header>
    <main class="mx-auto w-full max-w-5xl px-4 py-6 sm:px-6 sm:py-8">
      <h1 class="headline-lg my-0 text-on-surface">{{ t("help.documentationTitle") }}</h1>
      <p class="body-md mb-6 mt-2 text-on-surface-variant">{{ t("help.description") }}</p>
      <GuideContent />
    </main>
  </div>
</template>
