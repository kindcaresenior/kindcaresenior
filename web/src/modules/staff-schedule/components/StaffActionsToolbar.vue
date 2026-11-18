<script setup lang="ts">
import { useLocale } from "@/i18n";

defineProps<{
  dirty: boolean;
  saving: boolean;
  /** Nome do dia selecionado, para os botões "adicionar" e "copiar dia". */
  dayLabel: string;
}>();

const emit = defineEmits<{
  (e: "save"): void;
  (e: "add-block"): void;
  (e: "copy-day"): void;
  (e: "copy-schedule"): void;
}>();

const { t } = useLocale();
</script>

<template>
  <div class="flex flex-col items-stretch sm:items-end gap-2" data-test="staff-toolbar">
    <div class="flex flex-wrap items-center gap-2.5 sm:justify-end">
      <button
        type="button"
        class="btn-secondary"
        :title="t('staff.schedule.toolbar.copyDayHint', { day: dayLabel })"
        :disabled="saving"
        data-test="copy-day"
        @click="emit('copy-day')"
      >
        <span class="material-symbols-outlined text-[18px]" aria-hidden="true">content_copy</span>
        {{ t("staff.schedule.toolbar.copyDay") }}
      </button>

      <button
        type="button"
        class="btn-secondary"
        :title="dirty ? t('staff.schedule.toolbar.copyScheduleSaveFirst') : undefined"
        :disabled="dirty || saving"
        data-test="copy-schedule"
        @click="emit('copy-schedule')"
      >
        <span class="material-symbols-outlined text-[18px]" aria-hidden="true">sync_alt</span>
        {{ t("staff.schedule.toolbar.copySchedule") }}
      </button>

      <button
        type="button"
        class="btn-secondary"
        :title="t('staff.schedule.toolbar.addBlockHint', { day: dayLabel })"
        :disabled="saving"
        data-test="add-block"
        @click="emit('add-block')"
      >
        <span class="material-symbols-outlined text-[18px]" aria-hidden="true">add</span>
        {{ t("staff.schedule.toolbar.addBlock") }}
      </button>

      <button
        type="button"
        class="btn-primary"
        :disabled="!dirty || saving"
        :aria-busy="saving"
        data-test="save-schedule"
        @click="emit('save')"
      >
        <span class="material-symbols-outlined text-[18px]" aria-hidden="true">{{ saving ? "progress_activity" : "check" }}</span>
        {{ saving ? t("staff.schedule.toolbar.saving") : t("staff.schedule.toolbar.save") }}
      </button>
    </div>

    <p
      v-if="dirty"
      class="flex items-center gap-1 text-xs font-semibold text-amber-800 sm:justify-end"
      role="status"
      data-test="unsaved"
    >
      <span class="material-symbols-outlined text-[14px]" aria-hidden="true">edit_note</span>
      {{ t("staff.schedule.toolbar.unsaved") }}
    </p>
  </div>
</template>
