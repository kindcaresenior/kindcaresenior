<script setup lang="ts">
import { computed, onMounted, ref, watch } from "vue";
import { RouterLink } from "vue-router";

import { useReportsStore } from "../store";
import { useLocale } from "@/i18n";
import {
  DIET_TYPES,
  MEAL_TYPES,
  LOW_ACCEPTANCE_THRESHOLD,
  dietTypeLabelKey,
  mealTypeLabelKey,
  barWidth,
} from "../domain";
import ReportPeriodFilter from "../components/ReportPeriodFilter.vue";
import ReportKpiCard from "../components/ReportKpiCard.vue";
import ReportTable, { type ReportColumn } from "../components/ReportTable.vue";
import ReportPagination from "../components/ReportPagination.vue";
import ReportExportButton from "../components/ReportExportButton.vue";
import { useReportPagination } from "../composables/useReportPagination";

/**
 * Nutrição e hidratação (TASK-312).
 *
 * Os filtros `diet_type`/`meal_type` restringem as MÉTRICAS DE REFEIÇÃO; a
 * hidratação é sempre do período inteiro (não tem relação com a dieta).
 */
const store = useReportsStore();
const nutrition = store.nutrition;
const { t, n } = useLocale();

const data = computed(() => nutrition.data);
const filters = computed(() => nutrition.filters);

const selectedDiet = computed<string>({
  get: () => filters.value.diet_type ?? "",
  set: (value) => nutrition.patchFilters({ diet_type: value }),
});

const selectedMeal = computed<string>({
  get: () => filters.value.meal_type ?? "",
  set: (value) => nutrition.patchFilters({ meal_type: value }),
});

function onFilterChange() {
  nutrition.load();
}

function onPeriodApply(period: { from: string; to: string }) {
  nutrition.patchFilters(period);
  nutrition.load();
}

function exportCsv() {
  nutrition.exportCsv().catch(() => {
    /* o erro já está no store e é exibido abaixo */
  });
}

// ─── Percentuais ────────────────────────────────────────────────────

/** API devolve 0–100; formatamos com uma casa decimal + `%`. */
function percentText(value: number | null | undefined): string {
  if (value === null || value === undefined) return t("reports.terms.unknownValue");
  return `${n(value, { maximumFractionDigits: 1 })}%`;
}

function isLow(value: number | null | undefined): boolean {
  return value !== null && value !== undefined && value < LOW_ACCEPTANCE_THRESHOLD;
}

// ─── Barras por tipo ────────────────────────────────────────────────

/** Uma barra por grupo, com largura relativa ao maior e a média de aceitação. */
function groupBars<T extends { count: number; average_acceptance_percentage?: number | null }>(
  rows: T[],
  keyOf: (row: T) => string,
  labelOf: (row: T) => string,
) {
  const max = Math.max(1, ...rows.map((row) => row.count));
  return rows.map((row, index) => ({
    label: labelOf(row),
    count: row.count,
    average: row.average_acceptance_percentage,
    width: barWidth(row.count, max),
    key: keyOf(row) || String(index),
  }));
}

const mealBars = computed(() =>
  groupBars(
    data.value?.by_meal_type ?? [],
    (row) => row.meal_type ?? "",
    (row) => t(mealTypeLabelKey(row.meal_type ?? "")),
  ),
);

const dietBars = computed(() =>
  groupBars(
    data.value?.by_diet_type ?? [],
    (row) => row.diet_type ?? "",
    (row) => t(dietTypeLabelKey(row.diet_type ?? "")),
  ),
);

// ─── Tabela ──────────────────────────────────────────────────────────

/** `key` é o campo da API; `labelKey` é a chave (curta) do catálogo. */
const ROW_COLUMNS: Array<{ key: string; labelKey: string; numeric?: boolean }> = [
  { key: "name", labelKey: "reports.nutrition.table.resident" },
  { key: "room", labelKey: "reports.nutrition.table.room" },
  { key: "meals_logged", labelKey: "reports.nutrition.table.meals", numeric: true },
  {
    key: "average_acceptance_percentage",
    labelKey: "reports.nutrition.table.acceptance",
    numeric: true,
  },
  { key: "refusals", labelKey: "reports.nutrition.table.refusals", numeric: true },
  { key: "incidents", labelKey: "reports.nutrition.table.incidents", numeric: true },
  {
    key: "hydration_ml_total",
    labelKey: "reports.nutrition.table.hydrationMl",
    numeric: true,
  },
  {
    key: "hydration_days",
    labelKey: "reports.nutrition.table.hydrationDays",
    numeric: true,
  },
  {
    key: "hydration_target_ml",
    labelKey: "reports.nutrition.table.hydrationTarget",
    numeric: true,
  },
  {
    key: "hydration_percentage",
    labelKey: "reports.nutrition.table.hydrationPct",
    numeric: true,
  },
];

const rowColumns = computed<ReportColumn[]>(() =>
  ROW_COLUMNS.map((col) => ({
    key: col.key,
    label: t(col.labelKey),
    align: col.numeric ? ("right" as const) : ("left" as const),
  })),
);

function rowKey(row: Record<string, unknown>, index: number): string | number {
  return (row.resident_id as number) ?? index;
}

// ─── Paginação da tabela por residente ─────────────────────────────────
//
// O backend devolve todos os residentes do período; a paginação é local, como
// estoque/ocupação. Aplicar diet/meal ou trocar o período muda o conjunto e
// volta para a página 1.
const allRows = computed(
  () => (data.value?.by_resident ?? []) as unknown as Array<Record<string, unknown>>,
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

watch(filters, resetPage);

onMounted(() => {
  nutrition.load();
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
        {{ t("reports.nutrition.title") }}
      </h1>
      <p class="body-md text-on-surface-variant mt-1">
        {{ t("reports.nutrition.subtitle") }}
      </p>
    </div>

    <div
      v-if="nutrition.error"
      class="rounded-xl p-4 bg-error-container text-on-error-container body-md mb-6"
      role="alert"
      data-test="report-error"
    >
      {{ nutrition.error }}
    </div>

    <div
      v-if="nutrition.exportError"
      class="rounded-xl p-4 bg-error-container text-on-error-container body-md mb-6"
      role="alert"
      data-test="report-export-error"
    >
      {{ nutrition.exportError }}
    </div>

    <div class="flex flex-wrap items-end justify-between gap-4 mb-6">
      <ReportPeriodFilter
        :from="filters.from ?? ''"
        :to="filters.to ?? ''"
        :loading="nutrition.loading"
        @apply="onPeriodApply"
      />
      <ReportExportButton
        :loading="nutrition.exporting"
        :disabled="nutrition.loading || !data"
        @export="exportCsv"
      />
    </div>

    <!-- Filtros específicos -->
    <div
      class="bg-surface-container-lowest rounded-2xl border border-surface-variant p-4 mb-6 flex flex-wrap items-end gap-4"
      data-test="report-filters"
    >
      <label class="flex flex-col gap-1">
        <span class="label-sm text-on-surface-variant">{{ t("reports.filters.dietType") }}</span>
        <select
          v-model="selectedDiet"
          class="border border-surface-variant rounded-lg px-3 py-2 body-md text-on-surface bg-surface focus-visible:outline-2 focus-visible:outline-primary"
          data-test="filter-diet-type"
          @change="onFilterChange"
        >
          <option value="">{{ t("reports.filters.all") }}</option>
          <option v-for="diet in DIET_TYPES" :key="diet" :value="diet">
            {{ t(dietTypeLabelKey(diet)) }}
          </option>
        </select>
      </label>

      <label class="flex flex-col gap-1">
        <span class="label-sm text-on-surface-variant">{{ t("reports.filters.mealType") }}</span>
        <select
          v-model="selectedMeal"
          class="border border-surface-variant rounded-lg px-3 py-2 body-md text-on-surface bg-surface focus-visible:outline-2 focus-visible:outline-primary"
          data-test="filter-meal-type"
          @change="onFilterChange"
        >
          <option value="">{{ t("reports.filters.all") }}</option>
          <option v-for="meal in MEAL_TYPES" :key="meal" :value="meal">
            {{ t(mealTypeLabelKey(meal)) }}
          </option>
        </select>
      </label>
    </div>

    <!-- KPIs -->
    <div v-if="data" class="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-7 gap-4 mb-8" data-test="report-kpis">
      <ReportKpiCard :label="t('reports.kpi.mealsLogged')" :value="n(data.summary.meals_logged)" icon="restaurant" />
      <ReportKpiCard :label="t('reports.kpi.residentsWithIntake')" :value="n(data.summary.residents_with_intake)" icon="groups" />
      <ReportKpiCard
        :label="t('reports.kpi.averageAcceptance')"
        :value="percentText(data.summary.average_acceptance_percentage)"
        :tone="isLow(data.summary.average_acceptance_percentage) ? 'attention' : 'default'"
        icon="insights"
      />
      <ReportKpiCard
        :label="t('reports.kpi.refusals')"
        :value="n(data.summary.refusals)"
        :tone="data.summary.refusals > 0 ? 'attention' : 'default'"
        icon="block"
      />
      <ReportKpiCard
        :label="t('reports.kpi.incidents')"
        :value="n(data.summary.incidents)"
        :tone="data.summary.incidents > 0 ? 'critical' : 'default'"
        icon="report"
      />
      <ReportKpiCard :label="t('reports.kpi.hydrationMlTotal')" :value="`${n(data.summary.hydration_ml_total)} ${t('reports.units.milliliters')}`" icon="water_drop" />
      <ReportKpiCard
        :label="t('reports.kpi.residentsBelowHydrationTarget')"
        :value="n(data.summary.residents_below_hydration_target)"
        :tone="data.summary.residents_below_hydration_target > 0 ? 'attention' : 'default'"
        icon="warning"
      />
    </div>

    <!-- Barras por tipo de refeição / dieta -->
    <div v-if="data" class="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
      <section class="bg-surface-container-lowest rounded-2xl border border-surface-variant p-5">
        <h2 class="label-lg text-on-surface m-0 mb-4">{{ t("reports.sections.byMealType") }}</h2>
        <ul class="space-y-3">
          <li v-for="bar in mealBars" :key="bar.key" class="body-md">
            <div class="flex items-center justify-between gap-2">
              <span class="text-on-surface">{{ bar.label }}</span>
              <span class="label-md text-on-surface-variant">
                {{ n(bar.count) }} · {{ percentText(bar.average) }}
              </span>
            </div>
            <div class="mt-1 h-2 rounded-full bg-surface-container-low overflow-hidden">
              <div class="h-full rounded-full bg-primary transition-all" :style="{ width: bar.width }" />
            </div>
          </li>
          <li v-if="mealBars.length === 0" class="body-md text-on-surface-variant">
            {{ t("reports.states.empty") }}
          </li>
        </ul>
      </section>

      <section class="bg-surface-container-lowest rounded-2xl border border-surface-variant p-5">
        <h2 class="label-lg text-on-surface m-0 mb-4">{{ t("reports.sections.byDietType") }}</h2>
        <ul class="space-y-3">
          <li v-for="bar in dietBars" :key="bar.key" class="body-md">
            <div class="flex items-center justify-between gap-2">
              <span class="text-on-surface">{{ bar.label }}</span>
              <span class="label-md text-on-surface-variant">
                {{ n(bar.count) }} · {{ percentText(bar.average) }}
              </span>
            </div>
            <div class="mt-1 h-2 rounded-full bg-surface-container-low overflow-hidden">
              <div class="h-full rounded-full bg-primary transition-all" :style="{ width: bar.width }" />
            </div>
          </li>
          <li v-if="dietBars.length === 0" class="body-md text-on-surface-variant">
            {{ t("reports.states.empty") }}
          </li>
        </ul>
      </section>
    </div>

    <!-- Tabela por residente -->
    <section
      v-if="data"
      ref="tableSection"
      class="bg-surface-container-lowest rounded-2xl border border-surface-variant p-5 scroll-mt-20 md:scroll-mt-0"
    >
      <h2 class="label-lg text-on-surface m-0 mb-4">{{ t("reports.sections.byResident") }}</h2>
      <ReportTable
        :columns="rowColumns"
        :rows="pageRows"
        :row-key="rowKey"
        :empty-message="t('reports.states.empty')"
        :fallback="t('reports.terms.unknownValue')"
        :loading="nutrition.loading"
        :caption="t('reports.nutrition.title')"
      >
        <template #cell-average_acceptance_percentage="{ row }">
          <span
            :class="isLow(row.average_acceptance_percentage as number | null) ? 'text-secondary font-bold' : 'text-on-surface'"
          >
            {{ percentText(row.average_acceptance_percentage as number | null) }}
          </span>
        </template>
        <template #cell-hydration_ml_total="{ row }">
          {{ n(row.hydration_ml_total as number) }} {{ t("reports.units.milliliters") }}
        </template>
        <template #cell-hydration_target_ml="{ row }">
          {{
            row.hydration_target_ml === null || row.hydration_target_ml === undefined
              ? t("reports.terms.unknownValue")
              : `${n(row.hydration_target_ml as number)} ${t("reports.units.milliliters")}`
          }}
        </template>
        <template #cell-hydration_percentage="{ row }">
          <span
            class="inline-flex items-center rounded-full px-2 py-0.5 label-sm"
            :class="isLow(row.hydration_percentage as number | null) ? 'bg-secondary/10 text-secondary' : 'bg-tertiary/10 text-tertiary'"
          >
            {{ percentText(row.hydration_percentage as number | null) }}
          </span>
        </template>
      </ReportTable>

      <ReportPagination
        v-if="hasPagination"
        :page="page"
        :total-pages="totalPages"
        :range-start="rangeStart"
        :range-end="rangeEnd"
        :total="totalRows"
        :loading="nutrition.loading"
        @change="goToPage"
      />
    </section>
  </div>
</template>
