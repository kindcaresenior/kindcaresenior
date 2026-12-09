<script setup lang="ts">
import { computed, onMounted } from "vue";
import { useRoute } from "vue-router";
import { useLocale, type Locale } from "@/i18n";
import BrandMark from "@/components/BrandMark.vue";
import SourceCodeLink from "@/components/SourceCodeLink.vue";
import { useAuthStore } from "@/shared/stores/auth";

// Public legal page: opens with or without a session and never uses the app
// shell, like the user guide (/documentacao).
const { t, locale, locales, setLocale } = useLocale();
const authStore = useAuthStore();
const route = useRoute();

// The router keeps the scroll of the page left behind: a legal text opens at
// its title and draft notice, unless the address points at an anchor.
onMounted(() => {
  if (!route.hash) window.scrollTo({ top: 0 });
});

// With a session, "/" redirects to the dashboard: the logo goes straight there.
const home = computed(() => authStore.isAuthenticated
  ? { to: { name: "dashboard" }, label: t("legal.dashboardPage") }
  : { to: { name: "landing" }, label: t("legal.homePage") });

const language = computed({
  get: () => locale.value as Locale,
  set: (code: Locale) => setLocale(code),
});
</script>

<template>
  <div class="min-h-screen bg-background">
    <header class="sticky top-0 z-40 border-b border-outline-variant/40 bg-surface">
      <!-- On narrow screens the controls drop below the logo and may wrap, so the
           language and the entry button stay whole (TASK-754a review). -->
      <div class="mx-auto flex min-h-16 max-w-3xl flex-wrap items-center justify-between gap-x-3 gap-y-2 px-4 py-2 sm:px-6">
        <RouterLink :to="home.to" :aria-label="home.label" class="flex items-center gap-2 text-primary" data-test="legal-home">
          <BrandMark class="size-9" />
          <span class="hidden text-lg font-bold sm:inline">{{ t("common.brand") }}</span>
        </RouterLink>
        <div class="ml-auto flex flex-wrap items-center justify-end gap-2">
          <select
            v-model="language"
            :aria-label="t('legal.language')"
            class="min-h-11 max-w-28 rounded-field border border-outline-variant bg-surface-container-lowest px-2 text-sm text-on-surface sm:max-w-none"
            data-test="legal-language"
          >
            <option v-for="option in locales" :key="option.code" :value="option.code" :lang="option.code">{{ option.label }}</option>
          </select>
          <RouterLink
            :to="{ name: authStore.isAuthenticated ? 'dashboard' : 'login' }"
            class="inline-flex min-h-11 items-center whitespace-nowrap rounded-field bg-primary px-3 text-sm font-semibold sm:px-4 text-on-primary hover:bg-on-primary-fixed-variant"
            data-test="legal-entry"
          >
            {{ t(authStore.isAuthenticated ? "legal.backToApp" : "legal.signIn") }}
          </RouterLink>
        </div>
      </div>
    </header>
    <main class="mx-auto w-full max-w-3xl px-4 py-6 sm:px-6 sm:py-8">
      <slot />
    </main>
    <footer class="mx-auto flex w-full max-w-3xl flex-wrap items-center justify-between gap-2 border-t border-outline-variant/40 px-4 py-4 text-sm text-on-surface-variant sm:px-6">
      <span>{{ t("common.brand") }}</span>
      <SourceCodeLink class="hover:text-primary hover:underline" data-test="legal-source-code" />
    </footer>
  </div>
</template>
