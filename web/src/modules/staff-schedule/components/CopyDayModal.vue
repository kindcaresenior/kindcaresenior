<script setup lang="ts">
import { computed, ref, watch } from "vue";
import AppModal from "@/shared/components/AppModal.vue";
import { useLocale } from "@/i18n";
import { DAYS, DAY_KEYS, WEEK_KEYS } from "../constants";
import type { DayTarget } from "../types";

const props = defineProps<{
  open: boolean;
  sourceWeek: number;
  sourceDay: number;
  cycleWeeks: number;
}>();

const emit = defineEmits<{
  (e: "close"): void;
  (e: "confirm", targets: DayTarget[]): void;
}>();

const { t } = useLocale();

// Destinos marcados, no formato "semana-dia".
const selected = ref<string[]>([]);

watch(
  () => props.open,
  (isOpen) => {
    if (isOpen) selected.value = [];
  },
);

const weeks = computed(() => Array.from({ length: props.cycleWeeks }, (_, week) => week));

const isSource = (week: number, day: number) => week === props.sourceWeek && day === props.sourceDay;

function confirm() {
  emit(
    "confirm",
    selected.value.map((value) => {
      const [week, day] = value.split("-").map(Number);
      return { week, day };
    }),
  );
}
</script>

<template>
  <AppModal :open="open" :title="t('staff.schedule.copyDay.title')" @close="emit('close')">
    <div class="space-y-4" data-test="copy-day-modal">
      <p class="body-md text-on-surface-variant">
        {{
          t("staff.schedule.copyDay.description", {
            day: t(`staff.schedule.days.${DAY_KEYS[sourceDay]}.full`),
          })
        }}
      </p>

      <div v-for="week in weeks" :key="week" class="space-y-2">
        <p v-if="cycleWeeks > 1" class="label-md text-on-surface-variant">
          {{ t(`staff.schedule.week.${WEEK_KEYS[week]}`) }}
        </p>
        <div class="flex flex-wrap gap-2">
          <label
            v-for="day in DAYS"
            :key="day"
            class="flex items-center gap-1.5 rounded-field border border-outline-variant px-3 py-1.5 text-sm font-semibold"
            :class="isSource(week, day) ? 'opacity-40' : 'cursor-pointer hover:bg-surface-container-low'"
          >
            <input
              v-model="selected"
              type="checkbox"
              class="accent-primary"
              :value="`${week}-${day}`"
              :disabled="isSource(week, day)"
              :data-test="`copy-target-${week}-${day}`"
            />
            {{ t(`staff.schedule.days.${DAY_KEYS[day]}.short`) }}
          </label>
        </div>
      </div>

      <p class="text-xs text-on-surface-variant">{{ t("staff.schedule.copyDay.replaceNote") }}</p>
    </div>

    <template #footer>
      <button type="button" class="btn-secondary w-full sm:w-auto" data-test="copy-day-cancel" @click="emit('close')">
        {{ t("common.actions.cancel") }}
      </button>
      <button
        type="button"
        class="btn-primary w-full sm:w-auto"
        :disabled="selected.length === 0"
        data-test="copy-day-confirm"
        @click="confirm"
      >
        {{ t("staff.schedule.copyDay.confirm") }}
      </button>
    </template>
  </AppModal>
</template>
