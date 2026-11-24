<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from "vue";
import { RouterLink } from "vue-router";
import { useLocale, useTranslator } from "@/i18n";
import api from "@/shared/http";
import { extractApiErrorLocalized } from "@/shared/errors";
import { listResidents } from "@/modules/residentes/api";
import { parseNoteText } from "@/modules/nursing-notes/domain/note-format";
import { resolveNoteVitals, type NoteVitalsSource } from "@/modules/nursing-notes/domain/vitals";
import {
  CATEGORY_OPTION_LABEL_KEYS,
  CONSCIOUSNESS_LABEL_KEYS,
  GENERAL_CONDITION_LABEL_KEYS,
  SHIFT_OPTION_LABEL_KEYS,
} from "@/modules/nursing-notes/domain/labels";
import { valuesToDisplayItems } from "@/modules/vital-signs/domain/display";
import { downloadReportCsv } from "../api";
import ReportPeriodFilter from "../components/ReportPeriodFilter.vue";
import ReportPagination from "../components/ReportPagination.vue";

type Row = NoteVitalsSource & {
  id: number;
  recorded_at: string;
  shift: string;
  resident: { id: number; name: string };
  author: { id: number; name: string } | null;
};
type Filters = { from?: string; to?: string; resident_id?: number; shift?: string; page?: number };
type Report = {
  period: { from: string; to: string; timezone: string };
  summary: { total_notes: number; residents_with_notes: number };
  rows: Row[];
  pagination: { current_page: number; last_page: number; per_page: number; total: number };
};
const { t, d, n } = useLocale();
const translator = useTranslator();
const data = ref<Report | null>(null);
// The system time zone does not depend on the filters, so any successful
// response sets it. The period filter works out "today" in it on each click.
const reportTimezone = ref<string | null>(null);
const filters = ref<Filters>({});
let lastRequest: Filters = {};
// Filters (without the page) of the report on screen. While a request with
// other filters is pending, the previous totals and records are hidden so
// they are not read as the result of the new filters.
const shownKey = ref<string | null>(null);
const filterKey = ({ from, to, resident_id, shift }: Filters) =>
  JSON.stringify([from ?? null, to ?? null, resident_id ?? null, shift ?? null]);
const selectedResident = ref<{ id: number; name: string } | null>(null);
const loading = ref(false);
const error = ref<string | null>(null);
const exportError = ref<string | null>(null);
const exporting = ref(false);
const expanded = ref<number | null>(null);
const search = ref("");
const residents = ref<Array<{ id: number; name: string }>>([]);
const residentPage = ref(1);
const residentLastPage = ref(1);
const residentError = ref<string | null>(null);
let reportVersion = 0;
let residentVersion = 0;
let searchTimer: ReturnType<typeof setTimeout> | undefined;
async function load(next: Filters) {
  lastRequest = next;
  filters.value = { ...next };
  const current = ++reportVersion;
  loading.value = true;
  error.value = null;
  try {
    const response = await api.get<{ data: Report }>("/reports/nursing-evolutions", {
      params: next,
    });
    if (current !== reportVersion) return;
    data.value = response.data.data;
    reportTimezone.value = data.value.period.timezone;
    filters.value = { ...next, from: data.value.period.from, to: data.value.period.to };
    shownKey.value = filterKey(filters.value);
    expanded.value = null;
  } catch (e) {
    if (current === reportVersion)
      error.value = extractApiErrorLocalized(translator, e, "reports.states.error");
  } finally {
    if (current === reportVersion) loading.value = false;
  }
}
const stale = computed(() => loading.value && filterKey(filters.value) !== shownKey.value);
function apply(next: Partial<Filters>) {
  if ("resident_id" in next)
    selectedResident.value = residents.value.find((item) => item.id === next.resident_id) ?? null;
  void load({ ...filters.value, ...next, page: 1 });
}
async function findResidents(page = 1) {
  const current = ++residentVersion;
  residentError.value = null;
  try {
    const result = await listResidents(page, { search: search.value });
    if (current !== residentVersion) return;
    residents.value = page === 1 ? result.data : [...residents.value, ...result.data];
    if (
      selectedResident.value &&
      !residents.value.some((item) => item.id === selectedResident.value?.id)
    )
      residents.value.unshift(selectedResident.value);
    residentPage.value = page;
    residentLastPage.value = result.last_page;
  } catch {
    if (current === residentVersion) residentError.value = t("reports.evolution.searchError");
  }
}
function onSearch() {
  ++residentVersion;
  clearTimeout(searchTimer);
  searchTimer = setTimeout(() => void findResidents(), 250);
}
async function exportCsv() {
  exporting.value = true;
  exportError.value = null;
  try {
    const { page: _page, ...applied } = filters.value;
    await downloadReportCsv("nursing-evolutions", applied);
  } catch (e) {
    exportError.value = extractApiErrorLocalized(translator, e, "reports.states.exportError");
  } finally {
    exporting.value = false;
  }
}
// Material icon per shift, as in the approved design.
const SHIFT_ICONS: Record<string, string> = {
  morning: "wb_sunny",
  afternoon: "wb_twilight",
  night: "bedtime",
};
type VitalItem = { key: string; label: string; value: string; unit: string };
type Chip = { label: string; tone: string; icon?: string };
// Colour of the assessment chips, from the value the nurse recorded (no
// clinical rule is inferred here): attention values in the alert tone,
// intermediate ones in the soft amber tone, the rest neutral.
const CHIP_TONES = {
  alert: "bg-error-container text-on-error-container",
  caution: "bg-tertiary-fixed text-tertiary",
  neutral: "bg-surface-container-high text-on-surface-variant",
};
const GENERAL_CONDITION_TONES: Record<string, keyof typeof CHIP_TONES> = {
  compromised: "alert",
  regular: "caution",
};
const CONSCIOUSNESS_TONES: Record<string, keyof typeof CHIP_TONES> = {
  attention: "alert",
  drowsy: "caution",
  agitated: "caution",
};
// Vital signs shown on a collapsed record, in this order.
const SUMMARY_SIGNS = ["blood_pressure", "heart_rate", "oxygen_saturation"];
const rows = computed(() =>
  (stale.value ? [] : (data.value?.rows ?? [])).map((row) => {
    const recordedAt = new Date(row.recorded_at);
    const timeZone = data.value!.period.timezone;
    return {
      ...row,
      time: d(recordedAt, { hour: "2-digit", minute: "2-digit", hour12: false, timeZone }),
      day: d(recordedAt, { day: "2-digit", month: "2-digit", year: "numeric", timeZone }),
      shiftLabel: t(SHIFT_OPTION_LABEL_KEYS[row.shift] ?? "reports.terms.unknownValue"),
      shiftIcon: SHIFT_ICONS[row.shift] ?? "schedule",
      authorName: row.author?.name ?? t("reports.evolution.unavailable"),
      authorInitials: initials(row.author?.name),
      residentInitials: initials(row.resident.name),
      detail: detail(row),
    };
  })
);
function initials(name: string | undefined): string {
  if (!name) return "?";
  const words = name.trim().split(/\s+/);
  return ((words[0]?.[0] ?? "") + (words.length > 1 ? (words.at(-1)?.[0] ?? "") : "")).toUpperCase();
}
function detail(row: Row) {
  const parsed = parseNoteText(row.note);
  const vitals = resolveNoteVitals(row);
  const category = tagLabel(CATEGORY_OPTION_LABEL_KEYS, parsed.category);
  const conditions = [
    chip(GENERAL_CONDITION_LABEL_KEYS, GENERAL_CONDITION_TONES, parsed.generalCondition),
    chip(CONSCIOUSNESS_LABEL_KEYS, CONSCIOUSNESS_TONES, parsed.consciousness),
  ].filter((value): value is Chip => value !== null);
  const signs: VitalItem[] =
    vitals.kind === "legacy"
      ? vitals.items.map((item) => ({
          key: item.key,
          label: t(`vitalSigns.labels.${item.key}`),
          value: item.raw,
          unit: "",
        }))
      : vitals.kind === "structured"
        ? valuesToDisplayItems(vitals.values, (value) => n(value, { useGrouping: false })).map(
            (item) => ({
              key: item.key,
              label: t(`vitalSigns.labels.${item.key}`),
              value: item.value,
              unit: t(`vitalSigns.units.${item.key}`),
            })
          )
        : [];
  // Removed measurement: the old text block stays visible as history only,
  // apart from the active signs and out of the collapsed summary. It is shown
  // as written, every block and every line, not only the fields the legacy
  // parser recognises.
  const history =
    row.vital_signs_status === "removed" && parsed.legacyVitalsBlock
      ? parsed.legacyVitalsBlock
          .split(/\[\/?SINAIS_VITAIS\]/)
          .map((part) => part.trim())
          .filter(Boolean)
          .join("\n\n")
      : "";
  const summary = SUMMARY_SIGNS.flatMap((key) => {
    const item = signs.find((sign) => sign.key === key);
    return item
      ? [`${t(`vitalSigns.abbreviations.${key}`)} ${item.value}${item.unit ? ` ${item.unit}` : ""}`]
      : [];
  });
  return { text: parsed.text, category, conditions, signs, history, summary, legacy: vitals.kind === "legacy" };
}
// parseNoteText returns whatever text a tag holds; an old note may carry a
// value the label maps do not know, which must not break the list.
function tagLabel(keys: Record<string, string>, value: string | null): string | null {
  if (!value) return null;
  const key = keys[value];
  return key ? t(key) : t("reports.terms.unknownValue");
}
function chip(
  keys: Record<string, string>,
  tones: Record<string, keyof typeof CHIP_TONES>,
  value: string | null
): Chip | null {
  const label = tagLabel(keys, value);
  if (!label || !value) return null;
  const tone = tones[value] ?? "neutral";
  return { label, tone: CHIP_TONES[tone], icon: tone === "alert" ? "warning" : undefined };
}
function toggle(id: number) {
  expanded.value = expanded.value === id ? null : id;
}
onMounted(() => {
  void load({});
  void findResidents();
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
      <div class="grid grid-cols-2 gap-2 md:flex md:items-center">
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
      <ReportPeriodFilter
        plain
        quick-first
        :from="filters.from ?? ''"
        :to="filters.to ?? ''"
        :time-zone="reportTimezone ?? undefined"
        :quick-disabled="!reportTimezone"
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
              class="w-full pl-9 pr-3 min-h-11 bg-surface-container-low text-on-surface placeholder:text-outline body-md rounded-xl focus:bg-surface-container focus-visible:outline-2 focus-visible:outline-primary"
              data-test="resident-search"
              @input="onSearch"
            />
          </span>
        </label>
        <label class="flex flex-col gap-1.5 label-md text-on-surface-variant">
          {{ t("reports.filters.resident") }}
          <select
            :value="filters.resident_id ?? ''"
            class="w-full px-3 min-h-11 bg-surface-container-low text-on-surface body-md rounded-xl cursor-pointer focus:bg-surface-container focus-visible:outline-2 focus-visible:outline-primary"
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
          <button
            v-if="residentPage < residentLastPage"
            type="button"
            class="self-start min-h-8 -mb-1 label-sm text-primary underline underline-offset-2"
            @click="findResidents(residentPage + 1)"
          >
            {{ t("reports.evolution.more") }}
          </button>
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
      v-else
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
          <article
            class="p-4 md:px-6 md:py-5"
            :aria-labelledby="`evolution-${row.id}-resident`"
            data-test="report-card"
          >
            <div class="grid grid-cols-[1fr_auto] md:grid-cols-12 gap-x-3 md:gap-x-4 gap-y-2 md:gap-y-3 items-center">
              <!-- Residente -->
              <div class="flex items-center gap-3 min-w-0 md:order-2 md:col-span-4">
                <span
                  class="md:hidden w-11 h-11 shrink-0 rounded-full bg-surface-container text-on-surface-variant flex items-center justify-center label-md font-bold"
                  aria-hidden="true"
                  >{{ row.residentInitials }}</span
                >
                <div class="min-w-0">
                  <p :id="`evolution-${row.id}-resident`" class="title-sm font-bold text-on-surface truncate">
                    {{ row.resident.name }}
                  </p>
                  <p
                    v-if="expanded !== row.id && row.detail.summary.length"
                    class="text-[13px] leading-5 text-on-surface-variant truncate"
                    data-test="vitals-summary"
                  >
                    {{ row.detail.summary.join(" · ") }}
                  </p>
                </div>
              </div>

              <!-- Expandir -->
              <div class="md:order-5 md:col-span-1 md:text-right">
                <button
                  type="button"
                  class="inline-flex items-center justify-center gap-1 min-h-11 min-w-11 px-2 rounded-full transition-colors"
                  :class="
                    expanded === row.id
                      ? 'bg-primary/10 text-primary'
                      : 'bg-surface-container text-on-surface-variant hover:bg-surface-container-high'
                  "
                  :aria-expanded="expanded === row.id"
                  :aria-controls="expanded === row.id ? `evolution-${row.id}` : undefined"
                  :aria-label="t(expanded === row.id ? 'reports.evolution.hide' : 'reports.evolution.details')"
                  @click="toggle(row.id)"
                >
                  <span class="material-symbols-outlined text-[20px]" aria-hidden="true">{{
                    expanded === row.id ? "expand_less" : "expand_more"
                  }}</span>
                </button>
              </div>

              <!-- Data, turno e autor: uma linha no celular, colunas no desktop -->
              <dl
                class="col-span-2 pl-14 flex flex-wrap items-center gap-x-3 gap-y-1.5 body-sm text-on-surface-variant md:contents"
              >
                <div class="flex items-center gap-1 md:order-1 md:col-span-2 md:flex-col md:items-start md:gap-0">
                  <dt class="sr-only">{{ t("reports.evolution.date") }}</dt>
                  <dd class="contents">
                    <span class="label-md font-bold text-on-surface md:text-[15px]">{{ row.time }}</span>
                    <span class="body-sm text-on-surface-variant">{{ row.day }}</span>
                  </dd>
                </div>
                <div class="md:order-3 md:col-span-2">
                  <dt class="sr-only">{{ t("reports.evolution.shift") }}</dt>
                  <dd
                    class="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-surface-container label-sm font-semibold text-on-surface"
                    :class="{ 'bg-tertiary-fixed text-tertiary': row.shift === 'afternoon' }"
                  >
                    <span class="material-symbols-outlined text-[16px]" aria-hidden="true">{{ row.shiftIcon }}</span>
                    {{ row.shiftLabel }}
                  </dd>
                </div>
                <div class="flex items-center gap-2 min-w-0 md:order-4 md:col-span-3">
                  <dt class="sr-only">{{ t("reports.evolution.author") }}</dt>
                  <dd class="flex items-center gap-2 min-w-0">
                    <span
                      class="w-7 h-7 shrink-0 rounded-full bg-primary/10 text-primary flex items-center justify-center text-[11px] font-bold"
                      aria-hidden="true"
                      >{{ row.authorInitials }}</span
                    >
                    <span class="truncate text-on-surface">{{ row.authorName }}</span>
                  </dd>
                </div>
              </dl>
            </div>

            <!-- Detalhe -->
            <div
              v-if="expanded === row.id"
              :id="`evolution-${row.id}`"
              class="mt-4 bg-surface-container-low p-4 rounded-xl space-y-4"
            >
              <div
                v-if="row.detail.category || row.detail.conditions.length"
                class="flex flex-wrap items-center gap-2"
              >
                <span
                  v-if="row.detail.category"
                  class="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-surface text-primary label-sm font-bold shadow-sm"
                >
                  <span class="material-symbols-outlined text-[16px]" aria-hidden="true">fact_check</span>
                  {{ row.detail.category }}
                </span>
                <span
                  v-for="item in row.detail.conditions"
                  :key="item.label"
                  class="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg label-sm font-semibold"
                  :class="item.tone"
                >
                  <span v-if="item.icon" class="material-symbols-outlined text-[16px]" aria-hidden="true">{{
                    item.icon
                  }}</span>
                  {{ item.label }}
                </span>
              </div>

              <div v-if="row.detail.signs.length">
                <p class="label-sm font-bold uppercase tracking-wider text-on-surface-variant mb-2">
                  {{ t("reports.evolution.vitalsTitle") }}
                  <span v-if="row.detail.legacy" class="normal-case font-normal tracking-normal">
                    · {{ t("vitalSigns.legacy.label") }}</span
                  >
                </p>
                <dl class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
                  <div
                    v-for="item in row.detail.signs"
                    :key="item.key"
                    class="bg-surface p-3 rounded-lg shadow-sm flex flex-col gap-1"
                  >
                    <dt class="text-[11px] text-on-surface-variant">{{ item.label }}</dt>
                    <dd class="flex items-baseline gap-1">
                      <span class="text-[18px] font-bold text-on-surface">{{ item.value }}</span>
                      <span v-if="item.unit" class="text-[11px] text-outline">{{ item.unit }}</span>
                    </dd>
                  </div>
                </dl>
              </div>

              <div v-if="row.detail.history" data-test="vitals-history">
                <p class="label-sm font-bold uppercase tracking-wider text-on-surface-variant mb-2">
                  {{ t("vitalSigns.legacy.history") }}
                </p>
                <p
                  class="bg-surface/60 p-3 rounded-lg border border-dashed border-outline-variant body-sm text-on-surface-variant whitespace-pre-wrap"
                >{{ row.detail.history }}</p>
              </div>

              <div class="bg-surface p-4 rounded-lg shadow-sm space-y-2">
                <p class="flex items-center gap-1.5 label-md font-bold text-on-surface">
                  <span class="material-symbols-outlined text-[18px] text-primary" aria-hidden="true">description</span>
                  {{ t("reports.evolution.descriptionTitle") }}
                </p>
                <p class="body-md text-on-surface leading-relaxed whitespace-pre-wrap">
                  {{ row.detail.text || t("reports.evolution.noText") }}
                </p>
              </div>

              <div class="flex justify-end">
                <RouterLink
                  :to="{ name: 'resident-detail', params: { id: row.resident.id } }"
                  class="inline-flex items-center gap-1.5 px-4 min-h-11 bg-primary text-on-primary rounded-xl label-md shadow-sm hover:opacity-90 transition-opacity"
                >
                  <span class="material-symbols-outlined text-[18px]" aria-hidden="true">open_in_new</span>
                  {{ t("reports.evolution.viewResident") }}
                </RouterLink>
              </div>
            </div>
          </article>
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
