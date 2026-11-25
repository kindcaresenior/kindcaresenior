<script setup lang="ts">
import { onBeforeUnmount, ref, watch } from "vue";
import { useLocale, useTranslator } from "@/i18n";
import { SHIFT_OPTION_LABEL_KEYS } from "@/modules/nursing-notes/domain/labels";
import { extractApiErrorLocalized } from "@/shared/errors";
import {
  fetchNursingEvolutions,
  type NursingEvolutionReport,
  type ResidentEvolutionFilters,
} from "../api";
import NursingEvolutionRow from "./NursingEvolutionRow.vue";
import ReportPagination from "./ReportPagination.vue";

const props = defineProps<{ filters: ResidentEvolutionFilters | null }>();
const { t, n } = useLocale();
const translator = useTranslator();
const shifts = { "": "reports.filters.all", ...SHIFT_OPTION_LABEL_KEYS };
const shift = ref("");
const page = ref(1);
const expanded = ref<number | null>(null);
const report = ref<NursingEvolutionReport | null>(null);
const loading = ref(true);
const error = ref<string | null>(null);
let version = 0;

async function load(next: number, reset = false) {
  const current = ++version;
  page.value = next;
  expanded.value = null;
  if (reset) report.value = null;
  error.value = null;
  loading.value = true;
  if (!props.filters) return;
  try {
    const result = await fetchNursingEvolutions({
      ...props.filters,
      shift: shift.value || undefined,
      page: next,
    });
    if (current === version) report.value = result;
  } catch (cause) {
    if (current === version) error.value = extractApiErrorLocalized(translator, cause, "reports.states.error");
  } finally {
    if (current === version) loading.value = false;
  }
}

function selectShift(next: string) {
  if (next === shift.value) return;
  shift.value = next;
  void load(1, true);
}

watch(() => props.filters, () => void load(1, true), { immediate: true });
onBeforeUnmount(() => ++version);
</script>

<template>
  <section
    aria-labelledby="resident-evolution-history-title"
    :aria-busy="loading"
    class="space-y-3"
    data-test="resident-evolution-history"
  >
    <header class="flex flex-wrap items-center justify-between gap-3">
      <div class="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <h2 id="resident-evolution-history-title" class="headline-sm text-on-surface">
          {{ t("reports.residentEvolution.historyTitle") }}
        </h2>
        <p v-if="report && !error" class="label-md text-on-surface-variant" data-test="history-count">
          {{ t("reports.residentEvolution.historyCount", { count: n(report.pagination.total) }, report.pagination.total) }}
        </p>
      </div>
      <div
        role="group"
        :aria-label="t('reports.residentEvolution.historyShift')"
        class="grid w-full grid-cols-4 gap-1 rounded-xl bg-surface-container p-1 md:w-auto"
      >
        <button
          v-for="(label, value) in shifts"
          :key="value"
          type="button"
          :aria-pressed="shift === value"
          :data-test="`history-shift-${value || 'all'}`"
          class="label-md min-h-11 rounded-lg px-2 transition-colors focus-visible:outline-2 focus-visible:outline-primary"
          :class="shift === value ? 'bg-surface-container-lowest font-semibold text-primary shadow-sm' : 'text-on-surface-variant hover:text-on-surface'"
          @click="selectShift(value)"
        >
          {{ t(label) }}
        </button>
      </div>
    </header>

    <p v-if="loading && !report" role="status" class="body-md text-on-surface-variant">
      {{ t("reports.states.loading") }}
    </p>
    <div v-else-if="error" role="alert" class="rounded-xl bg-error-container p-4 text-on-error-container">
      {{ error }}
      <button type="button" class="min-h-11 font-semibold underline" @click="load(page)">
        {{ t("reports.evolution.retry") }}
      </button>
    </div>
    <p v-else-if="!report?.rows.length" class="body-md rounded-xl bg-surface-container-lowest p-4 text-on-surface-variant">
      {{ t("reports.states.empty") }}
    </p>
    <template v-else>
      <ul class="divide-y divide-surface-variant/60 rounded-xl bg-surface-container-lowest shadow-sm" :class="{ 'opacity-60': loading }">
        <li v-for="row in report.rows" :key="row.id">
          <NursingEvolutionRow
            :note="row"
            :timezone="report.period.timezone"
            :expanded="expanded === row.id"
            hide-resident
            @toggle="expanded = expanded === row.id ? null : row.id"
          />
        </li>
      </ul>
      <ReportPagination
        :page="report.pagination.current_page"
        :total-pages="report.pagination.last_page"
        :total="report.pagination.total"
        :range-start="(report.pagination.current_page - 1) * report.pagination.per_page + 1"
        :range-end="Math.min(report.pagination.current_page * report.pagination.per_page, report.pagination.total)"
        :loading="loading"
        @change="load($event)"
      />
    </template>
  </section>
</template>
