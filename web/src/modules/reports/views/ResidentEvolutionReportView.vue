<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from "vue";
import { useRoute, useRouter } from "vue-router";
import { useLocale, useTranslator } from "@/i18n";
import { listResidents } from "@/modules/residentes/api";
import { extractApiErrorLocalized } from "@/shared/errors";
import ReportExportButton from "../components/ReportExportButton.vue";
import ReportPeriodFilter from "../components/ReportPeriodFilter.vue";
import ResidentEvolutionHistory from "../components/ResidentEvolutionHistory.vue";
import ResidentEvolutionMedication from "../components/ResidentEvolutionMedication.vue";
import ResidentEvolutionIdentification from "../components/ResidentEvolutionIdentification.vue";
import ResidentEvolutionSummaryCards from "../components/ResidentEvolutionSummaryCards.vue";
import VitalSignsChart from "../components/charts/VitalSignsChart.vue";
import WeightChart from "../components/charts/WeightChart.vue";
import HydrationChart from "../components/charts/HydrationChart.vue";
import MealsChart from "../components/charts/MealsChart.vue";
import {
  downloadReportCsv,
  fetchResidentEvolutionCharts,
  fetchResidentEvolutionOverview,
  type ResidentEvolutionCharts,
  type ResidentEvolutionOverview,
  type ResidentEvolutionFilters,
} from "../api";

const { t } = useLocale();
const translator = useTranslator();
const route = useRoute();
const router = useRouter();

// The resident lives in the URL so the report can be shared and opened from
// the resident record.
const residentId = computed(() => {
  const value = route.query.resident_id;
  return typeof value === "string" && /^\d+$/.test(value) ? Number(value) : 0;
});

const report = ref<ResidentEvolutionOverview | null>(null);
const timezone = ref<string>();
const from = ref("");
const to = ref("");
const loading = ref(false);
const error = ref<string | null>(null);
let version = 0;

// Os gráficos vêm de outro endpoint e têm estado próprio: uma falha não pode
// esconder a outra metade do relatório.
const charts = ref<ResidentEvolutionCharts | null>(null);
const chartsLoading = ref(false);
const chartsError = ref<string | null>(null);

const exporting = ref(false);
const exportError = ref<string | null>(null);
const canExport = computed(() =>
  Boolean(residentId.value && report.value?.resident.id === residentId.value &&
    !loading.value && !chartsLoading.value && !error.value && !chartsError.value),
);

async function exportCsv() {
  if (!canExport.value || exporting.value || !report.value) return;

  const current = version;
  const { from, to } = report.value.period;
  exporting.value = true;
  exportError.value = null;
  try {
    await downloadReportCsv("resident-evolution", { resident_id: residentId.value, from, to });
  } catch (cause) {
    if (current === version) {
      exportError.value = extractApiErrorLocalized(translator, cause, "reports.states.exportError");
    }
  } finally {
    exporting.value = false;
  }
}

// Use the effective period returned by the API on the initial load. When
// both existing sections fail, the remaining requests can use API defaults.
const sectionFilters = computed<ResidentEvolutionFilters | null>(() => {
  if (!residentId.value || ((!from.value || !to.value) && (loading.value || chartsLoading.value))) {
    return null;
  }
  return {
    resident_id: residentId.value,
    from: from.value || undefined,
    to: to.value || undefined,
  };
});

async function loadCharts(current: number) {
  charts.value = null;
  chartsError.value = null;
  chartsLoading.value = Boolean(residentId.value);
  if (!residentId.value) return;
  try {
    const result = await fetchResidentEvolutionCharts({
      resident_id: residentId.value,
      from: from.value || undefined,
      to: to.value || undefined,
    });
    if (current !== version) return;
    charts.value = result;
    if (!report.value) {
      timezone.value = result.period.timezone;
      from.value = result.period.from;
      to.value = result.period.to;
    }
  } catch (cause) {
    if (current === version) {
      chartsError.value = extractApiErrorLocalized(translator, cause, "reports.states.error");
    }
  } finally {
    if (current === version) chartsLoading.value = false;
  }
}

function reloadCharts() {
  void loadCharts(version);
}

async function loadOverview(current: number) {
  // The previous result is hidden while another resident or period loads.
  report.value = null;
  error.value = null;
  loading.value = Boolean(residentId.value);
  if (!residentId.value) return;
  try {
    const result = await fetchResidentEvolutionOverview({
      resident_id: residentId.value,
      from: from.value || undefined,
      to: to.value || undefined,
    });
    if (current !== version) return;
    report.value = result;
    timezone.value = result.period.timezone;
    from.value = result.period.from;
    to.value = result.period.to;
  } catch (cause) {
    if (current === version) error.value = extractApiErrorLocalized(translator, cause, "reports.states.error");
  } finally {
    if (current === version) loading.value = false;
  }
}

function load() {
  const current = ++version;
  exportError.value = null;
  void loadOverview(current);
  void loadCharts(current);
}

function reloadOverview() {
  void loadOverview(version);
}

/** O pico vem do `/overview`; o gráfico só precisa saber onde marcá-lo. */
const peak = computed(() => {
  const overview = report.value;
  const chartPeriod = charts.value?.period;
  if (!overview || !chartPeriod) return null;
  const { from, to, timezone } = overview.period;
  if (from !== chartPeriod.from || to !== chartPeriod.to || timezone !== chartPeriod.timezone) return null;
  return overview.summary.blood_pressure?.peak ?? null;
});

function applyPeriod(period: { from: string; to: string }) {
  from.value = period.from;
  to.value = period.to;
  void load();
}

// ─── Resident picker ─────────────────────────────────────────────────
const residents = ref<{ id: number; name: string }[]>([]);
const search = ref("");
const searchError = ref(false);
const page = ref(1);
const lastPage = ref(1);
let searchVersion = 0;
let searchTimer: ReturnType<typeof setTimeout> | undefined;

async function findResidents(next = 1) {
  const current = ++searchVersion;
  searchError.value = false;
  try {
    const result = await listResidents(next, { search: search.value });
    if (current !== searchVersion) return;
    residents.value = next === 1 ? result.data : [...residents.value, ...result.data];
    page.value = next;
    lastPage.value = result.last_page;
  } catch {
    if (current === searchVersion) searchError.value = true;
  }
}

function searchResidents() {
  ++searchVersion;
  clearTimeout(searchTimer);
  searchTimer = setTimeout(() => void findResidents(), 250);
}

// Keeps the open resident in the list even when the search hides it.
const selectedOutsideList = computed(() =>
  report.value && !residents.value.some((item) => item.id === residentId.value) ? report.value.resident : null,
);

function selectResident(event: Event) {
  const id = Number((event.target as HTMLSelectElement).value);
  void router.push({ query: { ...route.query, resident_id: id ? String(id) : undefined } });
}

watch(residentId, () => void load(), { immediate: true });
onMounted(() => void findResidents());
onBeforeUnmount(() => {
  ++version;
  ++searchVersion;
  clearTimeout(searchTimer);
});

const fieldClass = "body-md min-h-11 w-full rounded-xl bg-surface-container-low px-3 text-on-surface focus-visible:outline-2 focus-visible:outline-primary";
</script>

<template>
  <div class="mx-auto w-full max-w-7xl space-y-4 px-4 pb-6 pt-4 md:space-y-6 md:px-8 md:py-8" data-test="resident-evolution-report">
    <header class="flex flex-col items-start justify-between gap-3 sm:flex-row sm:items-end">
      <div>
        <h1 class="headline-lg text-on-background">{{ t("reports.residentEvolution.title") }}</h1>
        <p class="body-md mt-1 text-on-surface-variant">{{ t("reports.residentEvolution.subtitle") }}</p>
      </div>
      <ReportExportButton class="shrink-0" :disabled="!canExport" :loading="exporting" @export="exportCsv" />
    </header>
    <p v-if="exportError" role="alert" class="body-sm text-error">{{ exportError }}</p>

    <section class="flex flex-col gap-4 rounded-xl bg-surface p-4 shadow-sm lg:flex-row lg:items-end">
      <div class="w-full space-y-2 lg:max-w-md lg:flex-1">
        <label for="resident-search" class="label-md block text-on-surface-variant">{{ t("reports.residentEvolution.search") }}</label>
        <input
          id="resident-search"
          v-model="search"
          type="search"
          :placeholder="t('reports.evolution.searchPlaceholder')"
          :class="fieldClass"
          data-test="resident-search"
          @input="searchResidents"
        />
        <select
          :value="residentId"
          :class="fieldClass"
          :aria-label="t('reports.residentEvolution.select')"
          data-test="resident-select"
          @change="selectResident"
        >
          <option :value="0">{{ t("reports.residentEvolution.select") }}</option>
          <option v-if="selectedOutsideList" :value="selectedOutsideList.id">{{ selectedOutsideList.name }}</option>
          <option v-for="resident in residents" :key="resident.id" :value="resident.id">{{ resident.name }}</option>
        </select>
        <button v-if="page < lastPage" type="button" class="label-md min-h-11 font-semibold text-primary" @click="findResidents(page + 1)">
          {{ t("reports.evolution.more") }}
        </button>
        <p v-if="searchError" role="alert" class="body-sm text-error">
          {{ t("reports.evolution.searchError") }}
          <button type="button" class="min-h-11 font-semibold underline" @click="findResidents()">{{ t("reports.evolution.retry") }}</button>
        </p>
      </div>
      <ReportPeriodFilter
        v-if="residentId"
        plain
        quick-first
        :from="from"
        :to="to"
        :loading="loading"
        :time-zone="timezone"
        :quick-disabled="!timezone"
        @apply="applyPeriod"
      />
    </section>

    <p v-if="!residentId" class="body-md text-on-surface-variant" data-test="resident-evolution-choose">
      {{ t("reports.residentEvolution.choose") }}
    </p>
    <template v-else>
      <p v-if="loading" role="status" class="body-md text-on-surface-variant">{{ t("reports.states.loading") }}</p>
      <div v-else-if="error" role="alert" class="rounded-xl bg-error-container p-4 text-on-error-container">
        {{ error }}
        <button class="min-h-11 font-semibold underline" type="button" @click="reloadOverview">{{ t("reports.evolution.retry") }}</button>
      </div>
      <template v-else-if="report">
        <ResidentEvolutionIdentification :resident="report.resident" />
        <ResidentEvolutionSummaryCards :summary="report.summary" :timezone="report.period.timezone" />
      </template>

      <!-- Charts load on their own; a single loading notice while both are pending.
           A bare <template> would render as a native, invisible element. -->
      <p v-if="chartsLoading && !loading" role="status" class="body-md text-on-surface-variant">
        {{ t("reports.states.loading") }}
      </p>
      <div
        v-else-if="chartsError"
        role="alert"
        class="rounded-xl bg-error-container p-4 text-on-error-container"
        data-test="charts-error"
      >
        {{ chartsError }}
        <button class="min-h-11 font-semibold underline" type="button" @click="reloadCharts">
          {{ t("reports.evolution.retry") }}
        </button>
      </div>
      <div
        v-else-if="charts"
        class="grid grid-cols-1 gap-4 lg:grid-cols-2"
        data-test="resident-evolution-charts"
      >
        <VitalSignsChart :points="charts.vital_signs" :period="charts.period" :peak="peak" />
        <WeightChart :points="charts.weight" :period="charts.period" />
        <HydrationChart :hydration="charts.hydration" :period="charts.period" />
        <MealsChart :meals="charts.meals" :period="charts.period" />
      </div>

      <ResidentEvolutionMedication :filters="sectionFilters" />
      <ResidentEvolutionHistory :filters="sectionFilters" />
    </template>
  </div>
</template>
