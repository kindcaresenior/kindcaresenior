<script setup lang="ts">
import { useLocale } from "@/i18n";

defineProps<{
  label: string;
  hint: string;
  icon: string;
  /** Classes de cor da borda superior e do ícone (tokens do tema). */
  borderClass: string;
  iconClass: string;
  value: number | null;
  loading: boolean;
  error: string | null;
  linkLabel?: string;
  testId: string;
}>();

defineEmits<{ (e: "retry"): void; (e: "open"): void }>();

const { t } = useLocale();
</script>

<template>
  <div
    class="bg-surface-container-lowest rounded-md shadow-sm border-t-8 relative overflow-hidden"
    :class="borderClass"
    :data-test="`${testId}-card`"
  >
    <div class="p-6">
      <div class="flex items-center gap-3 mb-3">
        <div class="p-2.5 rounded-lg" :class="iconClass">
          <span class="material-symbols-outlined fill-icon text-2xl" aria-hidden="true">{{ icon }}</span>
        </div>
        <p class="body-md text-on-surface font-semibold">{{ label }}</p>
      </div>
      <h2 class="display-lg text-on-surface mb-1" :data-test="`${testId}-count`">
        <span v-if="loading">—</span>
        <span v-else-if="error" class="text-outline">—</span>
        <span v-else>{{ value }}</span>
      </h2>
      <p v-if="error" class="body-sm text-error mt-1 flex items-center gap-2">
        <span class="material-symbols-outlined text-[16px]" aria-hidden="true">error_outline</span>
        {{ t("home.dashboard.cardUnavailable") }}
        <button
          type="button"
          class="font-label text-primary hover:underline bg-transparent border-0 cursor-pointer p-0"
          :data-test="`${testId}-retry`"
          @click="$emit('retry')"
        >
          {{ t("home.dashboard.cardRetry") }}
        </button>
      </p>
      <p v-else class="body-sm text-outline mt-1">{{ hint }}</p>
      <button
        v-if="linkLabel"
        type="button"
        class="mt-3 inline-flex items-center gap-1 text-primary font-label hover:underline bg-transparent border-0 cursor-pointer p-0"
        :data-test="`${testId}-link`"
        @click="$emit('open')"
      >
        {{ linkLabel }}
        <span class="material-symbols-outlined text-sm align-middle" aria-hidden="true">arrow_forward</span>
      </button>
    </div>
  </div>
</template>
