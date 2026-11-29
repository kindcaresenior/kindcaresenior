<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from "vue";
import { useRoute, useRouter } from "vue-router";
import { useLocale, useTranslator } from "@/i18n";
import { listResidents, type Resident } from "@/modules/residentes/api";
import AutocompleteInput from "@/shared/components/AutocompleteInput.vue";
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
// Name search with small resident cards, as in "Criar Agendamento".
const residentQuery = ref("");

async function searchResidents(query: string): Promise<Resident[]> {
  const result = await listResidents(1, { search: query });
  return result.data;
}

function selectResident(item: unknown) {
  const resident = item as Resident;
  void router.push({ query: { ...route.query, resident_id: String(resident.id) } });
}

function initials(name: string): string {
  return name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase();
}

// The open resident's name fills the field (also when it comes from the URL).
watch(() => report.value?.resident.name, (name) => {
  if (name) residentQuery.value = name;
});

watch(residentId, () => void load(), { immediate: true });
onBeforeUnmount(() => {
  ++version;
});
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
      <div class="w-full lg:max-w-md lg:flex-1" data-test="resident-picker">
        <AutocompleteInput
          v-model="residentQuery"
          :label="t('reports.residentEvolution.search')"
          :placeholder="t('reports.evolution.searchPlaceholder')"
          :search="searchResidents"
          option-label="name"
          option-key="id"
          :min-chars="2"
          :debounce-ms="250"
          @select="selectResident"
        >
          <template #item="{ item }">
            <div class="flex w-full items-center gap-3" :data-test="`resident-option-${(item as Resident).id}`">
              <span class="flex size-8 shrink-0 items-center justify-center rounded-full bg-surface-container-high text-xs font-bold text-on-surface-variant" aria-hidden="true">
                {{ initials((item as Resident).name) }}
              </span>
              <span class="flex min-w-0 flex-col">
                <span class="truncate text-sm font-semibold leading-tight text-on-surface">{{ (item as Resident).name }}</span>
                <span v-if="(item as Resident).room" class="text-xs text-on-surface-variant">
                  {{ t("reports.residentEvolution.room", { room: (item as Resident).room }) }}
                </span>
              </span>
            </div>
          </template>
        </AutocompleteInput>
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
        :max-range-days="89"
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
