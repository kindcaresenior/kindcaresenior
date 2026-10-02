<script setup lang="ts">
import { useTranslator } from "@/i18n";

defineProps<{
  pending: number;
  administered: number;
  late: number;
}>();

const { t } = useTranslator();
</script>

<template>
  <div class="grid grid-cols-3 gap-2.5 sm:gap-4 md:gap-6">
    <!--{{ t('medications.stats.pendingToday') }}-->
    <div
      class="bg-surface-container-lowest rounded-xl p-3 md:p-6 shadow-[0_4px_24px_rgba(13,148,136,0.06)] border border-outline-variant/30 md:border-0 border-t-4 border-t-outline-variant flex flex-col md:flex-row items-center gap-2 md:gap-4 text-center md:text-left"
      data-test="stat-pending"
    >
      <div
        class="w-9 h-9 md:w-12 md:h-12 rounded-full bg-surface-container flex items-center justify-center text-on-surface-variant shrink-0"
      >
        <span class="material-symbols-outlined text-[20px] md:text-[24px]">pending_actions</span>
      </div>
      <div class="min-w-0">
        <p
          class="text-[11px] md:label-md font-semibold md:font-medium text-on-surface-variant truncate"
        >
{{ t('medications.stats.pendingToday') }}
        </p>
        <p
          class="text-xl md:display-lg font-bold text-on-surface leading-tight md:leading-none"
        >
          {{ pending }}
        </p>
      </div>
    </div>

    <!--{{ t('medications.stats.administered') }}-->
    <div
      class="bg-surface-container-lowest rounded-xl p-3 md:p-6 shadow-[0_4px_24px_rgba(13,148,136,0.06)] border border-outline-variant/30 md:border-0 border-t-4 border-t-primary flex flex-col md:flex-row items-center gap-2 md:gap-4 text-center md:text-left"
      data-test="stat-administered"
    >
      <div
        class="w-9 h-9 md:w-12 md:h-12 rounded-full bg-primary/15 md:bg-primary-container/10 flex items-center justify-center text-primary shrink-0"
      >
        <span class="material-symbols-outlined text-[20px] md:text-[24px]">task_alt</span>
      </div>
      <div class="min-w-0">
        <p
          class="text-[11px] md:label-md font-semibold md:font-medium text-on-surface-variant truncate"
        >
{{ t('medications.stats.administered') }}
        </p>
        <p
          class="text-xl md:display-lg font-bold text-on-surface leading-tight md:leading-none"
        >
          {{ administered }}
        </p>
      </div>
    </div>

    <!--{{ t('medications.stats.late') }}-->
    <div
      class="bg-surface-container-lowest rounded-xl p-3 md:p-6 shadow-[0_4px_24px_rgba(13,148,136,0.06)] border border-outline-variant/30 md:border-0 border-t-4 border-t-secondary flex flex-col md:flex-row items-center gap-2 md:gap-4 text-center md:text-left"
      data-test="stat-late"
    >
      <div
        class="w-9 h-9 md:w-12 md:h-12 rounded-full bg-secondary/10 md:bg-secondary-container/10 flex items-center justify-center text-secondary shrink-0"
      >
        <span class="material-symbols-outlined text-[20px] md:text-[24px]">warning</span>
      </div>
      <div class="min-w-0">
        <p
          class="text-[11px] md:label-md font-semibold md:font-medium text-secondary truncate"
        >
{{ t('medications.stats.late') }}
        </p>
        <p class="text-xl md:display-lg font-bold text-secondary leading-tight md:leading-none">
          {{ late }}
        </p>
      </div>
    </div>
  </div>
</template>
