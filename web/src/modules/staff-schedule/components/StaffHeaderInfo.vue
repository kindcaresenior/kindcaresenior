<script setup lang="ts">
import { computed } from "vue";
import { useLocale } from "@/i18n";
import { WEEK_KEYS } from "../constants";
import { formatClock, type CycleTotals } from "../domain";
import type { CycleWeeks } from "../types";

const props = defineProps<{
  name: string;
  initials: string;
  photoUrl: string | null;
  positionName: string | null;
  registry: string | null;
  cycleWeeks: CycleWeeks;
  totals: CycleTotals;
}>();

const { t } = useLocale();

const weeklyWorked = computed(() => formatClock(props.totals.weeks[0]?.worked ?? 0));
</script>

<template>
  <div class="flex items-center gap-4 min-w-0" data-test="staff-header">
    <img
      v-if="photoUrl"
      :src="photoUrl"
      :alt="name"
      class="w-14 h-14 rounded-full object-cover shrink-0 border border-surface-variant"
    />
    <div
      v-else
      class="w-14 h-14 rounded-full bg-primary-container text-on-primary-container flex items-center justify-center font-bold text-lg shrink-0"
      aria-hidden="true"
    >
      {{ initials }}
    </div>

    <div class="min-w-0">
      <h1 class="headline-md text-on-surface font-bold truncate" data-test="staff-name">{{ name }}</h1>

      <div class="mt-1.5 flex flex-wrap items-center gap-2">
        <span
          v-if="positionName"
          class="px-2 py-0.5 rounded-md text-[11px] font-semibold bg-primary/10 text-primary border border-primary/20"
          data-test="staff-position"
        >
          {{ positionName }}
        </span>
        <span v-if="registry" class="flex items-center gap-1 text-xs text-on-surface-variant" data-test="staff-registry">
          <span class="material-symbols-outlined text-[14px]" aria-hidden="true">badge</span>
          {{ registry }}
        </span>
      </div>

      <div class="mt-2 flex flex-wrap items-center gap-2" data-test="workload">
        <template v-if="cycleWeeks === 1">
          <span
            class="flex items-center gap-2 rounded-xl border border-primary/20 bg-primary/5 px-3 py-1.5 text-primary"
            data-test="workload-total"
          >
            <span class="material-symbols-outlined text-lg" aria-hidden="true">schedule</span>
            <span class="text-xs font-medium text-on-surface-variant">{{ t("staff.schedule.header.workload") }}</span>
            <span class="text-sm font-extrabold tabular-nums">
              {{ t("staff.schedule.header.perWeek", { hours: weeklyWorked }) }}
            </span>
          </span>
        </template>
        <template v-else>
          <span
            v-for="(week, index) in totals.weeks"
            :key="index"
            class="flex items-center gap-2 rounded-xl border border-primary/20 bg-primary/5 px-3 py-1.5 text-primary"
            :data-test="`workload-week-${index}`"
          >
            <span class="text-xs font-medium text-on-surface-variant">
              {{ t(`staff.schedule.week.${WEEK_KEYS[index]}`) }}
            </span>
            <span class="text-sm font-extrabold tabular-nums">{{ formatClock(week.worked) }}</span>
          </span>
          <span
            class="flex items-center gap-2 rounded-xl border border-outline-variant bg-surface-container-low px-3 py-1.5"
            data-test="workload-average"
          >
            <span class="text-xs font-medium text-on-surface-variant">{{ t("staff.schedule.header.average") }}</span>
            <span class="text-sm font-extrabold tabular-nums text-on-surface">{{ formatClock(totals.averageWorked) }}</span>
          </span>
        </template>
      </div>
    </div>
  </div>
</template>
