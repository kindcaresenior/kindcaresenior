<script setup lang="ts">
import { computed, onMounted, ref, watch } from "vue";
import { RouterLink } from "vue-router";

import { useReportsStore } from "../store";
import { useLocale } from "@/i18n";
import {
  adherenceBand,
  ADHERENCE_BAND_CLASSES,
  MEDICATION_SCHEDULE_STATUSES,
} from "../domain";
import ReportPeriodFilter from "../components/ReportPeriodFilter.vue";
import ReportKpiCard from "../components/ReportKpiCard.vue";
import ReportTable, { type ReportColumn } from "../components/ReportTable.vue";
import ReportExportButton from "../components/ReportExportButton.vue";

/** Adesão à medicação (TASK-312) — escopo por `resident.facility_id`. */
const store = useReportsStore();
const adherence = store.adherence;
const { t, n } = useLocale();

const data = computed(() => adherence.data);
const filters = computed(() => adherence.filters);

/**
 * Opções do filtro de residente.
 *
 * Montadas a partir do próprio relatório sem filtro — evita uma segunda chamada
 * e acoplamento com o módulo de residentes. Ficam congeladas enquanto há um
 * residente selecionado: nesse estado a API devolve só ele, e sem isso trocar
 * de A para B exigiria voltar em "Todos" antes.
 */
const residentOptions = ref<Array<{ id: number; name: string }>>([]);

watch(
  () => data.value?.by_resident,
  (rows) => {
    if (!rows || filters.value.resident_id != null) return;

    residentOptions.value = rows.map((row) => ({
      id: row.resident_id,
      name: row.name,
    }));
  },
  { immediate: true },
);

const selectedResidentId = computed({
  get: () => filters.value.resident_id ?? null,
  set: (value: number | null) => {
    adherence.patchFilters({ resident_id: value ?? undefined });
  },
});

const selectedStatuses = computed<string[]>({
  get: () => filters.value.status ?? [],
  set: (value: string[]) => {
    adherence.patchFilters({ status: value });
  },
});

function toggleStatus(status: string) {
  const current = new Set(selectedStatuses.value);
  if (current.has(status)) current.delete(status);
  else current.add(status);
  selectedStatuses.value = [...current];
  adherence.load();
}

function onPeriodApply(period: { from: string; to: string }) {
  adherence.patchFilters(period);
  adherence.load();
}

function applyResidentFilter() {
  adherence.load();
}

function exportCsv() {
  adherence.exportCsv().catch(() => {
    /* o erro já está no store e é exibido abaixo */
  });
}

// ─── Percentuais ────────────────────────────────────────────────────

/**
 * A API devolve a taxa já em 0–100 (ex.: `92.31`), então formatamos como
 * número com uma casa decimal e acrescentamos o símbolo — sem depender de um
 * estilo `percent` que o catálogo não declara.
 */
function rateText(rate: number | null | undefined): string {
  if (rate === null || rate === undefined) return t("reports.adherence.noRate");
  return `${n(rate, { maximumFractionDigits: 1 })}%`;
}

function rateClasses(rate: number | null | undefined): string {
  const band = adherenceBand(rate);
  return band ? ADHERENCE_BAND_CLASSES[band] : "bg-surface-container-low text-on-surface-variant";
}

// ─── Tabela ──────────────────────────────────────────────────────────

/**
 * A coluna `name` tem rótulos diferentes por tabela ("Residente" x
 * "Cuidador(a)"), por isso o `labelKey` é explícito em vez de derivado da key.
 */
const ROW_COLUMNS: Array<{ key: string; labelKey: string }> = [
  { key: "name", labelKey: "reports.adherence.table.resident" },
  { key: "room", labelKey: "reports.adherence.table.room" },
  { key: "scheduled", labelKey: "reports.adherence.table.scheduled" },
  { key: "administered", labelKey: "reports.adherence.table.administered" },
  { key: "late", labelKey: "reports.adherence.table.late" },
  { key: "pending", labelKey: "reports.adherence.table.pending" },
  { key: "cancelled", labelKey: "reports.adherence.table.cancelled" },
  { key: "adherence_rate", labelKey: "reports.adherence.table.rate" },
];

const CAREGIVER_COLUMNS: Array<{ key: string; labelKey: string }> = [
  { key: "name", labelKey: "reports.adherence.table.caregiver" },
  { key: "administered", labelKey: "reports.adherence.table.administered" },
  { key: "late", labelKey: "reports.adherence.table.late" },
];

const NUMERIC_COLUMNS = [
  "scheduled",
  "administered",
  "late",
  "pending",
  "cancelled",
  "adherence_rate",
];

const rowColumns = computed<ReportColumn[]>(() =>
  ROW_COLUMNS.map((col) => ({
    key: col.key,
    label: t(col.labelKey),
    align: NUMERIC_COLUMNS.includes(col.key) ? ("right" as const) : ("left" as const),
  })),
);

const caregiverColumns = computed<ReportColumn[]>(() =>
  CAREGIVER_COLUMNS.map((col) => ({
    key: col.key,
    label: t(col.labelKey),
    align: col.key === "name" ? ("left" as const) : ("right" as const),
  })),
);

function rowKey(row: Record<string, unknown>, index: number): string | number {
  return (row.resident_id as number) ?? index;
}

function caregiverKey(row: Record<string, unknown>, index: number): string | number {
  return (row.user_id as number) ?? index;
}

onMounted(() => {
  adherence.load();
});
</script>

<template>
  <div class="max-w-7xl mx-auto w-full px-4 py-8 md:px-10 md:py-12">
    <div class="mb-6">
      <RouterLink
        :to="{ name: 'reports' }"
        class="inline-flex items-center gap-1 label-md text-primary hover:underline focus-visible:outline-2 focus-visible:outline-primary rounded"
        data-test="back-to-reports"
      >
        <span class="material-symbols-outlined text-lg" aria-hidden="true">arrow_back</span>
        {{ t("reports.actions.backToReports") }}
      </RouterLink>
      <h1 class="headline-lg text-on-background m-0 mt-2" data-test="page-title">
        {{ t("reports.adherence.title") }}
      </h1>
      <p class="body-md text-on-surface-variant mt-1">
        {{ t("reports.adherence.subtitle") }}
      </p>
    </div>

    <div
      v-if="adherence.error"
      class="rounded-xl p-4 bg-error-container text-on-error-container body-md mb-6"
      role="alert"
      data-test="report-error"
    >
      {{ adherence.error }}
    </div>

    <div
      v-if="adherence.exportError"
      class="rounded-xl p-4 bg-error-container text-on-error-container body-md mb-6"
      role="alert"
      data-test="report-export-error"
    >
      {{ adherence.exportError }}
    </div>

    <div class="flex flex-wrap items-end justify-between gap-4 mb-6">
      <ReportPeriodFilter
        :from="filters.from ?? ''"
        :to="filters.to ?? ''"
        :loading="adherence.loading"
        @apply="onPeriodApply"
      />
      <ReportExportButton
        :loading="adherence.exporting"
        :disabled="adherence.loading || !data"
        @export="exportCsv"
      />
    </div>

    <!-- Filtros específicos -->
    <div
      class="bg-surface-container-lowest rounded-2xl border border-surface-variant p-4 mb-6 flex flex-wrap items-end gap-4"
      data-test="report-filters"
    >
      <label class="flex flex-col gap-1">
        <span class="label-sm text-on-surface-variant">{{ t("reports.filters.resident") }}</span>
        <select
          v-model="selectedResidentId"
          class="border border-surface-variant rounded-lg px-3 py-2 body-md text-on-surface bg-surface focus-visible:outline-2 focus-visible:outline-primary"
          data-test="filter-resident"
          @change="applyResidentFilter"
        >
          <option :value="null">{{ t("reports.filters.all") }}</option>
          <option v-for="opt in residentOptions" :key="opt.id" :value="opt.id">
            {{ opt.name }}
          </option>
        </select>
      </label>

      <div class="flex flex-col gap-1">
        <span class="label-sm text-on-surface-variant">{{ t("reports.filters.status") }}</span>
        <div class="flex flex-wrap gap-2">
          <button
            v-for="status in MEDICATION_SCHEDULE_STATUSES"
            :key="status"
            type="button"
            class="label-sm px-3 py-2 rounded-lg border transition-all"
            :class="
              selectedStatuses.includes(status)
                ? 'border-primary bg-primary/10 text-primary'
                : 'border-surface-variant text-on-surface-variant hover:bg-surface-container-low'
            "
            :data-test="`filter-status-${status}`"
            :aria-pressed="selectedStatuses.includes(status)"
            @click="toggleStatus(status)"
          >
            {{ t(`reports.scheduleStatus.${status}`) }}
          </button>
        </div>
      </div>
    </div>

    <!-- KPIs -->
    <div v-if="data" class="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4 mb-8" data-test="report-kpis">
      <ReportKpiCard :label="t('reports.kpi.scheduled')" :value="n(data.summary.scheduled)" icon="event" />
      <ReportKpiCard :label="t('reports.kpi.administered')" :value="n(data.summary.administered)" icon="check_circle" />
      <ReportKpiCard :label="t('reports.kpi.late')" :value="n(data.summary.late)" icon="schedule" />
      <ReportKpiCard :label="t('reports.kpi.pending')" :value="n(data.summary.pending)" icon="pending" />
      <ReportKpiCard :label="t('reports.kpi.cancelled')" :value="n(data.summary.cancelled)" icon="cancel" />
      <ReportKpiCard
        :label="t('reports.kpi.adherenceRate')"
        :value="rateText(data.summary.adherence_rate)"
        :tone="adherenceBand(data.summary.adherence_rate) ?? 'default'"
        icon="insights"
      />
    </div>

    <!-- Por residente -->
    <section v-if="data" class="mb-8">
      <h2 class="label-lg text-on-surface m-0 mb-4">{{ t("reports.sections.byResident") }}</h2>
      <ReportTable
        :columns="rowColumns"
        :rows="(data.by_resident as unknown as Array<Record<string, unknown>>)"
        :row-key="rowKey"
        :empty-message="t('reports.states.empty')"
        :fallback="t('reports.terms.unknownValue')"
        :loading="adherence.loading"
        :caption="t('reports.adherence.title')"
      >
        <template #cell-adherence_rate="{ row }">
          <span
            class="inline-flex items-center rounded-full px-2 py-0.5 label-sm"
            :class="rateClasses(row.adherence_rate as number | null)"
            :data-test="`adherence-rate-${row.resident_id}`"
          >
            {{ rateText(row.adherence_rate as number | null) }}
          </span>
        </template>
      </ReportTable>
    </section>

    <!-- Por cuidador -->
    <section v-if="data && data.by_caregiver.length > 0" class="mb-8">
      <h2 class="label-lg text-on-surface m-0 mb-4">{{ t("reports.sections.byCaregiver") }}</h2>
      <ReportTable
        :columns="caregiverColumns"
        :rows="(data.by_caregiver as unknown as Array<Record<string, unknown>>)"
        :row-key="caregiverKey"
        :empty-message="t('reports.states.empty')"
        :fallback="t('reports.terms.unknownValue')"
        :loading="adherence.loading"
        :caption="t('reports.sections.byCaregiver')"
      />
    </section>
  </div>
</template>
