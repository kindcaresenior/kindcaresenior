<script setup lang="ts">
import { useLocale } from "@/i18n";
import { WEEK_KEYS } from "../constants";
import { formatClock } from "../domain";
import type { CycleWeeks } from "../types";

defineProps<{
  cycleWeeks: CycleWeeks;
  anchorDate: string | null;
  anchorError: string | null;
  selectedWeek: number;
  /** Horas trabalhadas por semana do ciclo, para as abas. */
  workedByWeek: number[];
  /** Salvamento em andamento: o ciclo não pode ser alterado. */
  locked?: boolean;
}>();

const emit = defineEmits<{
  (e: "set-cycle", weeks: CycleWeeks): void;
  (e: "set-anchor", date: string): void;
  (e: "select-week", week: number): void;
}>();

const { t } = useLocale();

const OPTIONS: CycleWeeks[] = [1, 2];

function onAnchor(event: Event) {
  emit("set-anchor", (event.target as HTMLInputElement).value);
}
</script>

<template>
  <section
    class="bg-surface-container-lowest rounded-xl border border-outline-variant/40 shadow-[var(--shadow-soft)] p-4 sm:p-5 space-y-4"
    data-test="cycle-bar"
  >
    <div class="flex flex-col lg:flex-row lg:items-end gap-4 lg:gap-8">
      <fieldset class="min-w-0">
        <legend class="label-md text-on-surface-variant mb-2">{{ t("staff.schedule.cycle.title") }}</legend>
        <div class="flex flex-wrap gap-2" role="radiogroup">
          <label
            v-for="weeks in OPTIONS"
            :key="weeks"
            class="flex items-center gap-2 rounded-field border px-3 py-2 text-sm font-semibold cursor-pointer transition-colors"
            :class="
              cycleWeeks === weeks
                ? 'border-primary bg-primary/5 text-primary'
                : 'border-outline-variant text-on-surface-variant hover:bg-surface-container-low'
            "
          >
            <input
              type="radio"
              name="schedule-cycle"
              class="accent-primary"
              :value="weeks"
              :checked="cycleWeeks === weeks"
              :disabled="locked"
              :data-test="`cycle-${weeks}`"
              @change="emit('set-cycle', weeks)"
            />
            {{ t(`staff.schedule.cycle.weeks.${weeks}`) }}
          </label>
        </div>
      </fieldset>

      <div v-if="cycleWeeks > 1" class="min-w-0">
        <label for="schedule-anchor" class="label-md text-on-surface-variant block mb-2">
          {{ t("staff.schedule.cycle.anchorLabel") }}
        </label>
        <input
          id="schedule-anchor"
          type="date"
          :value="anchorDate ?? ''"
          :disabled="locked"
          class="rounded-field border border-outline-variant bg-surface-input px-3 py-2 text-sm font-semibold text-on-surface focus:outline-none focus:ring-2 focus:ring-primary"
          :class="anchorError ? 'border-error' : ''"
          :aria-invalid="anchorError ? 'true' : 'false'"
          data-test="anchor-date"
          @change="onAnchor"
        />
        <p v-if="anchorError" class="mt-1 text-xs font-semibold text-error" role="alert" data-test="anchor-error">
          {{ anchorError }}
        </p>
      </div>
    </div>

    <p v-if="cycleWeeks > 1" class="text-xs text-on-surface-variant" data-test="cycle-hint">
      {{ t("staff.schedule.cycle.anchorHint") }}
    </p>

    <div v-if="cycleWeeks > 1" class="flex flex-wrap gap-2" role="tablist" :aria-label="t('staff.schedule.cycle.tabsAria')">
      <button
        v-for="(worked, week) in workedByWeek"
        :key="week"
        type="button"
        role="tab"
        :aria-selected="selectedWeek === week"
        class="flex items-center gap-2 rounded-field border-b-2 px-4 py-2 text-sm font-bold transition-colors"
        :class="
          selectedWeek === week
            ? 'border-primary bg-primary/5 text-primary'
            : 'border-transparent text-on-surface-variant hover:bg-surface-container-low'
        "
        :data-test="`week-tab-${week}`"
        @click="emit('select-week', week)"
      >
        {{ t(`staff.schedule.week.${WEEK_KEYS[week]}`) }}
        <span class="text-xs font-semibold tabular-nums opacity-80">{{ formatClock(worked) }}</span>
      </button>
    </div>
  </section>
</template>
