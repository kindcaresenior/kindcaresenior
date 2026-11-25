<script setup lang="ts">
import { computed, ref } from "vue";
import { useLocale } from "@/i18n";
import type { ResidentEvolutionPeriod, VitalSignPoint } from "../../api";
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
  segments,
  timePosition,
} from "./scales";

/**
 * Gráfico 1 — pressão arterial e frequência cardíaca (TASK-724e).
 *
 * Sistólica e diastólica no teal do design, FC em âmbar (`tertiary`, nunca o
 * vermelho do SOS) e o pico destacado em `secondary`. Sem faixa de meta.
 */
const props = defineProps<{
  points: VitalSignPoint[];
  period: ResidentEvolutionPeriod;
  peak?: { systolic: number; diastolic: number | null; measured_at: string } | null;
}>();

const { t, d, n } = useLocale();

// viewBox fixo: o SVG escala uniformemente (sem `preserveAspectRatio="none"`),
// então texto e traço mantêm a proporção em qualquer largura de cartão.
// The viewBox follows the real width (1 unit = 1 px), so labels stay legible on a phone.
const chartBox = ref<HTMLElement | null>(null);
const WIDTH = useChartWidth(chartBox, 500);
const HEIGHT = 200;
const LEFT = 40;
const RIGHT = computed(() => WIDTH.value - 20);
const TOP = 20;
const BOTTOM = 155;
const AXIS_Y = 180;
const DATE_COUNT = 4;

type SeriesKey = "systolic" | "diastolic" | "heart_rate";

const placed = computed(() =>
  props.points
    .map((point) => ({
      point,
      x: timePosition(point.measured_at, props.period, props.period.timezone),
    }))
    .filter(
      ({ point, x }) =>
        x >= 0 &&
        (point.systolic !== null ||
          point.diastolic !== null ||
          point.heart_rate !== null),
    ),
);

const empty = computed(() => placed.value.length === 0);

// O pico vem do `/overview`; só entra no desenho se a data cair no período.
const peakPosition = computed(() => {
  if (!props.peak) return null;
  const x = timePosition(props.peak.measured_at, props.period, props.period.timezone);
  return x >= 0 ? { peak: props.peak, x } : null;
});

// Uma única escala para os três sinais (como no template): todos cabem na
// mesma faixa numérica e o gráfico lê como uma coisa só.
const domain = computed<[number, number]>(() => {
  const values: number[] = [];
  for (const { point } of placed.value) {
    if (point.systolic !== null) values.push(point.systolic);
    if (point.diastolic !== null) values.push(point.diastolic);
    if (point.heart_rate !== null) values.push(point.heart_rate);
  }
  const peak = peakPosition.value;
  if (peak) {
    values.push(peak.peak.systolic);
    if (peak.peak.diastolic !== null) values.push(peak.peak.diastolic);
  }
  return paddedDomain(values);
});

const y = computed(() => linearScale(domain.value, [BOTTOM, TOP]));
const x = computed(() => linearScale([0, props.period.days], [LEFT, RIGHT.value]));
const yTicks = computed(() => niceTicks(domain.value[0], domain.value[1], 4));

function dotsFor(key: SeriesKey): { x: number; y: number }[] {
  const result: { x: number; y: number }[] = [];
  for (const { point, x: position } of placed.value) {
    const value = point[key];
    if (value === null) continue;
    result.push({ x: x.value(position), y: y.value(value) });
  }
  return result;
}

/** Segmentos de uma série; valor nulo interrompe a linha. */
function seriesFor(key: SeriesKey) {
  const points: { x: number; y: number }[] = [];
  for (const { point, x: position } of placed.value) {
    const value = point[key];
    points.push({
      x: x.value(position),
      y: value === null ? Number.NaN : y.value(value),
    });
  }
  return segments(points);
}

const systolicLines = computed(() => seriesFor("systolic"));
const diastolicLines = computed(() => seriesFor("diastolic"));
const heartRateLines = computed(() => seriesFor("heart_rate"));

/**
 * Todas as séries são pontilhadas nos pontos: assim nenhum valor fica
 * invisível quando um campo vem nulo e a linha é interrompida.
 */
const dots = computed(() => {
  const styles: Record<SeriesKey, { r: number; cls: string }> = {
    systolic: { r: 3, cls: "fill-primary" },
    diastolic: { r: 3, cls: "fill-outline" },
    heart_rate: { r: 3, cls: "fill-tertiary" },
  };
  return (["systolic", "diastolic", "heart_rate"] as SeriesKey[]).flatMap((key) =>
    dotsFor(key).map((dot) => ({ ...dot, ...styles[key] })),
  );
});

/**
 * Uma única aferição não tem linha: ficam os pontos com o rótulo, e a escala
 * (centrada pelo `paddedDomain`) mantém o ponto no meio do gráfico.
 */
const isolated = computed(() => (placed.value.length === 1 ? placed.value[0] : null));

const isolatedLabels = computed(() => {
  const item = isolated.value;
  if (!item) return [];
  const px = x.value(item.x);
  const labels: { x: number; y: number; text: string }[] = [];
  const systolicY =
    item.point.systolic !== null
      ? y.value(item.point.systolic)
      : item.point.diastolic !== null
        ? y.value(item.point.diastolic)
        : null;
  if (systolicY !== null) {
    labels.push({
      x: px,
      y: systolicY - 8,
      text: pressure(item.point.systolic, item.point.diastolic),
    });
  }
  if (item.point.heart_rate !== null) {
    labels.push({
      x: px,
      y: y.value(item.point.heart_rate) + 14,
      text: t("reports.charts.vitalSigns.heartRateValue", {
        value: n(item.point.heart_rate),
      }),
    });
  }
  return labels;
});

const xLabels = computed(() =>
  dateTicks(props.period.from, props.period.to, DATE_COUNT).map((date) => ({
    date,
    x: x.value(dayIndex(date, props.period.from) + 0.5),
    label: formatDate(date, false),
  })),
);

function formatDate(date: string, withYear: boolean): string {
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

function formatInstant(iso: string): string {
  return d(new Date(iso), {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    timeZone: props.period.timezone,
  });
}

function pressure(systolic: number | null, diastolic: number | null): string {
  const missing = t("reports.terms.unknownValue");
  return t("reports.residentEvolution.pressureValue", {
    systolic: systolic === null ? missing : n(systolic),
    diastolic: diastolic === null ? missing : n(diastolic),
  });
}

const unknown = () => t("reports.terms.unknownValue");

const ariaLabel = computed(() => {
  const from = formatDate(props.period.from, true);
  const to = formatDate(props.period.to, true);
  const peak = peakPosition.value;
  if (!peak) return t("reports.charts.vitalSigns.aria", { from, to });
  return t("reports.charts.vitalSigns.ariaPeak", {
    from,
    to,
    value: pressure(peak.peak.systolic, peak.peak.diastolic),
    date: formatInstant(peak.peak.measured_at),
  });
});

const footer = computed(() => {
  const peak = peakPosition.value;
  if (!peak) return null;
  return {
    text: t("reports.residentEvolution.peak", {
      value: pressure(peak.peak.systolic, peak.peak.diastolic),
      date: formatInstant(peak.peak.measured_at),
    }),
    dotClass: "bg-secondary",
    test: "chart-vital-signs-peak",
  };
});

const tableRows = computed(() =>
  placed.value.map(({ point }) => [
    formatDateTime(point.measured_at),
    point.systolic === null ? unknown() : n(point.systolic),
    point.diastolic === null ? unknown() : n(point.diastolic),
    point.heart_rate === null ? unknown() : n(point.heart_rate),
  ]),
);

const tableColumns = computed(() => [
  t("reports.charts.vitalSigns.dateTime"),
  t("reports.charts.vitalSigns.systolic"),
  t("reports.charts.vitalSigns.diastolic"),
  t("reports.charts.vitalSigns.heartRate"),
]);
</script>

<template>
  <ChartCard
    data-test="chart-vital-signs"
    :title="t('reports.charts.vitalSigns.title')"
    :subtitle="t('reports.charts.vitalSigns.subtitle')"
    :empty-message="empty ? t('reports.charts.vitalSigns.empty') : undefined"
    :footer="footer"
  >
    <template #legend>
      <span class="flex items-center gap-1.5 text-primary">
        <span class="h-0.5 w-3 bg-primary" />
        {{ t("reports.charts.vitalSigns.systolic") }}
      </span>
      <span class="flex items-center gap-1.5 text-on-surface-variant">
        <span class="h-0.5 w-3 bg-outline" />
        {{ t("reports.charts.vitalSigns.diastolic") }}
      </span>
      <span class="flex items-center gap-1.5 text-tertiary">
        <span class="h-2 w-2 rounded-full bg-tertiary" />
        {{ t("reports.charts.vitalSigns.heartRate") }}
      </span>
    </template>

    <template #chart>
      <div ref="chartBox">
      <svg
        :viewBox="`0 0 ${WIDTH} ${HEIGHT}`"
        class="h-auto w-full"
        role="img"
        :aria-label="ariaLabel"
        data-test="chart-vital-signs-svg"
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
        >{{ n(tick) }}</text>

        <line
          :x1="LEFT"
          :x2="RIGHT"
          :y1="BOTTOM"
          :y2="BOTTOM"
          class="stroke-surface-dim"
          stroke-width="1"
        />

        <!-- Uma aferição não tem linha: o ponto e o rótulo ocupam o lugar. -->
        <template v-if="!isolated">
          <polyline
            v-for="(segment, index) in systolicLines"
            :key="`sys-${index}`"
            :points="polylinePoints(segment)"
            fill="none"
            class="stroke-primary"
            stroke-width="2.5"
          />
          <polyline
            v-for="(segment, index) in diastolicLines"
            :key="`dia-${index}`"
            :points="polylinePoints(segment)"
            fill="none"
            class="stroke-outline"
            stroke-width="2"
            stroke-dasharray="4 2"
          />
          <polyline
            v-for="(segment, index) in heartRateLines"
            :key="`fc-${index}`"
            :points="polylinePoints(segment)"
            fill="none"
            class="stroke-tertiary"
            stroke-width="1.5"
          />
        </template>

        <circle
          v-for="(dot, index) in dots"
          :key="`dot-${index}`"
          :cx="dot.x"
          :cy="dot.y"
          :r="dot.r"
          :class="dot.cls"
        />

        <!-- Só uma aferição: sem linha, o ponto vem com o rótulo. -->
        <text
          v-for="(label, index) in isolatedLabels"
          :key="`only-label-${index}`"
          :x="label.x"
          :y="label.y"
          class="fill-on-surface"
          font-size="12"
          font-weight="600"
          text-anchor="middle"
        >{{ label.text }}</text>

        <circle
          v-if="peakPosition"
          :cx="x(peakPosition.x)"
          :cy="y(peakPosition.peak.systolic)"
          r="5"
          class="fill-secondary stroke-surface"
          stroke-width="2"
        />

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
      <ChartDataTable :caption="t('reports.charts.vitalSigns.table')" :columns="tableColumns" :rows="tableRows" />
    </template>
  </ChartCard>
</template>
