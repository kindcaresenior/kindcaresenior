<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { useLocale } from "@/i18n";
import { QUICK_PERIOD_DAYS, quickPeriodLabelKey } from "../constants";
import { toIsoDateInput } from "@/shared/utils";
import { facilityDate } from "@/modules/emergency/domain";

/**
 * Filtro de período comum às quatro telas de relatório (TASK-312).
 *
 * Estado local enquanto edita; só emite quando o período é aplicado (botão ou
 * atalho), para não disparar uma requisição a cada tecla.
 */
const props = withDefaults(defineProps<{
  from: string;
  to: string;
  loading?: boolean;
  quickFirst?: boolean;
  /**
   * Borderless look for a screen that already wraps the filter in its own
   * card (nursing evolutions): no fieldset frame, filled inputs and the quick
   * periods as a segmented control.
   */
  plain?: boolean;
  /**
   * Time zone whose current day anchors the quick periods (7/30/90 days).
   * Read on every click, so a screen left open past midnight moves on to the
   * new day. Without it, the browser's day is used.
   */
  timeZone?: string;
  /**
   * Keeps the quick periods off while the screen does not know its time zone
   * yet, so they never count back from the browser's day instead.
   */
  quickDisabled?: boolean;
  /**
   * Largest `to - from` in days the report API accepts. The default matches
   * `DateRangeRequest` (366); stock movements accept 365 (366 dates).
   */
  maxRangeDays?: number;
}>(), { maxRangeDays: 366 });

const emit = defineEmits<{
  (e: "apply", period: { from: string; to: string }): void;
  /**
   * Dates being edited and not applied yet (`null` when they match the
   * applied ones). Lets a screen hide a result that no longer matches the
   * dates on the filter.
   */
  (e: "pending", period: { from: string; to: string } | null): void;
}>();

const { t, d } = useLocale();

// In the plain variant the custom dates collapse on phones behind a
// "Period: from to to" button; the quick periods stay visible.
const datesOpen = ref(false);
const periodSummary = computed(() => {
  if (!props.from || !props.to) return t("reports.period.title");
  const format = (iso: string) => d(new Date(`${iso}T12:00:00`), { day: "2-digit", month: "2-digit" });
  return t("reports.period.summary", { from: format(props.from), to: format(props.to) });
});

const localFrom = ref(props.from);
const localTo = ref(props.to);

// Sincroniza quando o store muda os filtros externamente (ex.: "Limpar filtros").
watch(
  () => [props.from, props.to] as const,
  ([from, to]) => {
    localFrom.value = from;
    localTo.value = to;
  },
);

// Compared on both sides: applying moves the props onto the edited dates
// without changing them, and that must clear the pending state too.
watch([localFrom, localTo, () => props.from, () => props.to], ([from, to, appliedFrom, appliedTo]) => {
  emit("pending", from === appliedFrom && to === appliedTo ? null : { from, to });
});

/** `YYYY-MM-DD` plus whole days, as plain calendar math (no time zone). */
function addDays(iso: string, days: number): string {
  const [year, month, day] = iso.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day + days));
  return `${String(date.getUTCFullYear()).padStart(4, "0")}-${String(date.getUTCMonth() + 1).padStart(2, "0")}-${String(date.getUTCDate()).padStart(2, "0")}`;
}

/** Last end date the API accepts for the start date being edited. */
const maxTo = computed(() => (localFrom.value ? addDays(localFrom.value, props.maxRangeDays) : undefined));

/** Same checks as the API (from ≤ to, `to - from` ≤ maxRangeDays), before sending. */
const rangeError = computed<string | null>(() => {
  if (!localFrom.value || !localTo.value) return null;
  if (localFrom.value > localTo.value) return t("reports.period.invalidOrder");
  if (maxTo.value && localTo.value > maxTo.value) {
    return t("reports.period.tooLong", { date: d(new Date(`${maxTo.value}T12:00:00`), { day: "2-digit", month: "2-digit", year: "numeric" }) });
  }
  return null;
});

/**
 * "Aplicar" only applies the dates (the other filters of a screen apply right
 * away), so it is only enabled when there are new, valid dates to apply.
 */
const canApply = computed(() =>
  !!localFrom.value && !!localTo.value && !rangeError.value
    && (localFrom.value !== props.from || localTo.value !== props.to),
);

function apply() {
  if (!canApply.value) return;
  emit("apply", { from: localFrom.value, to: localTo.value });
}

function currentDay(): Date {
  return props.timeZone ? new Date(`${facilityDate(new Date(), props.timeZone)}T12:00:00`) : new Date();
}

function applyQuick(days: number) {
  const today = currentDay();
  const from = new Date(today);
  from.setDate(today.getDate() - (days - 1));

  const period = { from: toIsoDateInput(from), to: toIsoDateInput(today) };
  localFrom.value = period.from;
  localTo.value = period.to;
  emit("apply", period);
}

function isQuickActive(days: number): boolean {
  if (!localFrom.value || !localTo.value) return false;
  const today = currentDay();
  const expected = new Date(today);
  expected.setDate(today.getDate() - (days - 1));
  return (
    toIsoDateInput(expected) === localFrom.value &&
    toIsoDateInput(today) === localTo.value
  );
}
</script>

<template>
  <fieldset
    :class="plain ? 'min-w-0' : 'bg-surface-container-lowest rounded-2xl border border-surface-variant p-4'"
    data-test="report-period-filter"
  >
    <legend :class="plain ? 'sr-only' : 'label-md text-on-surface px-1'">
      {{ t("reports.period.title") }}
    </legend>

    <div class="flex flex-wrap items-end gap-3">
      <button
        v-if="plain"
        type="button"
        class="md:hidden w-full flex items-center justify-between gap-2 px-3 min-h-11 rounded-xl bg-surface-container-low text-on-surface body-md"
        :class="quickFirst ? 'order-2' : ''"
        :aria-expanded="datesOpen"
        data-test="period-toggle"
        @click="datesOpen = !datesOpen"
      >
        <span class="flex items-center gap-1.5">
          <span class="material-symbols-outlined text-[18px] text-primary" aria-hidden="true">calendar_month</span>
          {{ periodSummary }}
        </span>
        <span class="material-symbols-outlined text-[18px] text-outline" aria-hidden="true">edit_calendar</span>
      </button>
      <label
        class="flex-col gap-1"
        :class="[quickFirst ? 'order-2 lg:order-none' : '', plain && !datesOpen ? 'hidden md:flex' : 'flex']"
      >
        <span class="label-sm text-on-surface-variant">{{
          t("reports.period.from")
        }}</span>
        <input
          v-model="localFrom"
          type="date"
          :max="localTo || undefined"
          :aria-invalid="rangeError ? 'true' : undefined"
          :aria-describedby="rangeError ? 'period-range-error' : undefined"
          :class="plain ? 'rounded-xl px-3 py-2 min-h-11 body-md text-on-surface bg-surface-container-low focus:bg-surface-container focus-visible:outline-2 focus-visible:outline-primary' : 'border border-surface-variant rounded-lg px-3 py-2 body-md text-on-surface bg-surface focus-visible:outline-2 focus-visible:outline-primary'"
          data-test="period-from"
        />
      </label>

      <label
        class="flex-col gap-1"
        :class="[quickFirst ? 'order-2 lg:order-none' : '', plain && !datesOpen ? 'hidden md:flex' : 'flex']"
      >
        <span class="label-sm text-on-surface-variant">{{
          t("reports.period.to")
        }}</span>
        <input
          v-model="localTo"
          type="date"
          :min="localFrom || undefined"
          :max="maxTo"
          :aria-invalid="rangeError ? 'true' : undefined"
          :aria-describedby="rangeError ? 'period-range-error' : undefined"
          :class="plain ? 'rounded-xl px-3 py-2 min-h-11 body-md text-on-surface bg-surface-container-low focus:bg-surface-container focus-visible:outline-2 focus-visible:outline-primary' : 'border border-surface-variant rounded-lg px-3 py-2 body-md text-on-surface bg-surface focus-visible:outline-2 focus-visible:outline-primary'"
          data-test="period-to"
        />
      </label>

      <button
        type="button"
        class="items-center gap-2 bg-primary text-on-primary label-md px-4 py-2 hover:bg-primary-container transition-all disabled:opacity-60"
        :class="[
          quickFirst ? 'order-3 lg:order-none min-h-11' : '',
          plain ? 'rounded-xl min-h-11 shadow-sm' : 'rounded-lg',
          plain && !datesOpen ? 'hidden md:inline-flex' : 'inline-flex',
        ]"
        :disabled="loading || !canApply"
        data-test="period-apply"
        @click="apply"
      >
        <span class="material-symbols-outlined text-lg">filter_alt</span>
        {{ t("reports.actions.apply") }}
      </button>

      <div
        class="flex items-center ml-auto"
        :class="[
          quickFirst ? 'order-1 lg:order-none w-full lg:w-auto lg:ml-auto' : '',
          plain ? 'gap-1 bg-surface-container-low p-1 rounded-xl' : 'gap-2',
        ]"
        role="group"
      >
        <button
          v-for="days in QUICK_PERIOD_DAYS"
          :key="days"
          type="button"
          class="label-sm px-3 py-2 rounded-lg transition-all disabled:opacity-50 disabled:cursor-not-allowed"
          :class="
            plain
              ? isQuickActive(days)
                ? 'flex-1 lg:flex-none bg-surface text-primary font-semibold shadow-sm'
                : 'flex-1 lg:flex-none text-on-surface-variant hover:text-on-surface'
              : isQuickActive(days)
                ? 'border border-primary bg-primary/10 text-primary'
                : 'border border-surface-variant text-on-surface-variant hover:bg-surface-container-low'
          "
          :aria-pressed="isQuickActive(days)"
          :disabled="quickDisabled"
          :data-test="`period-quick-${days}`"
          @click="applyQuick(days)"
        >
          {{ t(quickPeriodLabelKey(days)) }}
        </button>
      </div>
    </div>
    <p
      v-if="rangeError"
      id="period-range-error"
      role="alert"
      class="mt-2 body-sm text-error"
      data-test="period-error"
    >
      {{ rangeError }}
    </p>
  </fieldset>
</template>
