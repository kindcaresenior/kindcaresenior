<script setup lang="ts">
import { computed } from "vue";
import { useLocale } from "@/i18n";
import type { ResidentEvolutionSummary } from "../api";

const props = defineProps<{ summary: ResidentEvolutionSummary; timezone: string }>();
const { t, d, n } = useLocale();

const decimal = (value: number) => n(value, { minimumFractionDigits: 1, maximumFractionDigits: 1, useGrouping: false });
const signed = (value: number) =>
  n(value, { minimumFractionDigits: 1, maximumFractionDigits: 1, useGrouping: false, signDisplay: "exceptZero" });
const date = (value: string) => d(new Date(value), { day: "2-digit", month: "2-digit", year: "numeric", timeZone: props.timezone });
const missing = computed(() => t("reports.terms.unknownValue"));
const pressure = (systolic: number | null, diastolic: number | null) =>
  t("reports.residentEvolution.pressureValue", { systolic: systolic ?? missing.value, diastolic: diastolic ?? missing.value });

// Phone: two cards per row, no horizontal scroll; the fifth (weight) takes
// the whole row so it is not left half-empty.
const cardClass = "min-w-0 rounded-xl bg-surface p-3 shadow-sm sm:p-4";
</script>

<template>
  <section class="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 xl:grid-cols-5" data-test="summary-cards">
    <article :class="cardClass" data-test="summary-notes">
      <h2 class="label-md text-on-surface-variant">{{ t("reports.residentEvolution.notes") }}</h2>
      <p class="headline-sm mt-2 sm:headline-md text-on-surface">{{ n(summary.notes.total) }}</p>
      <p class="body-sm text-on-surface-variant">
        {{ t("reports.residentEvolution.perDay", { value: decimal(summary.notes.per_day) }) }}
      </p>
    </article>

    <article :class="cardClass" data-test="summary-pressure">
      <h2 class="label-md text-on-surface-variant">{{ t("reports.residentEvolution.pressure") }}</h2>
      <template v-if="summary.blood_pressure">
        <p class="headline-sm mt-2 sm:headline-md text-on-surface">{{ pressure(summary.blood_pressure.avg_systolic, summary.blood_pressure.avg_diastolic) }}</p>
        <p v-if="summary.blood_pressure.peak" class="body-sm text-on-surface-variant">
          {{ t("reports.residentEvolution.peak", {
            value: pressure(summary.blood_pressure.peak.systolic, summary.blood_pressure.peak.diastolic),
            date: date(summary.blood_pressure.peak.measured_at),
          }) }}
        </p>
      </template>
      <p v-else class="body-sm mt-2 text-on-surface-variant">{{ t("reports.residentEvolution.noMeasurements") }}</p>
    </article>

    <article :class="cardClass" data-test="summary-glucose">
      <h2 class="label-md text-on-surface-variant">{{ t("reports.residentEvolution.glucose") }}</h2>
      <template v-if="summary.blood_glucose">
        <p class="headline-sm mt-2 sm:headline-md text-on-surface">{{ t("reports.residentEvolution.glucoseValue", { value: n(summary.blood_glucose.avg) }) }}</p>
        <p class="body-sm text-on-surface-variant">
          {{ t("reports.residentEvolution.range", { min: n(summary.blood_glucose.min), max: n(summary.blood_glucose.max) }) }}
        </p>
      </template>
      <p v-else class="body-sm mt-2 text-on-surface-variant">{{ t("reports.residentEvolution.noMeasurements") }}</p>
    </article>

    <article :class="cardClass" data-test="summary-oxygen">
      <h2 class="label-md text-on-surface-variant">{{ t("reports.residentEvolution.oxygen") }}</h2>
      <template v-if="summary.oxygen_saturation">
        <p class="headline-sm mt-2 sm:headline-md text-on-surface">{{ t("reports.residentEvolution.percentValue", { value: n(summary.oxygen_saturation.avg) }) }}</p>
        <p class="body-sm text-on-surface-variant">
          {{ t("reports.residentEvolution.minimum", { value: t("reports.residentEvolution.percentValue", { value: n(summary.oxygen_saturation.min) }) }) }}
        </p>
      </template>
      <p v-else class="body-sm mt-2 text-on-surface-variant">{{ t("reports.residentEvolution.noMeasurements") }}</p>
    </article>

    <article :class="[cardClass, 'col-span-2 md:col-span-1']" data-test="summary-weight">
      <h2 class="label-md text-on-surface-variant">{{ t("reports.residentEvolution.weight") }}</h2>
      <template v-if="summary.weight.current">
        <p class="headline-sm mt-2 sm:headline-md flex flex-wrap items-center gap-2 text-on-surface">
          {{ t("reports.residentEvolution.weightValue", { value: decimal(summary.weight.current.weight_kg) }) }}
          <span v-if="summary.weight.current.is_estimated" class="label-sm rounded-full bg-tertiary-container px-2 py-0.5 text-on-tertiary-container" data-test="summary-weight-estimated">
            {{ t("reports.residentEvolution.estimated") }}
          </span>
        </p>
        <p class="body-sm text-on-surface-variant">
          {{ t("reports.residentEvolution.weightDetails", { bmi: decimal(summary.weight.current.bmi), date: date(summary.weight.current.measured_at) }) }}
        </p>
        <p v-if="summary.weight.change" class="body-sm text-on-surface" data-test="summary-weight-change">
          {{ t("reports.residentEvolution.change", {
            weight: signed(summary.weight.change.weight_kg),
            percent: signed(summary.weight.change.percent),
            days: n(summary.weight.change.days),
          }, summary.weight.change.days) }}
        </p>
      </template>
      <p v-else class="body-sm mt-2 text-on-surface-variant">{{ t("reports.residentEvolution.noWeight") }}</p>
    </article>
  </section>
</template>
