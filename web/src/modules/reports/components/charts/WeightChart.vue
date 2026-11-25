<script setup lang="ts">
import { computed, ref } from "vue";
import { useLocale } from "@/i18n";
import type { ResidentEvolutionPeriod, WeightPoint } from "../../api";
import ChartCard from "./ChartCard.vue";
import { useChartWidth } from "./useChartWidth";
import ChartDataTable from "./ChartDataTable.vue";
import {
  dateTicks,
  dayIndex,
  linearScale,
  niceTicks,
  paddedDomain,
  polylinePoints,
  timePosition,
} from "./scales";

/**
 * Gráfico 2 — evolução do peso corporal (TASK-724e).
 *
 * O eixo Y é ajustado aos valores com margem e **não** começa em zero:
 * diferenças de 200 g não apareceriam contra uma escala de 0 a 100 kg.
 * Pontos estimados usam marcador vazado.
 */
const props = defineProps<{
  points: WeightPoint[];
  period: ResidentEvolutionPeriod;
}>();

const { t, d, n } = useLocale();

// The viewBox follows the real width (1 unit = 1 px), so labels stay legible on a phone.
const chartBox = ref<HTMLElement | null>(null);
const WIDTH = useChartWidth(chartBox, 500);
const HEIGHT = 200;
const LEFT = 56;
const RIGHT = computed(() => WIDTH.value - 20);
const TOP = 30;
const BOTTOM = 155;
const AXIS_Y = 180;
const DATE_COUNT = 4;
/** Acima disso os rótulos de valor se sobrepõem; a tabela acessível tem tudo. */
const LABEL_LIMIT = 6;

const placed = computed(() =>
  props.points
    .map((point) => ({
      point,
      x: timePosition(point.measured_at, props.period, props.period.timezone),
    }))
    .filter(({ x }) => x >= 0),
);

const empty = computed(() => placed.value.length === 0);

const domain = computed<[number, number]>(() =>
  paddedDomain(placed.value.map(({ point }) => point.weight_kg)),
);

const y = computed(() => linearScale(domain.value, [BOTTOM, TOP]));
const x = computed(() => linearScale([0, props.period.days], [LEFT, RIGHT.value]));
const yTicks = computed(() => niceTicks(domain.value[0], domain.value[1], 4));

const line = computed(() =>
  polylinePoints(placed.value.map(({ point, x: position }) => ({ x: x.value(position), y: y.value(point.weight_kg) }))),
);

const dots = computed(() =>
  placed.value.map(({ point, x: position }) => ({
    x: x.value(position),
    y: y.value(point.weight_kg),
    estimated: point.is_estimated,
    weight: point.weight_kg,
  })),
);

/** Só poucos pontos cabem rótulo por ponto; um pesagem isolada sempre tem. */
const labels = computed(() =>
  placed.value.length > LABEL_LIMIT
    ? []
    : placed.value.map(({ point, x: position }) => ({
        x: x.value(position),
        y: y.value(point.weight_kg) - 8,
        text: t("reports.residentEvolution.weightValue", { value: decimal(point.weight_kg) }),
      })),
);

const xLabels = computed(() =>
  dateTicks(props.period.from, props.period.to, DATE_COUNT).map((date) => ({
    date,
    x: x.value(dayIndex(date, props.period.from) + 0.5),
    label: formatDate(date, false),
  })),
);

function decimal(value: number): string {
  return n(value, {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
    useGrouping: false,
  });
}

function formatDate(date: string, withYear = true): string {
  return d(new Date(`${date}T00:00:00Z`), {
    day: "2-digit",
    month: "2-digit",
    ...(withYear ? { year: "numeric" as const } : {}),
    timeZone: "UTC",
  });
}

/** Accessible table: the column is "date and time", so the time is shown. */
function formatDateTime(iso: string): string {
  return d(new Date(iso), {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: props.period.timezone,
  });
}

const ariaLabel = computed(() =>
  t("reports.charts.weight.aria", {
    from: formatDate(props.period.from),
    to: formatDate(props.period.to),
  }),
);

const tableRows = computed(() =>
  placed.value.map(({ point }) => [
    formatDateTime(point.measured_at),
    t("reports.residentEvolution.weightValue", { value: decimal(point.weight_kg) }),
    point.is_estimated
      ? t("reports.charts.weight.estimated")
      : t("reports.charts.weight.measured"),
  ]),
);

const tableColumns = computed(() => [
  t("reports.charts.weight.dateTime"),
  t("reports.charts.weight.amount"),
  t("reports.charts.weight.origin"),
]);
</script>

<template>
  <ChartCard
    data-test="chart-weight"
    :title="t('reports.charts.weight.title')"
    :subtitle="t('reports.charts.weight.subtitle')"
    :empty-message="empty ? t('reports.charts.weight.empty') : undefined"
  >
    <template #legend>
      <span class="flex items-center gap-1.5 text-on-surface">
        <span class="h-2.5 w-2.5 rounded-full bg-primary" />
        {{ t("reports.charts.weight.measured") }}
      </span>
      <span class="flex items-center gap-1.5 text-on-surface-variant">
        <span class="h-2.5 w-2.5 rounded-full border-2 border-primary bg-surface" />
        {{ t("reports.charts.weight.estimated") }}
      </span>
    </template>

    <template #chart>
      <div ref="chartBox">
      <svg
        :viewBox="`0 0 ${WIDTH} ${HEIGHT}`"
        class="h-auto w-full"
        role="img"
        :aria-label="ariaLabel"
        data-test="chart-weight-svg"
      >
        <line
          v-for="tick in yTicks"
          :key="`grid-${tick}`"
          :x1="LEFT"
          :x2="RIGHT"
          :y1="y(tick)"
          :y2="y(tick)"
          class="stroke-surface-container-low"
          stroke-width="1"
        />
        <text
          v-for="tick in yTicks"
          :key="`tick-${tick}`"
          :x="LEFT - 8"
          :y="y(tick) + 3"
          class="fill-on-surface-variant"
          font-size="11"
          text-anchor="end"
        >{{ t("reports.residentEvolution.weightValue", { value: n(tick) }) }}</text>

        <line
          :x1="LEFT"
          :x2="RIGHT"
          :y1="BOTTOM"
          :y2="BOTTOM"
          class="stroke-surface-dim"
          stroke-width="1"
        />

        <!-- Com um só ponto não há linha: só o marcador. -->
        <polyline
          v-if="placed.length > 1"
          :points="line"
          fill="none"
          class="stroke-primary-container"
          stroke-width="2.5"
        />

        <circle
          v-for="(dot, index) in dots"
          :key="index"
          :cx="dot.x"
          :cy="dot.y"
          r="5"
          :class="dot.estimated ? 'fill-surface stroke-primary' : 'fill-primary'"
          :stroke-width="dot.estimated ? 3 : 0"
        />

        <text
          v-for="(label, index) in labels"
          :key="`label-${index}`"
          :x="label.x"
          :y="label.y"
          class="fill-on-surface"
          font-size="12"
          font-weight="600"
          text-anchor="middle"
        >{{ label.text }}</text>

        <text
          v-for="label in xLabels"
          :key="label.date"
          :x="label.x"
          :y="AXIS_Y"
          class="fill-on-surface-variant"
          font-size="11"
          text-anchor="middle"
        >{{ label.label }}</text>
      </svg>
      </div>
    </template>

    <template #table>
      <ChartDataTable :caption="t('reports.charts.weight.table')" :columns="tableColumns" :rows="tableRows" />
    </template>
  </ChartCard>
</template>
