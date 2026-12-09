<script setup lang="ts">
import { RouterLink } from "vue-router";
import { useLocale } from "@/i18n";
import { useAuthStore } from "@/shared/stores/auth";

const { t } = useLocale();
const authStore = useAuthStore();
</script>

<template>
  <main class="grid min-h-dvh place-items-center bg-background px-6 py-12 text-center">
    <div class="max-w-md">
      <p class="text-5xl font-bold text-primary">404</p>
      <h1 class="mt-4 text-3xl font-semibold text-on-surface">
        {{ t("notFound.title") }}
      </h1>
      <p class="mt-3 text-on-surface-variant">
        {{ t("notFound.description") }}
      </p>
      <RouterLink
        class="btn-primary mt-6"
        :to="{ name: authStore.isAuthenticated ? 'dashboard' : 'landing' }"
      >
        {{ t(authStore.isAuthenticated ? "notFound.goToDashboard" : "notFound.goToHomepage") }}
      </RouterLink>
    </div>
  </main>
</template>
