<script setup lang="ts">
import { useLocale } from "@/i18n";

const { t } = useLocale();
</script>

<template>
  <div class="mx-auto w-full max-w-5xl px-4 py-6 sm:px-6 sm:py-8">
    <header class="border-b border-outline-variant/50 pb-5 mb-6">
      <div class="flex flex-wrap items-center gap-3">
        <h1 class="headline-lg text-on-surface">{{ t("help.title") }}</h1>
        <span
          data-test="help-badge"
          class="rounded-md border border-outline-variant/60 bg-surface-container px-2.5 py-1 label-sm text-on-surface-variant"
        >
          {{ t("help.badge") }}
        </span>
      </div>
      <p class="body-md text-on-surface-variant mt-2">{{ t("help.description") }}</p>
    </header>

    <section
      class="rounded-xl border border-dashed border-outline-variant/60 bg-surface-container-lowest p-8 flex flex-col items-center text-center gap-3"
    >
      <span class="material-symbols-outlined text-primary text-5xl" aria-hidden="true"
        >construction</span
      >
      <p class="body-md text-on-surface-variant max-w-md">{{ t("help.comingSoon") }}</p>
    </section>
  </div>
</template>
