<script setup lang="ts">
import { ref, watch } from "vue";
import AppModal from "@/shared/components/AppModal.vue";
import { useLocale } from "@/i18n";
import type { CopyTarget } from "../types";

const props = defineProps<{
  open: boolean;
  targets: CopyTarget[];
  loading: boolean;
  submitting: boolean;
  error: string | null;
  cycleWeeks: number;
}>();

const emit = defineEmits<{
  (e: "close"): void;
  (e: "confirm", payload: { targetUserId: number; opposite: boolean }): void;
}>();

const { t } = useLocale();

const targetId = ref<number | null>(null);
const opposite = ref(false);

watch(
  () => props.open,
  (isOpen) => {
    if (isOpen) {
      targetId.value = null;
      opposite.value = false;
    }
  },
);

function confirm() {
  if (targetId.value !== null) {
    emit("confirm", { targetUserId: targetId.value, opposite: opposite.value });
  }
}
</script>

<template>
  <AppModal :open="open" :title="t('staff.schedule.copySchedule.title')" @close="emit('close')">
    <div class="space-y-4" data-test="copy-schedule-modal">
      <p class="body-md text-on-surface-variant">{{ t("staff.schedule.copySchedule.description") }}</p>

      <div v-if="loading" class="h-10 rounded-lg bg-surface-container-high animate-pulse" aria-busy="true"></div>

      <div v-else-if="targets.length === 0" class="text-sm text-on-surface-variant" data-test="no-targets">
        {{ t("staff.schedule.copySchedule.noTargets") }}
      </div>

      <div v-else>
        <label for="copy-target" class="label-md text-on-surface-variant block mb-2">
          {{ t("staff.schedule.copySchedule.targetLabel") }}
        </label>
        <select
          id="copy-target"
          v-model="targetId"
          class="w-full rounded-field border border-outline-variant bg-surface-input px-3 py-2 text-sm font-semibold text-on-surface focus:outline-none focus:ring-2 focus:ring-primary"
          data-test="copy-target"
        >
          <option :value="null" disabled>{{ t("staff.schedule.copySchedule.targetPlaceholder") }}</option>
          <option v-for="target in targets" :key="target.id" :value="target.id">
            {{ target.name }} — {{ target.role }}
          </option>
        </select>
      </div>

      <fieldset v-if="cycleWeeks > 1" class="space-y-2" data-test="copy-alternation">
        <legend class="label-md text-on-surface-variant mb-1">{{ t("staff.schedule.copySchedule.alternationTitle") }}</legend>
        <label class="flex items-start gap-2 text-sm cursor-pointer">
          <input v-model="opposite" type="radio" class="mt-1 accent-primary" :value="false" data-test="alternation-same" />
          <span>{{ t("staff.schedule.copySchedule.sameWeeks") }}</span>
        </label>
        <label class="flex items-start gap-2 text-sm cursor-pointer">
          <input v-model="opposite" type="radio" class="mt-1 accent-primary" :value="true" data-test="alternation-opposite" />
          <span>{{ t("staff.schedule.copySchedule.oppositeWeeks") }}</span>
        </label>
      </fieldset>

      <p class="text-xs text-on-surface-variant">{{ t("staff.schedule.copySchedule.replaceNote") }}</p>

      <p v-if="error" class="rounded-lg bg-error-container p-3 text-sm text-on-error-container" role="alert" data-test="copy-error">
        {{ error }}
      </p>
    </div>

    <template #footer>
      <button type="button" class="btn-secondary w-full sm:w-auto" data-test="copy-schedule-cancel" @click="emit('close')">
        {{ t("common.actions.cancel") }}
      </button>
      <button
        type="button"
        class="btn-primary w-full sm:w-auto"
        :disabled="targetId === null || submitting"
        data-test="copy-schedule-confirm"
        @click="confirm"
      >
        {{ submitting ? t("staff.schedule.copySchedule.copying") : t("staff.schedule.copySchedule.confirm") }}
      </button>
    </template>
  </AppModal>
</template>
