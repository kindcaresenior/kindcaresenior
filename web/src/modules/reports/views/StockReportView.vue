<script setup lang="ts">
import { computed, onMounted, ref, watch } from "vue";
import { RouterLink } from "vue-router";

import { useReportsStore } from "../store";
import { useLocale } from "@/i18n";
import { parseDate } from "@/shared/utils";
import { stockLevelLabelKey, stockLevelClasses } from "../domain";
import ReportPeriodFilter from "../components/ReportPeriodFilter.vue";
import ReportKpiCard from "../components/ReportKpiCard.vue";
import ReportTable, { type ReportColumn } from "../components/ReportTable.vue";
import ReportExportButton from "../components/ReportExportButton.vue";

/**
 * Posição de estoque (TASK-312).
 *
 * O backend trata como snapshot: `from`/`to` não filtram linhas, só
 * validam/nomeiam o CSV. Os filtros abaixo são os que realmente reduzem a
 * tabela (`below_minimum`, `controlled`, `expiring_in_days`, `search`).
 */
const store = useReportsStore();
const stock = store.stock;
const { t, d, n } = useLocale();

const data = computed(() => stock.data);
const filters = computed(() => stock.filters);

/** Rascunho local: só aplica na API ao confirmar, para não refazer a busca a cada tecla. */
const searchDraft = ref(filters.value.search ?? "");
const expiringDraft = ref<string>(
  filters.value.expiring_in_days ? String(filters.value.expiring_in_days) : "",
);

const belowMinimum = computed<boolean>({
  get: () => filters.value.below_minimum ?? false,
  set: (value) => stock.patchFilters({ below_minimum: value }),
});

const controlled = computed<boolean>({
  get: () => filters.value.controlled ?? false,
  set: (value) => stock.patchFilters({ controlled: value }),
});

function applyTextFilters() {
  const expiring = Number(expiringDraft.value);
  stock.patchFilters({
    search: searchDraft.value.trim(),
    expiring_in_days:
      expiringDraft.value !== "" && Number.isFinite(expiring) && expiring > 0
        ? expiring
        : undefined,
  });
  stock.load();
}

function resetFilters() {
  searchDraft.value = "";
  expiringDraft.value = "";
  stock.resetFilters();
  stock.load();
}

function onPeriodApply(period: { from: string; to: string }) {
  stock.patchFilters(period);
  stock.load();
}

function exportCsv() {
  stock.exportCsv().catch(() => {
    /* o erro já está no store e é exibido abaixo */
  });
}

// ─── Paginação ───────────────────────────────────────────────────────

/**
 * A API devolve o snapshot inteiro (não há paginação no backend), então a
 * paginação é local — mesmo padrão de `UserListView`. O estoque do seed já passa
 * de 50 itens e a tabela tem 12 colunas: sem paginação a tela fica impraticável,
 * principalmente em mobile.
 */
const PAGE_SIZE = 10;

const page = ref(1);
const tableSection = ref<HTMLElement | null>(null);

const allRows = computed(
  () => (data.value?.rows ?? []) as unknown as Array<Record<string, unknown>>,
);
const totalRows = computed(() => allRows.value.length);
const totalPages = computed(() =>
  Math.max(1, Math.ceil(totalRows.value / PAGE_SIZE)),
);

const pageRows = computed(() => {
  const start = (page.value - 1) * PAGE_SIZE;
  return allRows.value.slice(start, start + PAGE_SIZE);
});

const rangeStart = computed(() =>
  totalRows.value === 0 ? 0 : (page.value - 1) * PAGE_SIZE + 1,
);
const rangeEnd = computed(() =>
  Math.min(page.value * PAGE_SIZE, totalRows.value),
);

// Qualquer filtro aplicado invalida a página atual (o conjunto de linhas muda).
// `patchFilters`/`resetFilters` trocam a identidade do objeto, então um watch
// raso cobre período, busca, checkboxes e "Limpar filtros" de uma vez.
watch(filters, () => {
  page.value = 1;
});

// Se a lista encolher (ex.: filtro mais restritivo), não deixa a página órfã.
watch(totalPages, (value) => {
  if (page.value > value) page.value = value;
});

function goToPage(next: number) {
  if (next < 1 || next > totalPages.value || next === page.value) return;

  page.value = next;

  // Em mobile a paginação fica no fim de uma lista longa: sem isso o usuário
  // troca de página e continua vendo o rodapé.
  const section = tableSection.value;
  if (section && typeof section.scrollIntoView === "function") {
    section.scrollIntoView({ behavior: "smooth", block: "start" });
  }
}

// ─── Tabela ──────────────────────────────────────────────────────────

/**
 * `key` é o campo da API; `labelKey` é a chave do catálogo. São coisas
 * diferentes de propósito: o catálogo usa nomes curtos (`stock`, `level`)
 * para o rótulo, não o nome da coluna no JSON.
 */
const COLUMNS: Array<{ key: string; labelKey: string; numeric?: boolean }> = [
  { key: "name", labelKey: "reports.stock.table.name" },
  { key: "active_ingredient", labelKey: "reports.stock.table.activeIngredient" },
  { key: "form", labelKey: "reports.stock.table.form" },
  { key: "stock_quantity", labelKey: "reports.stock.table.stock", numeric: true },
  {
    key: "minimum_stock_threshold",
    labelKey: "reports.stock.table.minimum",
    numeric: true,
  },
  { key: "stock_level", labelKey: "reports.stock.table.level" },
  { key: "lot_number", labelKey: "reports.stock.table.lot" },
  { key: "expiration_date", labelKey: "reports.stock.table.expiration" },
  { key: "days_to_expire", labelKey: "reports.stock.table.daysToExpire", numeric: true },
  { key: "controlled", labelKey: "reports.stock.table.controlled" },
  { key: "prescription_type", labelKey: "reports.stock.table.prescriptionType" },
  { key: "status", labelKey: "reports.stock.table.status" },
];

const columns = computed<ReportColumn[]>(() =>
  COLUMNS.map((col) => ({
    key: col.key,
    label: t(col.labelKey),
    align: col.numeric ? ("right" as const) : ("left" as const),
  })),
);

function rowKey(row: Record<string, unknown>, index: number): string | number {
  return (row.medication_id as number) ?? index;
}

/** `d()` sem chave de formato: a instância não declara `datetimeFormats`. */
function formatDate(value: unknown): string {
  const date = typeof value === "string" ? parseDate(value) : null;
  return date ? d(date) : t("reports.terms.unknownValue");
}

/** Dias a vencer: negativo já significa vencido (o sinal é preservado). */
function daysToExpireText(value: unknown): string {
  if (value === null || value === undefined) return t("reports.terms.unknownValue");
  return n(Number(value));
}

function daysTone(value: unknown): string {
  if (value === null || value === undefined) return "text-on-surface-variant";
  const days = Number(value);
  if (days < 0) return "text-error font-bold";
  if (days <= 30) return "text-secondary font-bold";
  return "text-on-surface";
}

onMounted(() => {
  stock.load();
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
        {{ t("reports.stock.title") }}
      </h1>
      <p class="body-md text-on-surface-variant mt-1">
        {{ t("reports.stock.subtitle") }}
      </p>
    </div>

    <div
      v-if="stock.error"
      class="rounded-xl p-4 bg-error-container text-on-error-container body-md mb-6"
      role="alert"
      data-test="report-error"
    >
      {{ stock.error }}
    </div>

    <div
      v-if="stock.exportError"
      class="rounded-xl p-4 bg-error-container text-on-error-container body-md mb-6"
      role="alert"
      data-test="report-export-error"
    >
      {{ stock.exportError }}
    </div>

    <div class="flex flex-wrap items-end justify-between gap-4 mb-6">
      <ReportPeriodFilter
        :from="filters.from ?? ''"
        :to="filters.to ?? ''"
        :loading="stock.loading"
        @apply="onPeriodApply"
      />
      <ReportExportButton
        :loading="stock.exporting"
        :disabled="stock.loading || !data"
        @export="exportCsv"
      />
    </div>

    <!-- Filtros específicos -->
    <div
      class="bg-surface-container-lowest rounded-2xl border border-surface-variant p-4 mb-6 flex flex-wrap items-end gap-4"
      data-test="report-filters"
    >
      <label class="flex flex-col gap-1 w-full sm:w-72">
        <span class="label-sm text-on-surface-variant">{{ t("reports.filters.search") }}</span>
        <input
          v-model="searchDraft"
          type="search"
          class="border border-surface-variant rounded-lg px-3 py-2 body-md text-on-surface bg-surface w-full focus-visible:outline-2 focus-visible:outline-primary"
          data-test="filter-search"
          @keyup.enter="applyTextFilters"
        />
      </label>

      <label class="flex flex-col gap-1">
        <span class="label-sm text-on-surface-variant">{{ t("reports.filters.expiringInDays") }}</span>
        <input
          v-model="expiringDraft"
          type="number"
          min="1"
          max="365"
          class="border border-surface-variant rounded-lg px-3 py-2 body-md text-on-surface bg-surface w-32 focus-visible:outline-2 focus-visible:outline-primary"
          data-test="filter-expiring"
        />
      </label>

      <label class="inline-flex items-center gap-2 body-md text-on-surface cursor-pointer">
        <input
          v-model="belowMinimum"
          type="checkbox"
          class="accent-primary size-4"
          data-test="filter-below-minimum"
          @change="stock.load()"
        />
        {{ t("reports.filters.belowMinimum") }}
      </label>

      <label class="inline-flex items-center gap-2 body-md text-on-surface cursor-pointer">
        <input
          v-model="controlled"
          type="checkbox"
          class="accent-primary size-4"
          data-test="filter-controlled"
          @change="stock.load()"
        />
        {{ t("reports.filters.controlled") }}
      </label>

      <div class="flex items-center gap-2 ml-auto">
        <button
          type="button"
          class="inline-flex items-center gap-2 bg-primary text-on-primary label-md px-4 py-2 rounded-lg hover:bg-primary-container transition-all"
          data-test="filter-apply"
          @click="applyTextFilters"
        >
          <span class="material-symbols-outlined text-lg">filter_alt</span>
          {{ t("reports.actions.apply") }}
        </button>
        <button
          type="button"
          class="inline-flex items-center gap-2 border border-surface-variant text-on-surface-variant label-md px-4 py-2 rounded-lg hover:bg-surface-container-low transition-all"
          data-test="filter-reset"
          @click="resetFilters"
        >
          {{ t("reports.actions.reset") }}
        </button>
      </div>
    </div>

    <!-- KPIs -->
    <div v-if="data" class="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-7 gap-4 mb-8" data-test="report-kpis">
      <ReportKpiCard :label="t('reports.kpi.totalItems')" :value="n(data.summary.total_items)" icon="inventory_2" />
      <ReportKpiCard :label="t('reports.kpi.activeItems')" :value="n(data.summary.active_items)" icon="check" />
      <ReportKpiCard
        :label="t('reports.kpi.belowMinimum')"
        :value="n(data.summary.below_minimum)"
        :tone="data.summary.below_minimum > 0 ? 'attention' : 'default'"
        icon="low_priority"
      />
      <ReportKpiCard
        :label="t('reports.kpi.outOfStock')"
        :value="n(data.summary.out_of_stock)"
        :tone="data.summary.out_of_stock > 0 ? 'critical' : 'default'"
        icon="remove_shopping_cart"
      />
      <ReportKpiCard
        :label="t('reports.kpi.expiringIn90Days')"
        :value="n(data.summary.expiring_in_90_days)"
        :tone="data.summary.expiring_in_90_days > 0 ? 'attention' : 'default'"
        icon="hourglass_bottom"
      />
      <ReportKpiCard
        :label="t('reports.kpi.expired')"
        :value="n(data.summary.expired)"
        :tone="data.summary.expired > 0 ? 'critical' : 'default'"
        icon="event_busy"
      />
      <ReportKpiCard :label="t('reports.kpi.controlled')" :value="n(data.summary.controlled)" icon="lock" />
    </div>

    <!-- Tabela -->
    <section
      v-if="data"
      ref="tableSection"
      class="bg-surface-container-lowest rounded-2xl border border-surface-variant p-5 scroll-mt-20 md:scroll-mt-0"
    >
      <h2 class="label-lg text-on-surface m-0 mb-4">{{ t("reports.sections.rows") }}</h2>
      <ReportTable
        :columns="columns"
        :rows="pageRows"
        :row-key="rowKey"
        :empty-message="t('reports.states.empty')"
        :fallback="t('reports.terms.unknownValue')"
        :loading="stock.loading"
        :caption="t('reports.stock.title')"
      >
        <template #cell-stock_quantity="{ row }">
          {{ n(row.stock_quantity as number) }}
        </template>
        <template #cell-minimum_stock_threshold="{ row }">
          {{ n(row.minimum_stock_threshold as number) }}
        </template>
        <template #cell-stock_level="{ row }">
          <span
            class="inline-flex items-center rounded-full px-2 py-0.5 label-sm"
            :class="stockLevelClasses(row.stock_level as 'out' | 'low' | 'regular')"
            :data-test="`stock-level-${row.medication_id}`"
          >
            {{ t(stockLevelLabelKey(row.stock_level as "out" | "low" | "regular")) }}
          </span>
        </template>
        <template #cell-expiration_date="{ row }">
          {{ formatDate(row.expiration_date) }}
        </template>
        <template #cell-days_to_expire="{ row }">
          <span :class="daysTone(row.days_to_expire)">
            {{ daysToExpireText(row.days_to_expire) }}
          </span>
        </template>
        <template #cell-controlled="{ row }">
          <span class="material-symbols-outlined text-lg" :class="row.controlled ? 'text-secondary' : 'text-on-surface-variant/40'">
            {{ row.controlled ? "lock" : "lock_open" }}
          </span>
        </template>
        <template #cell-status="{ row }">
          <!-- `MedicationStatus` pertence ao módulo de medicações: reusa a chave
               em vez de duplicar o rótulo do enum. -->
          {{ row.status ? t(`medications.medicationStatus.${row.status}`) : t("reports.terms.unknownValue") }}
        </template>
      </ReportTable>

      <!-- Paginação local (o backend devolve o snapshot inteiro) -->
      <div
        v-if="totalRows > PAGE_SIZE"
        class="mt-4 flex flex-wrap items-center justify-between gap-3"
        data-test="report-pagination"
      >
        <p class="body-sm text-on-surface-variant m-0" data-test="pagination-info">
          {{
            t("reports.pagination.summary", {
              start: rangeStart,
              end: rangeEnd,
              total: totalRows,
            })
          }}
        </p>
        <div class="flex items-center gap-2">
          <button
            type="button"
            class="inline-flex items-center justify-center w-10 h-10 rounded-lg border border-surface-variant text-on-surface-variant hover:bg-surface-container-low disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
            data-test="prev-page"
            :aria-label="t('reports.pagination.previous')"
            :disabled="page <= 1 || stock.loading"
            @click="goToPage(page - 1)"
          >
            <span class="material-symbols-outlined" aria-hidden="true">chevron_left</span>
          </button>
          <span class="label-sm text-on-surface-variant" data-test="pagination-page">
            {{ t("reports.pagination.page", { page, total: totalPages }) }}
          </span>
          <button
            type="button"
            class="inline-flex items-center justify-center w-10 h-10 rounded-lg border border-surface-variant text-on-surface-variant hover:bg-surface-container-low disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
            data-test="next-page"
            :aria-label="t('reports.pagination.next')"
            :disabled="page >= totalPages || stock.loading"
            @click="goToPage(page + 1)"
          >
            <span class="material-symbols-outlined" aria-hidden="true">chevron_right</span>
          </button>
        </div>
      </div>

      <p
        v-if="data"
        class="body-sm text-on-surface-variant mt-4"
        data-test="report-generated-at"
      >
        {{ t("reports.period.generatedAt") }}:
        {{ data.generated_at ? formatDate(data.generated_at) : t("reports.terms.unknownValue") }}
        — {{ t("reports.period.snapshot") }}
      </p>
    </section>
  </div>
</template>
