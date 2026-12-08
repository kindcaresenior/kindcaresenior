<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from "vue";
import { RouterLink, useRoute, useRouter } from "vue-router";
import { useLocale, useTranslator } from "@/i18n";
import { extractApiErrorLocalized, type ApiErrorLike } from "@/shared/errors";
import { SHIFT_OPTION_LABEL_KEYS } from "@/modules/nursing-notes/domain/labels";
import {
  downloadReportCsv,
  fetchNursingEvolutionFacilities,
  fetchNursingEvolutionResidents,
  fetchNursingEvolutions,
  type NursingEvolutionFacilityOption,
  type NursingEvolutionFilters as Filters,
  type NursingEvolutionReport,
} from "../api";
import NursingEvolutionRow from "../components/NursingEvolutionRow.vue";
import ReportPeriodFilter from "../components/ReportPeriodFilter.vue";
import ReportPagination from "../components/ReportPagination.vue";

const { t, d, n } = useLocale();
const translator = useTranslator();
const route = useRoute();
const router = useRouter();
const data = ref<NursingEvolutionReport | null>(null);
// The system time zone does not depend on the filters, so any successful
// response sets it. The period filter works out "today" in it on each click.
const reportTimezone = ref<string | null>(null);
const filters = ref<Filters>({});
let lastRequest: Filters = {};
// Filters (without the page) of the report on screen. While a request with
// other filters is pending, the previous totals and records are hidden so
// they are not read as the result of the new filters.
const shownKey = ref<string | null>(null);
const filterKey = ({ facility_id, from, to, resident_id, shift }: Filters) =>
  JSON.stringify([facility_id ?? null, from ?? null, to ?? null, resident_id ?? null, shift ?? null]);
const selectedResident = ref<{ id: number; name: string } | null>(null);
// Starts loading: nothing is queried before the facility list arrives.
const loading = ref(true);
const error = ref<string | null>(null);
const exportError = ref<string | null>(null);
const exporting = ref(false);
const expanded = ref<number | null>(null);
const search = ref("");
const residents = ref<Array<{ id: number; name: string }>>([]);
const residentError = ref<string | null>(null);
// Facilities the user may select (TASK-768b): their own and, with the
// closed facility history access, the closed ones.
const facilities = ref<NursingEvolutionFacilityOption[]>([]);
const facilitiesLoaded = ref(false);
const facilitiesError = ref<string | null>(null);
const facilityId = ref<number | null>(null);
const selectedFacility = computed(
  () => facilities.value.find((item) => item.id === facilityId.value) ?? null
);
// Only the user's own operational facility is a working place: another one,
// or a closed own facility (a leftover link), is read only, without the
// write action and the record link.
const isOwnFacility = computed(
  () => selectedFacility.value?.is_own === true && !selectedFacility.value.closed
);
// Until the list arrives the header stays as it always was.
const canWrite = computed(() => !facilitiesLoaded.value || isOwnFacility.value);
// Also shown whenever nothing is selected (e.g. after a 422 on facility_id),
// so the screen never asks for a choice it does not offer.
const showFacilitySelector = computed(
  () =>
    facilitiesLoaded.value &&
    (facilities.value.length > 1 ||
      !facilities.value.some((item) => item.is_own) ||
      facilityId.value === null)
);
const needsFacility = computed(
  () => facilitiesLoaded.value && !facilitiesError.value && facilityId.value === null
);
let reportVersion = 0;
let residentVersion = 0;
let exportVersion = 0;
let searchTimer: ReturnType<typeof setTimeout> | undefined;

const statusOf = (e: unknown) => (e as ApiErrorLike | undefined)?.response?.status;
// A 422 on facility_id means there is no facility to fall back on: the
// screen asks for a choice instead of showing the validation message.
function missingFacility(e: unknown): boolean {
  const response = (e as ApiErrorLike | undefined)?.response;
  const errors = response?.data?.errors;
  return response?.status === 422 && !!errors && !Array.isArray(errors) && "facility_id" in errors;
}
const accessError = (e: unknown, fallbackKey: string) =>
  statusOf(e) === 403 ? t("errors.api.unauthorized") : extractApiErrorLocalized(translator, e, fallbackKey);

async function load(next: Filters) {
  if (next.facility_id === undefined) return;
  lastRequest = next;
  filters.value = { ...next };
  const current = ++reportVersion;
  loading.value = true;
  error.value = null;
  try {
    const result = await fetchNursingEvolutions(next);
    if (current !== reportVersion) return;
    data.value = result;
    reportTimezone.value = data.value.period.timezone;
    filters.value = { ...next, from: data.value.period.from, to: data.value.period.to };
    shownKey.value = filterKey(filters.value);
    expanded.value = null;
  } catch (e) {
    if (current !== reportVersion) return;
    if (missingFacility(e)) {
      selectFacility(null);
      return;
    }
    error.value = accessError(e, "reports.states.error");
  } finally {
    if (current === reportVersion) loading.value = false;
  }
}
const stale = computed(() => loading.value && filterKey(filters.value) !== shownKey.value);
function apply(next: Partial<Filters>) {
  if ("resident_id" in next)
    selectedResident.value = residents.value.find((item) => item.id === next.resident_id) ?? null;
  // Without a facility nothing is queried; the filters wait for the choice.
  if (facilityId.value === null) {
    filters.value = { ...filters.value, ...next, page: undefined };
    return;
  }
  void load({ ...filters.value, ...next, page: 1 });
}
async function findResidents() {
  const facility = facilityId.value;
  if (facility === null) return;
  const current = ++residentVersion;
  residentError.value = null;
  try {
    const result = await fetchNursingEvolutionResidents(facility, search.value);
    // A late answer for another search or another facility is dropped.
    if (current !== residentVersion || facility !== facilityId.value) return;
    residents.value = result;
    if (selectedResident.value && !result.some((item) => item.id === selectedResident.value?.id))
      residents.value.unshift(selectedResident.value);
  } catch (e) {
    if (current !== residentVersion) return;
    if (missingFacility(e)) selectFacility(null);
    else residentError.value = t("reports.evolution.searchError");
  }
}
function onSearch() {
  ++residentVersion;
  clearTimeout(searchTimer);
  searchTimer = setTimeout(() => void findResidents(), 250);
}
// Changing the facility drops everything that belonged to the previous one:
// the report on screen, the resident choice and options, the page, and any
// pending report or resident answer (their versions no longer match).
function selectFacility(id: number | null) {
  facilityId.value = id;
  reportVersion++;
  exportVersion++;
  residentVersion++;
  clearTimeout(searchTimer);
  data.value = null;
  shownKey.value = null;
  error.value = null;
  exportError.value = null;
  expanded.value = null;
  selectedResident.value = null;
  residents.value = [];
  search.value = "";
  residentError.value = null;
  const next = { ...filters.value, facility_id: id ?? undefined, resident_id: undefined, page: undefined };
  if (id === null) {
    filters.value = next;
    loading.value = false;
    return;
  }
  void load(next);
  void findResidents();
}
function onFacilityChange(value: string) {
  const id = Number(value) || null;
  selectFacility(id);
  void router.replace({ query: { ...route.query, facility_id: id === null ? undefined : String(id) } });
}
function facilityFromQuery(): number | null {
  const raw = route.query.facility_id;
  const value = Number(Array.isArray(raw) ? raw[0] : raw);
  return Number.isInteger(value) && value > 0 ? value : null;
}
async function loadFacilities() {
  facilitiesError.value = null;
  loading.value = true;
  try {
    const list = await fetchNursingEvolutionFacilities();
    facilities.value = list;
    facilitiesLoaded.value = true;
    // The address keeps the choice across a reload; an id that is not in
    // the list leaves the address and the own facility is used instead.
    const fromQuery = facilityFromQuery();
    const chosen = list.find((item) => item.id === fromQuery);
    if (fromQuery !== null && !chosen)
      void router.replace({ query: { ...route.query, facility_id: undefined } });
    selectFacility((chosen ?? list.find((item) => item.is_own))?.id ?? null);
  } catch (e) {
    loading.value = false;
    facilitiesError.value =
      statusOf(e) === 403 ? t("errors.api.unauthorized") : t("reports.evolution.facilitiesError");
  }
}
async function exportCsv() {
  // A pending export of the previous facility must not show its error on
  // the new one: selectFacility bumps the version.
  const current = ++exportVersion;
  exporting.value = true;
  exportError.value = null;
  try {
    const { page: _page, ...applied } = filters.value;
    await downloadReportCsv("nursing-evolutions", applied);
  } catch (e) {
    if (current === exportVersion) exportError.value = accessError(e, "reports.states.exportError");
  } finally {
    exporting.value = false;
  }
}
const rows = computed(() => stale.value ? [] : (data.value?.rows ?? []));
const facilityLabel = (item: { name: string; closed: boolean }) =>
  item.closed ? t("reports.evolution.closedOption", { name: item.name }) : item.name;
const periodLabel = computed(() => {
  if (!data.value) return "";
  const format = (iso: string) =>
    d(new Date(`${iso}T12:00:00`), { day: "2-digit", month: "2-digit", year: "numeric" });
  return t("reports.period.summary", { from: format(data.value.period.from), to: format(data.value.period.to) });
});
function toggle(id: number) {
  expanded.value = expanded.value === id ? null : id;
}
onMounted(() => {
  void loadFacilities();
});
onBeforeUnmount(() => {
  reportVersion++;
  residentVersion++;
  clearTimeout(searchTimer);
});
</script>
<template>
  <div
    class="max-w-[1240px] mx-auto w-full px-4 pt-4 pb-6 md:px-8 md:py-8 space-y-4 md:space-y-6"
    data-test="nursing-evolution-report"
  >
    <!-- Cabeçalho -->
    <header class="flex flex-col md:flex-row md:items-end justify-between gap-3 md:gap-4">
      <div class="space-y-1 min-w-0">
        <p class="flex items-center gap-1.5 text-primary label-md">
          <span class="material-symbols-outlined text-[18px]" aria-hidden="true">medical_services</span>
          {{ t("reports.evolution.eyebrow") }}
        </p>
        <h1 class="headline-md md:headline-lg text-on-surface tracking-tight">
          {{ t("reports.hub.cards.nursing-evolutions.title") }}
        </h1>
        <p class="body-sm md:body-md text-on-surface-variant max-w-2xl">{{ t("reports.evolution.subtitle") }}</p>
      </div>
      <div class="grid gap-2 md:flex md:items-center" :class="canWrite ? 'grid-cols-2' : 'grid-cols-1'">
        <button
          type="button"
          class="inline-flex items-center justify-center gap-1.5 px-4 min-h-11 bg-surface-container text-primary hover:bg-surface-container-high rounded-xl label-md shadow-sm transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
          :disabled="!data || loading || !!error || exporting"
          :aria-label="t('reports.actions.exportAria')"
          data-test="report-export"
          @click="exportCsv"
        >
          <span
            class="material-symbols-outlined text-[18px]"
            :class="{ 'animate-spin': exporting }"
            aria-hidden="true"
            >{{ exporting ? "progress_activity" : "download" }}</span
          >
          {{ exporting ? t("reports.actions.exporting") : t("reports.actions.export") }}
        </button>
        <RouterLink
          v-if="canWrite"
          :to="{ name: 'daily-evolution' }"
          class="inline-flex items-center justify-center gap-1.5 px-4 min-h-11 bg-primary text-on-primary hover:opacity-90 rounded-xl label-md shadow-sm transition-opacity"
          data-test="new-evolution"
        >
          <span class="material-symbols-outlined text-[18px]" aria-hidden="true">add_notes</span>
          {{ t("reports.evolution.newEvolution") }}
        </RouterLink>
      </div>
    </header>
    <p v-if="exportError" role="alert" class="body-sm text-error">{{ exportError }}</p>

    <!-- Filtros -->
    <section class="bg-surface-container-lowest rounded-2xl p-4 md:p-6 shadow-sm space-y-3 md:space-y-4">
      <label
        v-if="showFacilitySelector"
        class="flex flex-col gap-1.5 label-md text-on-surface-variant sm:max-w-md"
      >
        {{ t("reports.evolution.facility") }}
        <select
          :value="facilityId ?? ''"
          class="w-full px-3 min-h-11 bg-surface-container-low text-on-surface body-md rounded-xl cursor-pointer focus:bg-surface-container focus-visible:outline-2 focus-visible:outline-primary"
          data-test="facility-filter"
          @change="onFacilityChange(($event.target as HTMLSelectElement).value)"
        >
          <option value="" disabled>{{ t("reports.evolution.facilityPlaceholder") }}</option>
          <option v-for="item in facilities" :key="item.id" :value="item.id">
            {{ facilityLabel(item) }}
          </option>
        </select>
      </label>
      <ReportPeriodFilter
        plain
        quick-first
        :from="filters.from ?? ''"
        :to="filters.to ?? ''"
        :time-zone="reportTimezone ?? undefined"
        :quick-disabled="!reportTimezone"
        :max-range-days="365"
        :loading="loading"
        @apply="apply"
      />
      <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 md:gap-4">
        <label class="flex flex-col gap-1.5 label-md text-on-surface-variant">
          {{ t("reports.evolution.search") }}
          <span class="relative flex items-center">
            <span
              class="material-symbols-outlined absolute left-3 text-outline text-[18px] pointer-events-none"
              aria-hidden="true"
              >search</span
            >
            <input
              v-model="search"
              type="search"
              :placeholder="t('reports.evolution.searchPlaceholder')"
              class="w-full pl-9 pr-3 min-h-11 bg-surface-container-low text-on-surface placeholder:text-outline body-md rounded-xl focus:bg-surface-container focus-visible:outline-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-60"
              :disabled="facilityId === null"
              data-test="resident-search"
              @input="onSearch"
            />
          </span>
        </label>
        <label class="flex flex-col gap-1.5 label-md text-on-surface-variant">
          {{ t("reports.filters.resident") }}
          <select
            :value="filters.resident_id ?? ''"
            :disabled="facilityId === null"
            class="w-full px-3 min-h-11 bg-surface-container-low text-on-surface body-md rounded-xl cursor-pointer focus:bg-surface-container focus-visible:outline-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-60"
            data-test="resident-filter"
            @change="
              apply({ resident_id: Number(($event.target as HTMLSelectElement).value) || undefined })
            "
          >
            <option value="">{{ t("reports.filters.all") }}</option>
            <option v-for="resident in residents" :key="resident.id" :value="resident.id">
              {{ resident.name }}
            </option>
          </select>
        </label>
        <label class="flex flex-col gap-1.5 label-md text-on-surface-variant">
          {{ t("reports.evolution.shift") }}
          <select
            :value="filters.shift ?? ''"
            class="w-full px-3 min-h-11 bg-surface-container-low text-on-surface body-md rounded-xl cursor-pointer focus:bg-surface-container focus-visible:outline-2 focus-visible:outline-primary"
            data-test="shift-filter"
            @change="apply({ shift: ($event.target as HTMLSelectElement).value || undefined })"
          >
            <option value="">{{ t("reports.filters.all") }}</option>
            <option v-for="(key, shift) in SHIFT_OPTION_LABEL_KEYS" :key="shift" :value="shift">
              {{ t(key) }}
            </option>
          </select>
        </label>
      </div>
      <p v-if="residentError" role="alert" class="body-sm text-error">{{ residentError }}</p>
    </section>

    <!-- Instituição e período do relatório na tela -->
    <p
      v-if="data && !stale && !error"
      class="flex flex-wrap items-center gap-x-2 gap-y-1 body-sm md:body-md text-on-surface-variant"
      data-test="report-scope"
    >
      <span class="material-symbols-outlined text-[18px] text-primary" aria-hidden="true">domain</span>
      <span class="font-semibold text-on-surface">{{ data.facility.name }}</span>
      <span
        v-if="data.facility.closed"
        class="inline-flex items-center px-2 py-0.5 rounded-lg bg-surface-container-high text-on-surface-variant label-sm font-semibold"
        data-test="facility-closed"
        >{{ t("reports.evolution.closed") }}</span
      >
      <span class="hidden sm:inline" aria-hidden="true">·</span>
      <span class="w-full sm:w-auto">{{ periodLabel }}</span>
    </p>

    <!-- Instituições indisponíveis -->
    <div
      v-if="facilitiesError"
      role="alert"
      class="bg-error-container/40 text-on-surface rounded-2xl p-4 space-y-2"
      data-test="facilities-error"
    >
      <p class="body-md">{{ facilitiesError }}</p>
      <button type="button" class="min-h-11 label-md text-primary underline" @click="loadFacilities">
        {{ t("reports.evolution.retry") }}
      </button>
    </div>

    <!-- Nenhuma instituição escolhida -->
    <p
      v-else-if="needsFacility"
      class="bg-surface-container-lowest rounded-2xl shadow-sm p-6 body-md text-on-surface-variant"
      data-test="choose-facility"
    >
      {{ t("reports.evolution.chooseFacility") }}
    </p>

    <!-- Indicadores -->
    <section
      v-if="data && !error"
      class="grid grid-cols-2 gap-3 md:gap-4"
      :aria-busy="stale"
      data-test="evolution-kpis"
    >
      <div class="bg-surface-container-lowest p-4 md:p-5 rounded-2xl shadow-sm flex items-end md:items-center justify-between gap-3">
        <div class="h-full flex flex-col justify-between gap-2 min-w-0">
          <p class="label-sm md:label-md text-on-surface-variant">{{ t("reports.evolution.total") }}</p>
          <p class="headline-lg md:display-lg text-on-surface font-bold leading-none">
            <span v-if="stale" class="inline-block h-[1em] w-16 rounded-lg bg-surface-container animate-pulse" />
            <template v-else>{{ n(data.summary.total_notes) }}</template>
          </p>
        </div>
        <span
          class="hidden sm:flex w-12 h-12 shrink-0 rounded-xl bg-primary/10 text-primary items-center justify-center"
          aria-hidden="true"
        >
          <span class="material-symbols-outlined text-[24px]">assignment_turned_in</span>
        </span>
      </div>
      <div class="bg-surface-container-lowest p-4 md:p-5 rounded-2xl shadow-sm flex items-end md:items-center justify-between gap-3">
        <div class="h-full flex flex-col justify-between gap-2 min-w-0">
          <p class="label-sm md:label-md text-on-surface-variant">{{ t("reports.evolution.residents") }}</p>
          <p class="headline-lg md:display-lg text-on-surface font-bold leading-none">
            <span v-if="stale" class="inline-block h-[1em] w-16 rounded-lg bg-surface-container animate-pulse" />
            <template v-else>{{ n(data.summary.residents_with_notes) }}</template>
          </p>
        </div>
        <span
          class="hidden sm:flex w-12 h-12 shrink-0 rounded-xl bg-surface-container text-on-surface items-center justify-center"
          aria-hidden="true"
        >
          <span class="material-symbols-outlined text-[24px]">elderly</span>
        </span>
      </div>
    </section>

    <!-- Erro -->
    <div v-if="error" role="alert" class="bg-error-container/40 text-on-surface rounded-2xl p-4 space-y-2">
      <p class="body-md">{{ error }}</p>
      <button type="button" class="min-h-11 label-md text-primary underline" @click="load(lastRequest)">
        {{ t("reports.evolution.retry") }}
      </button>
    </div>

    <!-- Lista de evoluções -->
    <section
      v-else-if="!facilitiesError && !needsFacility"
      class="bg-surface-container-lowest rounded-2xl shadow-sm overflow-hidden"
      :aria-busy="loading"
      data-test="evolution-list"
    >
      <div
        v-if="data && !stale"
        class="flex items-center justify-between gap-3 px-4 md:px-6 pt-4 md:pt-5 pb-2 md:pb-3"
        data-test="evolution-count"
      >
        <h2 class="label-md uppercase tracking-wider text-on-surface-variant">
          {{ t("reports.evolution.listTitle") }}
        </h2>
        <span class="label-md font-semibold text-primary">
          {{ t("reports.evolution.filteredCount", { count: n(data.pagination.total) }) }}
        </span>
      </div>
      <div
        class="hidden md:grid grid-cols-12 gap-4 px-6 py-4 bg-surface-container label-sm font-bold uppercase tracking-wider text-on-surface-variant"
        aria-hidden="true"
      >
        <span class="col-span-2">{{ t("reports.evolution.date") }}</span>
        <span class="col-span-4">{{ t("reports.terms.resident") }}</span>
        <span class="col-span-2">{{ t("reports.evolution.shift") }}</span>
        <span class="col-span-3">{{ t("reports.evolution.author") }}</span>
        <span class="col-span-1 text-right">{{ t("reports.evolution.action") }}</span>
      </div>

      <p v-if="loading && !rows.length" class="p-6 body-md text-on-surface-variant">
        {{ t("reports.states.loading") }}
      </p>
      <p v-else-if="!rows.length" class="p-6 body-md text-on-surface-variant" data-test="evolution-empty">
        {{ t("reports.states.empty") }}
      </p>

      <ul v-else class="divide-y divide-surface-variant/60" :class="{ 'opacity-60': loading }">
        <li v-for="row in rows" :key="row.id">
          <NursingEvolutionRow
            :note="row"
            :timezone="data!.period.timezone"
            :expanded="expanded === row.id"
            :hide-resident-link="!isOwnFacility"
            @toggle="toggle(row.id)"
          />
        </li>
      </ul>
    </section>

    <ReportPagination
      v-if="!error && !stale && data && data.pagination.total > 0"
      :page="data.pagination.current_page"
      :total-pages="data.pagination.last_page"
      :total="data.pagination.total"
      :range-start="(data.pagination.current_page - 1) * data.pagination.per_page + 1"
      :range-end="Math.min(data.pagination.current_page * data.pagination.per_page, data.pagination.total)"
      :loading="loading"
      @change="load({ ...filters, page: $event })"
    />
  </div>
</template>
