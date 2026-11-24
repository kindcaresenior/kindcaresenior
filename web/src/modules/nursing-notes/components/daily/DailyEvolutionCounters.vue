<script setup lang="ts">
import { computed } from "vue";
import { useLocale } from "@/i18n";

const props = defineProps<{ pending: number; completed: number; total: number; loading?: boolean }>();
const { t } = useLocale();

// `completed / total` sem divisão por zero.
const percent = computed(() => (props.total > 0 ? Math.round((props.completed / props.total) * 100) : 0));
</script>

<template>
  <section
    class="space-y-3"
    :aria-busy="loading ? 'true' : undefined"
    data-test="daily-counters"
  >
    <div v-if="loading" class="grid grid-cols-3 gap-2 md:gap-3">
      <div v-for="i in 3" :key="i" class="h-20 rounded-2xl bg-surface-container-high animate-pulse" />
    </div>
    <template v-else>
      <div class="grid grid-cols-3 gap-2 text-center md:gap-3">
        <div class="rounded-2xl border-l-4 border-tertiary bg-surface-container-lowest p-3 md:p-4 shadow-xs border border-outline-variant/30">
          <p class="text-[11px] md:text-xs font-semibold uppercase tracking-wide text-on-surface-variant">
            {{ t("nursingNotes.daily.counters.pending") }}
          </p>
          <p class="text-2xl md:text-3xl font-extrabold text-tertiary" data-test="counter-pending">{{ pending }}</p>
        </div>
        <div class="rounded-2xl bg-surface-container-lowest p-3 md:p-4 shadow-xs border border-outline-variant/30">
          <p class="text-[11px] md:text-xs font-semibold uppercase tracking-wide text-on-surface-variant">
            {{ t("nursingNotes.daily.counters.completed") }}
          </p>
          <p class="text-2xl md:text-3xl font-extrabold text-primary" data-test="counter-completed">{{ completed }}</p>
        </div>
        <div class="rounded-2xl bg-surface-container-lowest p-3 md:p-4 shadow-xs border border-outline-variant/30">
          <p class="text-[11px] md:text-xs font-semibold uppercase tracking-wide text-on-surface-variant">
            {{ t("nursingNotes.daily.counters.total") }}
          </p>
          <p class="text-2xl md:text-3xl font-extrabold text-on-surface" data-test="counter-total">{{ total }}</p>
        </div>
      </div>
      <div>
        <div
          class="h-2 rounded-full bg-surface-container-high overflow-hidden"
          role="progressbar"
          aria-valuemin="0"
          aria-valuemax="100"
          :aria-valuenow="percent"
          :aria-label="t('nursingNotes.daily.counters.progress', { percent })"
        >
          <div class="h-full bg-primary transition-all" :style="{ width: `${percent}%` }" />
        </div>
        <p class="mt-1 text-xs font-medium text-on-surface-variant" data-test="counter-progress">
          {{ t("nursingNotes.daily.counters.progress", { percent }) }}
        </p>
      </div>
    </template>
  </section>
</template>
