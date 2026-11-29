<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from "vue";
import { RouterLink, useRoute, useRouter, type LocationQuery, type LocationQueryRaw } from "vue-router";
import { useLocale, useTranslator } from "@/i18n";
import { extractApiErrorLocalized } from "@/shared/errors";
import { facilityDate } from "@/modules/emergency/domain";
import AutocompleteInput from "@/shared/components/AutocompleteInput.vue";
import { getStockUnitLabelKey } from "@/modules/medications/constants";
import {
  STOCK_MOVEMENT_TYPES,
  downloadReportCsv,
  fetchStockMovementMedications,
  fetchStockMovements,
  type StockMovementFilters as Filters,
  type StockMovementMedicationOption as MedicationOption,
  type StockMovementReport,
  type StockMovementRow,
  type StockMovementType,
} from "../api";
import { stockMovementTypeLabelKey } from "../domain";
import ReportExportButton from "../components/ReportExportButton.vue";
import ReportPagination from "../components/ReportPagination.vue";
import ReportPeriodFilter from "../components/ReportPeriodFilter.vue";
import ReportTable, { type ReportColumn } from "../components/ReportTable.vue";

/**
 * Histórico de movimentações de estoque (TASK-733c).
 *
 * A URL é a fonte dos filtros (`from`, `to`, `medication_id`, `type[]`,
 * `page`): a tela lê a query, chama a API e cada mudança de filtro troca a
 * query. Todos os nomes exibidos são os gravados no movimento (TASK-733a),
 * nunca os do cadastro atual.
 */
const { t, te, d, n } = useLocale();
const translator = useTranslator();
const route = useRoute();
const router = useRouter();

const data = ref<StockMovementReport | null>(null);
const loading = ref(false);
const error = ref<string | null>(null);
const exporting = ref(false);
const exportError = ref<string | null>(null);
const selectedMedication = ref<MedicationOption | null>(null);
const medicationQuery = ref("");
/** Fuso do relatório (vem de qualquer resposta; não depende dos filtros). */
const reportTimezone = ref<string>();
/** Dates edited on the filter but not applied: the result is hidden until "Aplicar". */
const pendingDates = ref<{ from: string; to: string } | null>(null);
let version = 0;

const timezone = computed(() => data.value?.period.timezone ?? reportTimezone.value);

// Filters (without the page) of the report on screen. While a request with
// other filters is pending, the previous summary and rows are hidden so they
// are not read as the result of the new filters (as in nursing evolutions).
const shownKey = ref<string | null>(null);
const filterKey = ({ from, to, medication_id, type }: Filters) =>
  JSON.stringify([from ?? null, to ?? null, medication_id ?? null, [...(type ?? [])].sort()]);

// ─── Filtros na URL ──────────────────────────────────────────────────

/** Primeiro dia do mês até hoje, no fuso do relatório (não no do navegador). */
function monthToDate(timeZone: string) {
  const today = facilityDate(new Date(), timeZone);
  return { from: `${today.slice(0, 8)}01`, to: today };
}

function single(value: LocationQuery[string]): string | undefined {
  const item = Array.isArray(value) ? value[0] : value;
  return typeof item === "string" ? item : undefined;
}

function positiveInt(value: LocationQuery[string]): number | undefined {
  const text = single(value);
  return text && /^[1-9]\d*$/.test(text) ? Number(text) : undefined;
}

/** `YYYY-MM-DD` que existe no calendário (`2026-99-99` e `2026-02-30` não). */
function isoDate(value: LocationQuery[string]): string | undefined {
  const text = single(value);
  if (!text || !/^\d{4}-\d{2}-\d{2}$/.test(text)) return undefined;
  const [year, month, day] = text.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day
    ? text
    : undefined;
}

/** Datas ausentes ou inválidas ficam `undefined`: o padrão depende do fuso. */
function parseQuery(query: LocationQuery): Filters {
  const rawTypes = query["type[]"];
  const types = (Array.isArray(rawTypes) ? rawTypes : [rawTypes]).filter(
    (value): value is StockMovementType =>
      typeof value === "string" && (STOCK_MOVEMENT_TYPES as readonly string[]).includes(value),
  );
  return {
    from: isoDate(query.from),
    to: isoDate(query.to),
    medication_id: positiveInt(query.medication_id),
    type: types.length ? [...new Set(types)] : undefined,
    page: positiveInt(query.page),
  };
}

function toQuery(filters: Filters): LocationQueryRaw {
  return {
    from: filters.from,
    to: filters.to,
    medication_id: filters.medication_id ? String(filters.medication_id) : undefined,
    "type[]": filters.type?.length ? filters.type : undefined,
    page: filters.page && filters.page > 1 ? String(filters.page) : undefined,
  };
}

const filters = computed(() => parseQuery(route.query));

function apply(next: Partial<Filters>) {
  void router.replace({ query: toQuery({ ...filters.value, ...next, page: undefined }) });
}

function goToPage(page: number) {
  void router.replace({ query: toQuery({ ...filters.value, page }) });
}

function toggleType(type: StockMovementType) {
  const current = filters.value.type ?? [];
  const next = current.includes(type) ? current.filter((item) => item !== type) : [...current, type];
  apply({ type: next.length ? next : undefined });
}

// ─── Medicamento (opções do próprio histórico) ───────────────────────

function medicationLabel(option: { name: string; dosage: string | null }): string {
  return option.dosage ? `${option.name} ${option.dosage}` : option.name;
}

function searchMedications(search: string): Promise<MedicationOption[]> {
  return fetchStockMovementMedications({ search });
}

function selectMedication(item: unknown) {
  const option = item as MedicationOption;
  selectedMedication.value = option;
  medicationQuery.value = medicationLabel(option);
  apply({ medication_id: option.id });
}

function clearMedication() {
  selectedMedication.value = null;
  medicationQuery.value = "";
  apply({ medication_id: undefined });
}

/**
 * Resolve o rótulo de um `medication_id` vindo da URL pelo ID: ele pode estar
 * fora das 50 opções da busca. Sem movimento na instituição, o ID não volta e
 * o filtro sai da URL. Devolve `false` quando trocou a URL (outro load virá).
 */
async function resolveMedication(id: number, current: number): Promise<boolean> {
  if (selectedMedication.value?.id === id) return true;
  try {
    const [option] = await fetchStockMovementMedications({ ids: [id] });
    if (current !== version) return false;
    if (!option) {
      selectedMedication.value = null;
      medicationQuery.value = "";
      void router.replace({ query: toQuery({ ...filters.value, medication_id: undefined, page: undefined }) });
      return false;
    }
    selectedMedication.value = option;
    medicationQuery.value = medicationLabel(option);
  } catch {
    // Sem o rótulo, o relatório ainda carrega: a API valida o ID.
  }
  return current === version;
}

// ─── Carregamento ────────────────────────────────────────────────────

async function load(next: Filters) {
  const current = ++version;
  loading.value = true;
  error.value = null;
  try {
    if (next.medication_id && !(await resolveMedication(next.medication_id, current))) return;
    if (!next.medication_id) {
      selectedMedication.value = null;
      medicationQuery.value = "";
    }
    const result = await fetchStockMovements(next);
    if (current !== version) return;
    reportTimezone.value = result.period.timezone;
    const { current_page: page, last_page: lastPage, total } = result.pagination;
    if (total > 0 && page > lastPage) {
      // A page past the end (old link, fewer results): go to the last one.
      void router.replace({ query: toQuery({ ...next, page: lastPage }) });
      return;
    }
    data.value = result;
    shownKey.value = filterKey(next);
  } catch (cause) {
    if (current === version) error.value = extractApiErrorLocalized(translator, cause, "reports.states.error");
  } finally {
    if (current === version) loading.value = false;
  }
}

/**
 * Sem datas válidas na URL, o padrão é o mês atual no fuso do relatório. O
 * fuso só vem da API: a primeira consulta (com o período padrão da API) serve
 * para descobri-lo, e a URL recebe as datas, o que carrega o relatório.
 * Uma data explícita e válida da URL é mantida.
 */
async function sync() {
  const next = filters.value;
  if (next.from && next.to) return load(next);

  let timeZone = reportTimezone.value;
  if (!timeZone) {
    const current = ++version;
    loading.value = true;
    error.value = null;
    try {
      timeZone = (await fetchStockMovements({})).period.timezone;
    } catch (cause) {
      if (current === version) {
        error.value = extractApiErrorLocalized(translator, cause, "reports.states.error");
        loading.value = false;
      }
      return;
    }
    if (current !== version) return;
    reportTimezone.value = timeZone;
  }

  const defaults = monthToDate(timeZone);
  void router.replace({ query: toQuery({ ...next, from: next.from ?? defaults.from, to: next.to ?? defaults.to }) });
}

/**
 * "Atualizar" reloads the applied filters (the URL, current page included) to
 * pick up movements recorded since the screen opened. "Aplicar" is only for
 * new dates; pending ones keep the report hidden, so there is nothing to
 * refresh. The same filters keep the summary on screen while it reloads.
 */
function refresh() {
  if (loading.value || pendingDates.value) return;
  void sync();
}

// Leaving the screen also changes the query; only this route's query loads.
watch(
  () => route.query,
  () => {
    if (route.name === "reports-stock-movements") void sync();
  },
  { immediate: true },
);
onBeforeUnmount(() => {
  version++;
});

async function exportCsv() {
  exporting.value = true;
  exportError.value = null;
  try {
    const { page: _page, ...applied } = filters.value;
    await downloadReportCsv("stock-movements", applied as Record<string, string | number | string[] | undefined>);
  } catch (cause) {
    exportError.value = extractApiErrorLocalized(translator, cause, "reports.states.exportError");
  } finally {
    exporting.value = false;
  }
}

// ─── Apresentação ────────────────────────────────────────────────────

const stale = computed(() => loading.value && filterKey(filters.value) !== shownKey.value);
const rows = computed(() => data.value?.rows ?? []);
/** Vazio só pelo resultado do filtro, nunca pelo marco do histórico. */
const empty = computed(() => !!data.value && data.value.pagination.total === 0);

function unitLabel(unit: string | null): string {
  if (!unit) return "";
  const key = getStockUnitLabelKey(unit);
  return te(key) ? t(key) : unit;
}

/** Quantidade da API (`"-2.00"`) formatada pelo locale; `signed` mostra `+`/`−`. */
function quantity(value: string | null, signed = false): string {
  if (value === null) return t("reports.terms.notAvailable");
  return n(Number(value), {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
    ...(signed ? { signDisplay: "exceptZero" as const } : {}),
  });
}

function dateTime(value: string): string {
  return d(new Date(value), {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: timezone.value,
  });
}

function dateOnly(value: string): string {
  return d(new Date(`${value}T12:00:00`), { day: "2-digit", month: "2-digit", year: "numeric" });
}

const historyStart = computed(() => {
  const value = data.value?.history_started_at;
  return value ? dateTime(value) : null;
});

/** Baixa que não cobriu a dose: o pedido é maior que o descontado. */
function uncovered(row: StockMovementRow): boolean {
  return row.type === "dose_deduction" && row.requested_quantity !== null
    && Number(row.requested_quantity) > Math.abs(Number(row.quantity_change));
}

const columns = computed<ReportColumn[]>(() => [
  { key: "created_at", label: t("reports.stockMovements.table.date") },
  { key: "type", label: t("reports.stockMovements.table.type") },
  { key: "medication", label: t("reports.stockMovements.table.medication") },
  { key: "quantity_change", label: t("reports.stockMovements.table.change"), align: "right" },
  { key: "balance", label: t("reports.stockMovements.table.balance"), align: "right" },
  { key: "details", label: t("reports.stockMovements.table.details") },
  { key: "user", label: t("reports.stockMovements.table.author") },
]);

const tableRows = computed(() => rows.value as unknown as Array<Record<string, unknown>>);
const asRow = (row: Record<string, unknown>) => row as unknown as StockMovementRow;
</script>

<template>
  <div class="max-w-7xl mx-auto w-full px-4 py-8 md:px-10 md:py-12 space-y-6" data-test="stock-movement-report">
    <header class="flex flex-col md:flex-row md:items-end justify-between gap-4">
      <div>
        <RouterLink
          :to="{ name: 'reports' }"
          class="inline-flex items-center gap-1 label-md text-primary hover:underline focus-visible:outline-2 focus-visible:outline-primary rounded"
          data-test="back-to-reports"
        >
          <span class="material-symbols-outlined text-lg" aria-hidden="true">arrow_back</span>
          {{ t("reports.actions.backToReports") }}
        </RouterLink>
        <h1 class="headline-lg text-on-background m-0 mt-2" data-test="page-title">
          {{ t("reports.stockMovements.title") }}
        </h1>
        <p class="body-md text-on-surface-variant mt-1 max-w-3xl">{{ t("reports.stockMovements.subtitle") }}</p>
      </div>
      <div class="flex flex-wrap items-center gap-2 shrink-0">
        <button
          type="button"
          class="inline-flex items-center gap-2 border border-surface-variant text-on-surface label-md px-4 py-2.5 rounded-lg hover:bg-surface-container-low transition-all h-12 disabled:opacity-60 disabled:cursor-not-allowed focus-visible:outline-2 focus-visible:outline-primary"
          :disabled="loading || !!pendingDates"
          :aria-label="t('reports.actions.refreshAria')"
          data-test="report-refresh"
          @click="refresh"
        >
          <span class="material-symbols-outlined text-lg" :class="{ 'animate-spin': loading }" aria-hidden="true">refresh</span>
          {{ t("reports.actions.refresh") }}
        </button>
        <ReportExportButton
          :loading="exporting"
          :disabled="loading || !data || !!error || !!pendingDates"
          @export="exportCsv"
        />
      </div>
    </header>

    <p v-if="exportError" role="alert" class="body-sm text-error" data-test="report-export-error">{{ exportError }}</p>

    <!-- Marco do histórico e aviso sobre controlados -->
    <section class="rounded-2xl bg-surface-container-low p-4 space-y-2" data-test="history-start">
      <p class="flex items-start gap-2 body-md text-on-surface">
        <span class="material-symbols-outlined text-primary text-[20px]" aria-hidden="true">history</span>
        <span v-if="historyStart">
          {{ t("reports.stockMovements.historyStart", { date: historyStart }) }}
          {{ t("reports.stockMovements.historyBefore") }}
        </span>
        <span v-else-if="data">{{ t("reports.stockMovements.noHistory") }}</span>
        <span v-else>{{ t("reports.states.loading") }}</span>
      </p>
      <p class="flex items-start gap-2 body-sm text-on-surface-variant" data-test="controlled-notice">
        <span class="material-symbols-outlined text-[18px]" aria-hidden="true">info</span>
        {{ t("reports.stockMovements.controlledNotice") }}
      </p>
    </section>

    <!-- Filtros -->
    <section class="bg-surface-container-lowest rounded-2xl border border-surface-variant p-4 md:p-6 space-y-4">
      <ReportPeriodFilter
        plain
        quick-first
        :from="filters.from ?? ''"
        :to="filters.to ?? ''"
        :time-zone="timezone"
        :quick-disabled="!timezone"
        :max-range-days="365"
        :loading="loading"
        @apply="apply"
        @pending="pendingDates = $event"
      />
      <div class="flex flex-col lg:flex-row lg:items-end gap-4">
        <div class="w-full lg:max-w-md flex items-end gap-2" data-test="medication-picker">
          <div class="flex-1 min-w-0">
            <AutocompleteInput
              v-model="medicationQuery"
              :label="t('reports.stockMovements.filters.medication')"
              :placeholder="t('reports.stockMovements.filters.medicationPlaceholder')"
              :search="searchMedications"
              option-label="name"
              option-key="id"
              :min-chars="2"
              :debounce-ms="250"
              @select="selectMedication"
            >
              <template #item="{ item }">
                <span class="text-sm text-on-surface" :data-test="`medication-option-${(item as MedicationOption).id}`">
                  {{ medicationLabel(item as MedicationOption) }}
                </span>
              </template>
            </AutocompleteInput>
          </div>
          <button
            v-if="filters.medication_id"
            type="button"
            class="min-h-11 px-3 rounded-xl label-md text-primary hover:bg-surface-container-low"
            data-test="medication-clear"
            @click="clearMedication"
          >
            {{ t("reports.stockMovements.filters.allMedications") }}
          </button>
        </div>
        <fieldset class="min-w-0">
          <legend class="label-md text-on-surface-variant mb-1.5">{{ t("reports.stockMovements.filters.type") }}</legend>
          <div class="flex flex-wrap gap-2">
            <label
              v-for="type in STOCK_MOVEMENT_TYPES"
              :key="type"
              class="inline-flex items-center gap-2 px-3 min-h-9 rounded-full border label-sm cursor-pointer transition-colors"
              :class="filters.type?.includes(type)
                ? 'border-primary bg-primary/10 text-primary'
                : 'border-surface-variant text-on-surface-variant hover:bg-surface-container-low'"
            >
              <input
                type="checkbox"
                class="sr-only"
                :checked="filters.type?.includes(type) ?? false"
                :disabled="loading"
                :data-test="`type-filter-${type}`"
                @change="toggleType(type)"
              />
              {{ t(stockMovementTypeLabelKey(type)) }}
            </label>
          </div>
        </fieldset>
      </div>
    </section>

    <!-- Datas alteradas e ainda não aplicadas: nada do período anterior fica na tela -->
    <p
      v-if="pendingDates"
      role="status"
      class="rounded-2xl border border-surface-variant bg-surface-container-lowest p-6 body-md text-on-surface-variant"
      data-test="pending-dates"
    >
      {{ t("reports.stockMovements.pendingDates") }}
    </p>

    <!-- Erro -->
    <div v-else-if="error" role="alert" class="rounded-xl p-4 bg-error-container text-on-error-container body-md space-y-2" data-test="report-error">
      <p>{{ error }}</p>
      <button type="button" class="min-h-11 label-md underline" @click="sync()">
        {{ t("reports.evolution.retry") }}
      </button>
    </div>

    <template v-else-if="data && !stale">
      <!-- Resumo (todo o filtro, não só a página) -->
      <section class="space-y-3" :aria-busy="loading" data-test="movement-summary">
        <div>
          <h2 class="headline-sm text-on-surface m-0">{{ t("reports.stockMovements.summary.title") }}</h2>
          <p class="body-sm text-on-surface-variant mt-1">{{ t("reports.stockMovements.summary.scope") }}</p>
        </div>
        <div class="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <article class="rounded-2xl border border-surface-variant bg-surface-container-lowest p-4" data-test="summary-entries">
            <h3 class="label-lg text-on-surface m-0 mb-2">{{ t("reports.stockMovements.summary.entries") }}</h3>
            <p v-if="!data.summary.entries.length" class="body-sm text-on-surface-variant">
              {{ t("reports.stockMovements.summary.none") }}
            </p>
            <ul v-else class="divide-y divide-surface-variant/60">
              <li
                v-for="group in data.summary.entries"
                :key="`${group.medication_id}-${group.stock_unit}`"
                class="flex items-center justify-between gap-3 py-2"
                :data-test="`entry-total-${group.medication_id}-${group.stock_unit}`"
              >
                <span class="body-md text-on-surface min-w-0">
                  {{ medicationLabel({ name: group.medication_name, dosage: group.medication_dosage }) }}
                  <span class="block body-sm text-on-surface-variant">
                    {{ t("reports.stockMovements.summary.movements", { count: n(group.movements) }, group.movements) }}
                  </span>
                </span>
                <span class="label-lg text-on-surface whitespace-nowrap">
                  {{ quantity(group.total_quantity) }} {{ unitLabel(group.stock_unit) }}
                </span>
              </li>
            </ul>
          </article>
          <article class="rounded-2xl border border-surface-variant bg-surface-container-lowest p-4" data-test="summary-deductions">
            <h3 class="label-lg text-on-surface m-0 mb-2">{{ t("reports.stockMovements.summary.deductions") }}</h3>
            <p v-if="!data.summary.deductions.length" class="body-sm text-on-surface-variant">
              {{ t("reports.stockMovements.summary.none") }}
            </p>
            <ul v-else class="divide-y divide-surface-variant/60">
              <li
                v-for="group in data.summary.deductions"
                :key="`${group.medication_id}-${group.stock_unit}`"
                class="flex items-center justify-between gap-3 py-2"
                :data-test="`deduction-total-${group.medication_id}-${group.stock_unit}`"
              >
                <span class="body-md text-on-surface min-w-0">
                  {{ medicationLabel({ name: group.medication_name, dosage: group.medication_dosage }) }}
                  <span class="block body-sm text-on-surface-variant">
                    {{ t("reports.stockMovements.summary.movements", { count: n(group.movements) }, group.movements) }}
                  </span>
                </span>
                <span class="text-right whitespace-nowrap">
                  <span class="block label-lg text-on-surface">
                    {{ quantity(group.deducted_quantity) }} {{ unitLabel(group.stock_unit) }}
                  </span>
                  <span v-if="Number(group.uncovered_quantity) > 0" class="block body-sm text-error">
                    {{ t("reports.stockMovements.summary.uncovered", { quantity: quantity(group.uncovered_quantity), unit: unitLabel(group.stock_unit) }) }}
                  </span>
                </span>
              </li>
            </ul>
          </article>
        </div>
      </section>

      <!-- Lista -->
      <section class="space-y-3" :aria-busy="loading" data-test="movement-list">
        <h2 class="headline-sm text-on-surface m-0">
          {{ t("reports.stockMovements.listTitle", { count: n(data.pagination.total) }) }}
        </h2>
        <p v-if="empty" class="rounded-2xl border border-surface-variant bg-surface-container-lowest p-6 body-md text-on-surface-variant" data-test="movement-empty">
          {{ t("reports.stockMovements.empty") }}
        </p>
        <ReportTable
          v-else
          :class="{ 'opacity-60': loading }"
          :columns="columns"
          :rows="tableRows"
          :row-key="(row) => asRow(row).id"
          :empty-message="t('reports.stockMovements.empty')"
          :fallback="t('reports.terms.notAvailable')"
          :caption="t('reports.stockMovements.title')"
        >
          <template #cell-created_at="{ row }">{{ dateTime(asRow(row).created_at) }}</template>
          <template #cell-type="{ row }">
            <span
              class="inline-flex px-2 py-0.5 rounded-full label-sm"
              :class="asRow(row).type === 'opening_balance' ? 'bg-surface-container text-on-surface-variant' : 'bg-primary/10 text-primary'"
              :data-test="`movement-type-${asRow(row).id}`"
            >
              {{ t(stockMovementTypeLabelKey(asRow(row).type)) }}
            </span>
          </template>
          <template #cell-medication="{ row }">
            <span :data-test="`movement-medication-${asRow(row).id}`">{{ medicationLabel(asRow(row).medication) }}</span>
          </template>
          <template #cell-quantity_change="{ row }">
            <span :class="Number(asRow(row).quantity_change) < 0 ? 'text-error' : 'text-on-surface'" :data-test="`movement-change-${asRow(row).id}`">
              {{ quantity(asRow(row).quantity_change, true) }} {{ unitLabel(asRow(row).stock_unit) }}
            </span>
          </template>
          <template #cell-balance="{ row }">
            {{ t("reports.stockMovements.balance", { before: quantity(asRow(row).quantity_before), after: quantity(asRow(row).quantity_after) }) }}
          </template>
          <template #cell-details="{ row }">
            <span class="block whitespace-normal min-w-48" :data-test="`movement-details-${asRow(row).id}`">
              <template v-if="asRow(row).type === 'entry' || asRow(row).type === 'initial_entry'">
                {{ t("reports.stockMovements.details.lot", { lot: asRow(row).lot_number ?? t("reports.terms.notAvailable") }) }}
                · {{ t("reports.stockMovements.details.expiration", { date: asRow(row).expiration_date ? dateOnly(asRow(row).expiration_date!) : t("reports.terms.notAvailable") }) }}
                <template v-if="asRow(row).storage_location">
                  · {{ asRow(row).storage_location!.name }}
                </template>
              </template>
              <template v-else-if="asRow(row).type === 'dose_deduction'">
                {{ asRow(row).resident_name ?? t("reports.terms.notAvailable") }}
                <span v-if="uncovered(asRow(row))" class="block text-error">
                  {{ t("reports.stockMovements.details.uncovered", {
                    requested: quantity(asRow(row).requested_quantity),
                    deducted: quantity(String(Math.abs(Number(asRow(row).quantity_change)))),
                    unit: unitLabel(asRow(row).stock_unit),
                  }) }}
                </span>
              </template>
              <template v-else-if="asRow(row).type === 'unit_change'">
                {{ t("reports.stockMovements.details.unitChange", { from: unitLabel(asRow(row).previous_stock_unit), to: unitLabel(asRow(row).stock_unit) }) }}
              </template>
              <template v-else-if="asRow(row).type === 'opening_balance'">
                {{ t("reports.stockMovements.details.openingBalance") }}
              </template>
              <template v-else>{{ t("reports.terms.notAvailable") }}</template>
            </span>
          </template>
          <template #cell-user="{ row }">
            <span :data-test="`movement-user-${asRow(row).id}`">
              {{ asRow(row).user?.name ?? t("reports.stockMovements.system") }}
            </span>
          </template>
        </ReportTable>
      </section>

      <ReportPagination
        v-if="data.pagination.total > 0"
        :page="data.pagination.current_page"
        :total-pages="data.pagination.last_page"
        :total="data.pagination.total"
        :range-start="Math.min((data.pagination.current_page - 1) * data.pagination.per_page + 1, data.pagination.total)"
        :range-end="Math.min(data.pagination.current_page * data.pagination.per_page, data.pagination.total)"
        :loading="loading"
        @change="goToPage"
      />
    </template>

    <p v-else-if="loading" class="body-md text-on-surface-variant" data-test="report-loading">{{ t("reports.states.loading") }}</p>
  </div>
</template>
