<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from "vue";
import { useRoute, useRouter } from "vue-router";
import { useLocale, useTranslator } from "@/i18n";
import { listResidents } from "@/modules/residentes/api";
import { extractApiErrorLocalized } from "@/shared/errors";
import ReportPeriodFilter from "../components/ReportPeriodFilter.vue";
import ResidentEvolutionIdentification from "../components/ResidentEvolutionIdentification.vue";
import ResidentEvolutionSummaryCards from "../components/ResidentEvolutionSummaryCards.vue";
import { fetchResidentEvolutionOverview, type ResidentEvolutionOverview } from "../api";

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

async function load() {
  const current = ++version;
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
    <header>
      <h1 class="headline-lg text-on-background">{{ t("reports.residentEvolution.title") }}</h1>
      <p class="body-md mt-1 text-on-surface-variant">{{ t("reports.residentEvolution.subtitle") }}</p>
    </header>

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
    <p v-else-if="loading" role="status" class="body-md text-on-surface-variant">{{ t("reports.states.loading") }}</p>
    <div v-else-if="error" role="alert" class="rounded-xl bg-error-container p-4 text-on-error-container">
      {{ error }}
      <button class="min-h-11 font-semibold underline" type="button" @click="load">{{ t("reports.evolution.retry") }}</button>
    </div>
    <template v-else-if="report">
      <ResidentEvolutionIdentification :resident="report.resident" />
      <ResidentEvolutionSummaryCards :summary="report.summary" :timezone="report.period.timezone" />
    </template>
  </div>
</template>
