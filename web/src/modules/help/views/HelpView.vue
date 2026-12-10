<script setup lang="ts">
import { useLocale } from "@/i18n";
import GuideContent from "../components/GuideContent.vue";

const { t } = useLocale();
</script>

<template>
  <div class="mx-auto w-full max-w-5xl px-4 py-6 sm:px-6 sm:py-8">
    <header class="mb-6">
      <h1 class="headline-lg my-0 text-on-surface">{{ t("help.title") }}</h1>
      <p class="body-md mt-2 text-on-surface-variant">{{ t("help.description") }}</p>
    </header>
    <GuideContent />
  </div>
</template>
