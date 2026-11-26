<script setup lang="ts">
import { computed } from "vue";
import { useLocale } from "@/i18n";
import { BLOCK_TYPES, DAYS, DAY_KEYS } from "../constants";
import { blockDotClass, blocksOf, formatClock, isDayActive } from "../domain";
import type { BlockType, EditableBlock, WeekTotals } from "../types";
import ShiftBlockRow from "./ShiftBlockRow.vue";

const props = defineProps<{
  /** Faixas da semana exibida. */
  blocks: EditableBlock[];
  week: number;
  selectedDay: number;
  /** Mensagens de erro já traduzidas, por chave de faixa. */
  errors: Record<string, string[]>;
  totals: WeekTotals;
  /** Salvamento em andamento: a grade não pode ser editada. */
  locked?: boolean;
}>();

const emit = defineEmits<{
  (e: "select-day", day: number): void;
  (e: "toggle-day", day: number): void;
  (e: "add-block", day: number, type: BlockType): void;
  (e: "update-block", key: string, patch: Partial<EditableBlock>): void;
  (e: "remove-block", key: string): void;
  (e: "settle", key: string): void;
}>();

const { t } = useLocale();

const days = computed(() =>
  DAYS.map((day) => {
    const dayBlocks = blocksOf(props.blocks, props.week, day);
    return { day, blocks: dayBlocks, active: isDayActive(dayBlocks) };
  }),
);

const LEGEND: BlockType[] = BLOCK_TYPES;
</script>

<template>
  <section
    class="bg-surface-container-lowest rounded-xl border border-outline-variant/40 shadow-[var(--shadow-soft)] overflow-hidden"
    data-test="schedule-matrix"
  >
    <div class="px-5 py-3 bg-surface-container-low border-b border-outline-variant/40 flex flex-wrap items-center justify-between gap-3">
      <div class="flex items-center gap-2 font-bold text-on-surface">
        <span class="material-symbols-outlined text-primary text-lg" aria-hidden="true">calendar_view_week</span>
        <h2 class="title-sm">{{ t("staff.schedule.matrix.title") }}</h2>
      </div>
      <ul class="flex flex-wrap items-center gap-4 text-xs text-on-surface-variant" data-test="legend">
        <li v-for="type in LEGEND" :key="type" class="flex items-center gap-2">
          <span class="w-3 h-3 rounded-sm" :class="blockDotClass(type)"></span>
          <span class="font-semibold">{{ t(`staff.schedule.blockType.${type}`) }}</span>
        </li>
        <li class="flex items-center gap-2">
          <span class="w-3 h-3 rounded-sm bg-surface-container-highest border border-outline-variant"></span>
          <span>{{ t("staff.schedule.matrix.dayOff") }}</span>
        </li>
      </ul>
    </div>

    <div class="overflow-x-auto">
      <div
        class="grid grid-cols-1 md:grid-cols-7 md:min-w-[1040px] divide-y md:divide-y-0 md:divide-x divide-outline-variant/40"
      >
        <div
          v-for="entry in days"
          :key="entry.day"
          class="flex flex-col min-w-0"
          :class="entry.active ? 'bg-surface-container-lowest' : 'bg-surface-container-low/60'"
          :data-test="`day-${entry.day}`"
        >
          <header
            class="p-3 border-b border-outline-variant/40 space-y-2"
            :class="selectedDay === entry.day ? 'bg-primary/5' : ''"
          >
            <div class="flex items-start justify-between gap-2">
              <button
                type="button"
                class="text-left min-w-0"
                :aria-pressed="selectedDay === entry.day"
                data-test="select-day"
                @click="emit('select-day', entry.day)"
              >
                <span
                  class="block text-xs font-bold uppercase tracking-wider"
                  :class="entry.active ? 'text-primary' : 'text-outline'"
                >
                  {{ t(`staff.schedule.days.${DAY_KEYS[entry.day]}.short`) }}
                </span>
                <span class="block text-sm font-extrabold truncate" :class="entry.active ? 'text-on-surface' : 'text-on-surface-variant'">
                  {{ t(`staff.schedule.days.${DAY_KEYS[entry.day]}.full`) }}
                </span>
              </button>

              <button
                type="button"
                role="switch"
                :aria-checked="entry.active"
                :aria-label="
                  t(entry.active ? 'staff.schedule.day.deactivate' : 'staff.schedule.day.activate', {
                    day: t(`staff.schedule.days.${DAY_KEYS[entry.day]}.full`),
                  })
                "
                :disabled="locked"
                class="shrink-0 w-9 h-5 rounded-full p-0.5 flex items-center transition-colors disabled:opacity-50"
                :class="entry.active ? 'bg-primary' : 'bg-outline-variant'"
                data-test="toggle-day"
                @click="emit('toggle-day', entry.day)"
              >
                <span
                  class="w-4 h-4 rounded-full bg-white shadow transition-transform"
                  :class="entry.active ? 'translate-x-4' : 'translate-x-0'"
                ></span>
              </button>
            </div>

            <div class="flex items-center justify-between text-xs pt-1.5 border-t border-outline-variant/30">
              <span class="text-on-surface-variant font-medium">{{ t("staff.schedule.day.subtotal") }}</span>
              <span
                class="px-2 py-0.5 rounded font-extrabold tabular-nums"
                :class="entry.active ? 'bg-primary/10 text-primary' : 'bg-surface-container-high text-outline'"
                data-test="day-subtotal"
              >
                {{ formatClock(totals.byDay[entry.day]?.worked ?? 0) }}
              </span>
            </div>
          </header>

          <div class="p-2 space-y-2 flex-1">
            <ShiftBlockRow
              v-for="block in entry.blocks"
              :key="block.key"
              :block="block"
              :errors="errors[block.key] ?? []"
              :muted="!entry.active"
              :locked="locked"
              @update="(patch) => emit('update-block', block.key, patch)"
              @remove="emit('remove-block', block.key)"
              @settle="emit('settle', block.key)"
            />

            <p
              v-if="entry.blocks.length === 0"
              class="py-4 text-center text-xs font-medium text-outline"
              data-test="day-empty"
            >
              {{ t("staff.schedule.day.off") }}
            </p>
          </div>

          <footer class="p-2 pt-0 grid grid-cols-2 gap-1.5">
            <button
              type="button"
              class="rounded-field border border-primary/40 bg-primary/5 px-1.5 py-1 text-[11px] font-bold text-primary hover:bg-primary/10 transition-colors"
              :disabled="locked"
              data-test="add-work"
              @click="emit('add-block', entry.day, 'work')"
            >
              {{ t("staff.schedule.day.addWork") }}
            </button>
            <button
              type="button"
              class="rounded-field border border-amber-400 bg-amber-50 px-1.5 py-1 text-[11px] font-bold text-amber-800 hover:bg-amber-100 transition-colors"
              :disabled="locked"
              data-test="add-break"
              @click="emit('add-block', entry.day, 'break')"
            >
              {{ t("staff.schedule.day.addBreak") }}
            </button>
          </footer>
        </div>
      </div>
    </div>

    <div class="p-4 bg-surface-container-low border-t border-outline-variant/40 flex flex-wrap items-center gap-3 text-xs" data-test="matrix-summary">
      <div class="flex items-center gap-1.5 bg-surface-container-lowest border border-outline-variant rounded-lg px-3 py-1.5">
        <span class="w-2 h-2 rounded-full bg-primary"></span>
        <span class="text-on-surface-variant">{{ t("staff.schedule.summary.worked") }}</span>
        <span class="font-extrabold text-on-surface tabular-nums" data-test="summary-worked">{{ formatClock(totals.worked) }}</span>
      </div>
      <div class="flex items-center gap-1.5 bg-surface-container-lowest border border-outline-variant rounded-lg px-3 py-1.5">
        <span class="w-2 h-2 rounded-full bg-amber-500"></span>
        <span class="text-on-surface-variant">{{ t("staff.schedule.summary.breaks") }}</span>
        <span class="font-extrabold text-amber-800 tabular-nums" data-test="summary-breaks">{{ formatClock(totals.breaks) }}</span>
      </div>
      <div class="flex items-center gap-1.5 bg-surface-container-lowest border border-outline-variant rounded-lg px-3 py-1.5">
        <span class="material-symbols-outlined text-sm text-outline" aria-hidden="true">event_busy</span>
        <span class="text-on-surface-variant">{{ t("staff.schedule.summary.daysOff") }}</span>
        <span class="font-extrabold text-on-surface" data-test="summary-days-off">{{ totals.daysOff }}</span>
      </div>
    </div>
  </section>
</template>
