<script setup lang="ts">
import { computed, ref } from "vue";
import { useLocale } from "@/i18n";
import type { MealsSeries, ResidentEvolutionPeriod } from "../../api";
import { mealTypeLabelKey } from "../../domain";
import ChartCard from "./ChartCard.vue";
import { useChartWidth } from "./useChartWidth";
import ChartDataTable from "./ChartDataTable.vue";
import { bandScale, dateTicks, dayIndex, linearScale, niceTicks } from "./scales";

/**
 * Gráfico 4 — aceitação média das refeições (TASK-724e).
 *
 * Barra por dia em `primary`; dia com recusa destacado em `secondary` (o
 * alerta, nunca o vermelho do SOS). Dia sem lançamento vira marcador no
 * eixo — nunca barra de altura zero.
 */
const props = defineProps<{
  meals: MealsSeries;
  period: ResidentEvolutionPeriod;
}>();

const { t, d, n, locale } = useLocale();

// The viewBox follows the real width (1 unit = 1 px), so labels stay legible on a phone.
const chartBox = ref<HTMLElement | null>(null);
const WIDTH = useChartWidth(chartBox, 450);
const HEIGHT = 172;
const LEFT = 38;
const RIGHT = computed(() => WIDTH.value - 20);
const TOP = 30;
const BOTTOM = 130;

const days = computed(() => props.meals.days);

/** Série "vazia" = nenhum lançamento no período inteiro. */
const empty = computed(() => !days.value.some((day) => day.logs > 0));

// Aceitação é sempre um percentual: o domínio é fixo, 0–100.
const y = computed(() => linearScale([0, 100], [BOTTOM, TOP]));
const yTicks = computed(() => niceTicks(0, 100, 2));
const band = computed(() => bandScale(days.value.length, LEFT, RIGHT.value));
const barWidth = computed(() => Math.max(2, Math.min(band.value.step * 0.6, 16)));

const bars = computed(() =>
  days.value.flatMap((day, index) => {
    const value = day.acceptance_percent;
    if (value === null) return [];
    const height = BOTTOM - y.value(value);
    return [{
      date: day.date,
      refused: day.refusals > 0,
      x: band.value.center(index) - barWidth.value / 2,
      y: value === 0 ? BOTTOM : BOTTOM - height,
      height: value === 0 ? 2 : height,
      zero: value === 0,
    }];
  }),
);

const noLogMarkers = computed(() =>
  days.value
    .map((day, index) => ({ logged: day.logs > 0, center: band.value.center(index) }))
    .filter((item) => !item.logged)
    .map((item) => ({ cx: item.center, cy: BOTTOM + 6 })),
);

// Date labels under the bars, at the same days as the line charts.
const xLabels = computed(() =>
  dateTicks(props.period.from, props.period.to, 4).map((date) => ({
    date,
    x: band.value.center(dayIndex(date, props.period.from)),
    label: d(new Date(`${date}T00:00:00Z`), { day: "2-digit", month: "2-digit", timeZone: "UTC" }),
  })),
);

function formatDay(date: string): string {
  return d(new Date(`${date}T00:00:00Z`), {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    timeZone: "UTC",
  });
}

function percent(value: number): string {
  return n(value, { maximumFractionDigits: 1 });
}

// "almoço e jantar" / "breakfast, lunch and dinner": the list format of the
// active locale joins the meal types, lower-cased inside the sentence.
const refusalTypes = computed(() => {
  const labels = props.meals.refusal_meal_types
    .map((type) => mealTypeLabelKey(type))
    .filter(Boolean)
    .map((key) => t(key).toLocaleLowerCase(locale.value));
  return labels.length ? new Intl.ListFormat(locale.value, { type: "conjunction" }).format(labels) : "";
});

const summary = computed(() =>
  t("reports.charts.meals.aria", {
    from: formatDay(props.period.from),
    to: formatDay(props.period.to),
  }),
);

const ariaLabel = computed(() => {
  if (props.meals.refusals === 0) return summary.value;
  return t(
    "reports.charts.meals.ariaRefusals",
    { summary: summary.value, count: n(props.meals.refusals) },
    props.meals.refusals,
  );
});

const footer = computed(() => {
  const refusals = props.meals.refusals;
  if (refusals === 0) {
    return { text: t("reports.charts.meals.noRefusals"), test: "chart-meals-footer" };
  }
  const count = t("reports.charts.meals.refusalCount", { count: n(refusals) }, refusals);
  const text = refusalTypes.value
    ? t("reports.charts.meals.refusalFooter", { count, types: refusalTypes.value })
    : count;
  return {
    text,
    boxClass: "bg-error-container/40",
    textClass: "text-error",
    test: "chart-meals-footer",
  };
});

const unknown = () => t("reports.charts.noLog");

const tableRows = computed(() =>
  days.value.map((day) => [
    formatDay(day.date),
    day.acceptance_percent === null ? unknown() : percent(day.acceptance_percent),
    n(day.refusals),
  ]),
);

const tableColumns = computed(() => [
  t("reports.charts.meals.date"),
  t("reports.charts.meals.acceptance"),
  t("reports.charts.meals.refusals"),
]);
</script>

<template>
  <ChartCard
    data-test="chart-meals"
    :title="t('reports.charts.meals.title')"
    :subtitle="t('reports.charts.meals.subtitle')"
    :empty-message="empty ? t('reports.charts.meals.empty') : undefined"
    :footer="footer"
  >
    <template #legend>
      <span class="flex items-center gap-1.5 text-primary">
        <span class="h-2.5 w-2.5 rounded-sm bg-primary" />
        {{ t("reports.charts.meals.accepted") }}
      </span>
      <span class="flex items-center gap-1.5 text-secondary">
        <span class="h-2.5 w-2.5 rounded-sm bg-secondary" />
        {{ t("reports.charts.meals.refusal") }}
      </span>
    </template>

    <template #chart>
      <div ref="chartBox">
      <svg
        :viewBox="`0 0 ${WIDTH} ${HEIGHT}`"
        class="h-auto w-full"
        role="img"
        :aria-label="ariaLabel"
        data-test="chart-meals-svg"
      >
        <line
          v-for="tick in yTicks.filter((value) => value > 0)"
          :key="`grid-${tick}`"
          :x1="LEFT"
          :x2="RIGHT"
          :y1="y(tick)"
          :y2="y(tick)"
          class="stroke-surface-container-low"
          stroke-width="1"
        />
        <text
          v-for="tick in yTicks.filter((value) => value > 0)"
          :key="`tick-${tick}`"
          :x="LEFT - 4"
          :y="y(tick) + 3"
          class="fill-on-surface-variant"
          font-size="11"
          text-anchor="end"
        >{{ t("reports.residentEvolution.percentValue", { value: n(tick) }) }}</text>

        <line
          :x1="LEFT"
          :x2="RIGHT"
          :y1="BOTTOM"
          :y2="BOTTOM"
          class="stroke-surface-dim"
          stroke-width="1"
        />

        <rect
          v-for="bar in bars"
          :key="bar.date"
          :x="bar.x"
          :y="bar.y"
          :width="barWidth"
          :height="bar.height"
          :data-test="bar.zero ? 'chart-logged-zero' : undefined"
          rx="2"
          :class="[bar.refused ? 'fill-secondary' : 'fill-primary', { 'chart-bar-rise': !bar.zero }]"
        />

        <!-- Day without a log: a hollow dot under the axis, never a zero-height
             or short bar that could read as a low volume. -->
        <circle
          v-for="(marker, index) in noLogMarkers"
          :key="`no-log-${index}`"
          :cx="marker.cx"
          :cy="marker.cy"
          r="2.5"
          fill="none"
          class="stroke-outline"
          stroke-width="1.5"
          data-test="chart-meals-no-log"
        />

        <text
          v-for="label in xLabels"
          :key="label.date"
          :x="label.x"
          :y="HEIGHT - 6"
          class="fill-on-surface-variant"
          font-size="11"
          text-anchor="middle"
        >{{ label.label }}</text>
      </svg>
      </div>
    </template>

    <template #table>
      <ChartDataTable :caption="t('reports.charts.meals.table')" :columns="tableColumns" :rows="tableRows" />
    </template>
  </ChartCard>
</template>
