<script setup lang="ts">
import { computed, onMounted, ref, watch } from "vue";
import { RouterLink } from "vue-router";
import { useReportsStore } from "../store";
import { useLocale } from "@/i18n";
import { parseDate } from "@/shared/utils";
import { barWidth, careStatusLabelKey, residentStatusLabelKey, ageRangeLabelKey } from "../domain";
import ReportPeriodFilter from "../components/ReportPeriodFilter.vue";
import ReportKpiCard from "../components/ReportKpiCard.vue";
import ReportTable, { type ReportColumn } from "../components/ReportTable.vue";
import ReportPagination from "../components/ReportPagination.vue";
import ReportExportButton from "../components/ReportExportButton.vue";
import { useReportPagination } from "../composables/useReportPagination";

/** Relatório de Ocupação (TASK-312) — somente leitura, isolado por facility. */
const store = useReportsStore();
const occupancy = store.occupancy;
const { t, d, n } = useLocale();

const data = computed(() => occupancy.data);
const filters = computed(() => occupancy.filters);

function onPeriodApply(period: { from: string; to: string }) {
  occupancy.patchFilters(period);
  occupancy.load();
}

function exportCsv() {
  occupancy.exportCsv().catch(() => {
    /* o erro já está no store e é exibido abaixo */
  });
}

// ─── Paginação ───────────────────────────────────────────────────────

/**
 * A ocupação devolve TODOS os residentes do período (o seed já passa de 50).
 * A paginação é local, como no estoque — ver `useReportPagination`.
 */
const allRows = computed(
  () => (data.value?.rows ?? []) as unknown as Array<Record<string, unknown>>,
);
const tableSection = ref<HTMLElement | null>(null);

const {
  page,
  total: totalRows,
  totalPages,
  paged: pageRows,
  rangeStart,
  rangeEnd,
  hasPagination,
  reset: resetPage,
  goToPage,
} = useReportPagination(allRows, { scrollTarget: tableSection });

// Trocar o período muda o conjunto de residentes: volta para a página 1.
watch(filters, resetPage);

// ─── Barras simples (sem biblioteca de gráficos) ─────────────────────

/** Uma barra por linha agregada, com largura relativa ao maior valor. */
function barsFor<T extends { count: number }>(
  rows: T[],
  keyOf: (row: T) => string,
  labelOf: (row: T) => string,
) {
  const max = Math.max(1, ...rows.map((row) => row.count));
  return rows.map((row) => ({
    label: labelOf(row),
    count: row.count,
    width: barWidth(row.count, max),
    key: keyOf(row),
  }));
}

const statusBars = computed(() =>
  barsFor(
    data.value?.summary.by_status ?? [],
    (row) => row.status ?? "",
    (row) => t(residentStatusLabelKey(row.status ?? "")),
  ),
);

const careStatusBars = computed(() =>
  barsFor(
    data.value?.by_care_status ?? [],
    (row) => row.care_status ?? "",
    (row) => t(careStatusLabelKey(row.care_status ?? "")),
  ),
);

const ageRangeBars = computed(() =>
  barsFor(
    data.value?.by_age_range ?? [],
    (row) => row.range ?? "",
    (row) => t(ageRangeLabelKey(row.range ?? "")),
  ),
);

// ─── Tabela ──────────────────────────────────────────────────────────

/** `key` é o campo da API; `labelKey` é a chave do catálogo (nomes diferem de propósito). */
const COLUMNS: Array<{ key: string; labelKey: string }> = [
  { key: "name", labelKey: "reports.occupancy.table.resident" },
  { key: "room", labelKey: "reports.occupancy.table.room" },
  { key: "status", labelKey: "reports.occupancy.table.status" },
  { key: "care_status", labelKey: "reports.occupancy.table.careStatus" },
  { key: "birth_date", labelKey: "reports.occupancy.table.birthDate" },
  { key: "age", labelKey: "reports.occupancy.table.age" },
  { key: "admission_date", labelKey: "reports.occupancy.table.admissionDate" },
  { key: "discharge_date", labelKey: "reports.occupancy.table.dischargeDate" },
];

const translatedColumns = computed<ReportColumn[]>(() =>
  COLUMNS.map((col) => ({ key: col.key, label: t(col.labelKey) })),
);

function rowKey(row: Record<string, unknown>, index: number): string | number {
  return (row.resident_id as number) ?? index;
}

/** `d()` sem chave de formato: a instância não declara `datetimeFormats`. */
function formatDate(value: unknown): string {
  const date = typeof value === "string" ? parseDate(value) : null;
  return date ? d(date) : t("reports.terms.unknownValue");
}

onMounted(() => {
  occupancy.load();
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
        {{ t("reports.occupancy.title") }}
      </h1>
      <p class="body-md text-on-surface-variant mt-1">
        {{ t("reports.occupancy.subtitle") }}
      </p>
    </div>

    <!-- Erro -->
    <div
      v-if="occupancy.error"
      class="rounded-xl p-4 bg-error-container text-on-error-container body-md mb-6"
      role="alert"
      data-test="report-error"
    >
      {{ occupancy.error }}
    </div>

    <!-- Erro de exportação -->
    <div
      v-if="occupancy.exportError"
      class="rounded-xl p-4 bg-error-container text-on-error-container body-md mb-6"
      role="alert"
      data-test="report-export-error"
    >
      {{ occupancy.exportError }}
    </div>

    <div class="flex flex-wrap items-end justify-between gap-4 mb-6">
      <ReportPeriodFilter
        :from="filters.from ?? ''"
        :to="filters.to ?? ''"
        :loading="occupancy.loading"
        @apply="onPeriodApply"
      />
      <ReportExportButton
        :loading="occupancy.exporting"
        :disabled="occupancy.loading || !data"
        @export="exportCsv"
      />
    </div>

    <!-- KPIs -->
    <div
      v-if="data"
      class="grid grid-cols-2 md:grid-cols-3 gap-4 mb-8"
      data-test="report-kpis"
    >
      <ReportKpiCard
        :label="t('reports.kpi.activeNow')"
        :value="n(data.summary.active_now)"
        icon="groups"
      />
      <ReportKpiCard
        :label="t('reports.kpi.admitted')"
        :value="n(data.summary.admitted)"
        icon="login"
      />
      <ReportKpiCard
        :label="t('reports.kpi.discharged')"
        :value="n(data.summary.discharged)"
        icon="logout"
      />
    </div>

    <!-- Barras -->
    <div v-if="data" class="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
      <section
        v-for="group in [
          { title: t('reports.sections.byStatus'), bars: statusBars },
          { title: t('reports.sections.byCareStatus'), bars: careStatusBars },
          { title: t('reports.sections.byAgeRange'), bars: ageRangeBars },
        ]"
        :key="group.title"
        class="bg-surface-container-lowest rounded-2xl border border-surface-variant p-5"
      >
        <h2 class="label-lg text-on-surface m-0 mb-4">{{ group.title }}</h2>
        <ul class="space-y-3">
          <li v-for="bar in group.bars" :key="bar.key" class="body-md">
            <div class="flex items-center justify-between gap-2">
              <span class="text-on-surface">{{ bar.label }}</span>
              <span class="label-md text-on-surface-variant">{{ n(bar.count) }}</span>
            </div>
            <div class="mt-1 h-2 rounded-full bg-surface-container-low overflow-hidden">
              <div
                class="h-full rounded-full bg-primary transition-all"
                :style="{ width: bar.width }"
              />
            </div>
          </li>
        </ul>
      </section>
    </div>

    <!-- Tabela -->
    <section
      v-if="data"
      ref="tableSection"
      class="bg-surface-container-lowest rounded-2xl border border-surface-variant p-5 scroll-mt-20 md:scroll-mt-0"
    >
      <h2 class="label-lg text-on-surface m-0 mb-4">{{ t("reports.sections.rows") }}</h2>
      <ReportTable
        :columns="translatedColumns"
        :rows="pageRows"
        :row-key="rowKey"
        :empty-message="t('reports.states.empty')"
        :fallback="t('reports.terms.unknownValue')"
        :loading="occupancy.loading"
        :caption="t('reports.occupancy.title')"
      >
        <template #cell-status="{ row }">
          {{ t(residentStatusLabelKey(row.status as string)) }}
        </template>
        <template #cell-care_status="{ row }">
          {{ t(careStatusLabelKey(row.care_status as string)) }}
        </template>
        <template #cell-birth_date="{ row }">
          {{ formatDate(row.birth_date) }}
        </template>
        <template #cell-admission_date="{ row }">
          {{ formatDate(row.admission_date) }}
        </template>
        <template #cell-discharge_date="{ row }">
          {{ formatDate(row.discharge_date) }}
        </template>
        <template #cell-age="{ row }">
          {{ row.age === null || row.age === undefined ? t("reports.terms.unknownValue") : n(row.age as number) }}
        </template>
      </ReportTable>

      <ReportPagination
        v-if="hasPagination"
        :page="page"
        :total-pages="totalPages"
        :range-start="rangeStart"
        :range-end="rangeEnd"
        :total="totalRows"
        :loading="occupancy.loading"
        @change="goToPage"
      />
    </section>
  </div>
</template>
