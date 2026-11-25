<script setup lang="ts">
import { computed, ref } from "vue";
import { useLocale } from "@/i18n";
import type { HydrationSeries, ResidentEvolutionPeriod } from "../../api";
import ChartCard from "./ChartCard.vue";
import { useChartWidth } from "./useChartWidth";
import ChartDataTable from "./ChartDataTable.vue";
import { bandScale, dateTicks, dayIndex, linearScale, zeroBasedDomain } from "./scales";

/**
 * Gráfico 3 — hidratação diária (TASK-724e).
 *
 * Uma barra por dia e a meta como linha tracejada. Dia sem lançamento
 * (`logs: 0`) vira um marcador discreto no eixo — nunca barra de altura zero,
 * que seria indistinguível de "bebeu 0 ml".
 */
const props = defineProps<{
  hydration: HydrationSeries;
  period: ResidentEvolutionPeriod;
}>();

const { t, d, n } = useLocale();

// The viewBox follows the real width (1 unit = 1 px), so labels stay legible on a phone.
const chartBox = ref<HTMLElement | null>(null);
const WIDTH = useChartWidth(chartBox, 450);
const HEIGHT = 172;
const LEFT = 15;
const RIGHT = computed(() => WIDTH.value - 20);
const TOP = 20;
const BOTTOM = 130;

const days = computed(() => props.hydration.days);
const target = computed(() => props.hydration.target_ml);

/** Série "vazia" = nenhum lançamento no período inteiro. */
const empty = computed(() => !days.value.some((day) => day.logs > 0));

const domain = computed<[number, number]>(() =>
  zeroBasedDomain(
    days.value
      .map((day) => day.total_ml)
      .concat(target.value === null ? [] : [target.value])
      .filter((value): value is number => value !== null),
  ),
);

const y = computed(() => linearScale(domain.value, [BOTTOM, TOP]));
const band = computed(() => bandScale(days.value.length, LEFT, RIGHT.value));
const barWidth = computed(() => Math.max(2, Math.min(band.value.step * 0.6, 14)));

const bars = computed(() =>
  days.value.flatMap((day, index) => {
    const value = day.total_ml;
    if (value === null) return [];
    const height = BOTTOM - y.value(value);
    return [{
      date: day.date,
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

const ariaLabel = computed(() => {
  const from = formatDay(props.period.from);
  const to = formatDay(props.period.to);
  if (target.value === null) return t("reports.charts.hydration.aria", { from, to });
  return t("reports.charts.hydration.ariaTarget", {
    from,
    to,
    target: n(target.value),
  });
});

const footer = computed(() => {
  if (target.value === null) {
    return { text: t("reports.charts.hydration.noTarget"), test: "chart-hydration-footer" };
  }
  return {
    text: t(
      "reports.charts.hydration.met",
      {
        met: n(props.hydration.days_met ?? 0),
        total: n(days.value.length),
      },
      days.value.length,
    ),
    test: "chart-hydration-footer",
  };
});

const unknown = () => t("reports.charts.noLog");

const tableRows = computed(() =>
  days.value.map((day) => [
    formatDay(day.date),
    day.total_ml === null ? unknown() : n(day.total_ml),
  ]),
);

const tableColumns = computed(() => [
  t("reports.charts.hydration.date"),
  t("reports.charts.hydration.volume"),
]);
</script>

<template>
  <ChartCard
    data-test="chart-hydration"
    :title="t('reports.charts.hydration.title')"
    :subtitle="t('reports.charts.hydration.subtitle')"
    :empty-message="empty ? t('reports.charts.hydration.empty') : undefined"
    :footer="footer"
  >
    <!-- The legend names the dashed target line; a label inside the SVG would
         cross the bars on days above the target. -->
    <template #legend>
      <span v-if="target !== null" class="flex items-center gap-1.5">
        <span class="h-0.5 w-3 border-t border-dashed border-primary" />
        {{ t("reports.charts.hydration.target", { value: n(target) }) }}
      </span>
    </template>

    <template #chart>
      <div ref="chartBox">
      <svg
        :viewBox="`0 0 ${WIDTH} ${HEIGHT}`"
        class="h-auto w-full"
        role="img"
        :aria-label="ariaLabel"
        data-test="chart-hydration-svg"
      >
        <line
          v-if="target !== null"
          :x1="LEFT"
          :x2="RIGHT"
          :y1="y(target)"
          :y2="y(target)"
          class="stroke-primary"
          stroke-width="1.5"
          stroke-dasharray="4 3"
        />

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
          rx="1.5"
          class="fill-primary-container"
          :class="{ 'chart-bar-rise': !bar.zero }"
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
          data-test="chart-hydration-no-log"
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
      <ChartDataTable :caption="t('reports.charts.hydration.table')" :columns="tableColumns" :rows="tableRows" />
    </template>
  </ChartCard>
</template>
