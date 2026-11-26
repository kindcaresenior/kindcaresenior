<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref } from "vue";
import { useLocale, useTranslator } from "@/i18n";
import { useToast } from "@/shared/composables/useToast";
import { extractApiErrorLocalized } from "@/shared/errors";
import { createRequestScope } from "@/shared/request-scope";
import { parseDate } from "@/shared/utils";
import { normalizeSearch } from "@/shared/utils/text";
import { vitalSignsFieldErrorsFromApi } from "@/modules/vital-signs/domain/api-errors";
import type { VitalSignField } from "@/modules/vital-signs/domain/fields";
import { createNursingNote, type DailyOverviewItem, type NursingNotePayload } from "../api";
import { useDailyOverview } from "../composables/useDailyOverview";
import DailyEvolutionCounters from "../components/daily/DailyEvolutionCounters.vue";
import DailyEvolutionResidentCard from "../components/daily/DailyEvolutionResidentCard.vue";
import QuickEvolutionSheet from "../components/daily/QuickEvolutionSheet.vue";

type StatusFilter = "all" | "pending" | "completed";
const FILTERS: StatusFilter[] = ["all", "pending", "completed"];

const { t, d } = useLocale();
const translator = useTranslator();
const toast = useToast();
const { items, meta, loading, initialLoading, error, savedResidentIds, reload } = useDailyOverview();

const search = ref("");
const filters = ref<HTMLElement | null>(null);
const filter = ref<StatusFilter>("all");

const counts = computed(() => ({
  all: items.value.length,
  pending: items.value.filter((item) => item.status === "pending").length,
  completed: items.value.filter((item) => item.status === "completed").length,
}));

// Filtro local sobre a resposta da API; a ordem (pendentes primeiro, por nome) é a da API.
const visibleItems = computed(() => {
  const query = normalizeSearch(search.value);
  return items.value.filter((item) => {
    if (filter.value !== "all" && item.status !== filter.value) return false;
    if (!query) return true;
    return (
      normalizeSearch(item.resident.name).includes(query) || normalizeSearch(item.resident.room).includes(query)
    );
  });
});

const todayLabel = computed(() => {
  const date = meta.value ? parseDate(meta.value.date) : new Date();
  return date ? d(date, { weekday: "long", day: "numeric", month: "long", year: "numeric" }) : "";
});

const facilityName = computed(() => meta.value?.facility_name ?? null);

const allDone = computed(() => counts.value.all > 0 && counts.value.pending === 0);

// --- Formulário rápido ------------------------------------------------------
const sheetItem = ref<DailyOverviewItem | null>(null);
const saving = ref(false);
const saveError = ref<string | null>(null);
const vitalErrors = ref<Partial<Record<VitalSignField, string>>>({});
const sheetScope = createRequestScope();
let trigger: HTMLElement | null = null;

function openSheet(item: DailyOverviewItem, from: HTMLElement) {
  if (savedResidentIds.value.has(item.resident.id)) return;
  trigger = from;
  sheetScope.clear();
  sheetScope.activate(item.resident.id);
  saveError.value = null;
  vitalErrors.value = {};
  saving.value = false;
  sheetItem.value = item;
}

async function closeSheet(afterSave = false) {
  sheetScope.clear();
  sheetItem.value = null;
  saving.value = false;
  const target = trigger;
  trigger = null;
  await nextTick();
  if (afterSave) filters.value?.querySelector<HTMLElement>('button[aria-pressed="true"]')?.focus();
  else if (target?.isConnected) target.focus();
}

function clearSheetError() {
  saveError.value = null;
  vitalErrors.value = {};
}

async function onSave(payload: NursingNotePayload) {
  const item = sheetItem.value;
  if (!item || saving.value) return;
  const stillCurrent = sheetScope.snapshot();

  saving.value = true;
  saveError.value = null;
  vitalErrors.value = {};
  try {
    await createNursingNote(item.resident.id, payload);
  } catch (e) {
    // Em erro (422/403) mantém o formulário e o que foi digitado; só mostra a mensagem.
    if (stillCurrent()) {
      const api = vitalSignsFieldErrorsFromApi(translator, e);
      vitalErrors.value = api.fields;
      saveError.value =
        Object.keys(api.fields).length > 0 && !api.hasOther
          ? null
          : extractApiErrorLocalized(translator, e, "nursingNotes.daily.form.saveError");
      saving.value = false;
    }
    return;
  }

  if (!stillCurrent()) return;
  savedResidentIds.value.add(item.resident.id);
  toast.push(t("nursingNotes.daily.form.saved", { name: item.resident.name }), "success");
  await Promise.all([closeSheet(true), reload()]);
}

onBeforeUnmount(sheetScope.clear);
</script>

<template>
  <div class="p-4 md:p-8 space-y-4 max-w-3xl mx-auto" data-test="daily-evolution-view">
    <header>
      <h1 class="text-xl md:text-2xl font-extrabold tracking-tight text-on-surface">
        {{ t("nursingNotes.daily.title") }}
      </h1>
      <p class="text-sm text-on-surface-variant first-letter:uppercase" data-test="daily-date">{{ todayLabel }}</p>
      <p v-if="facilityName" class="text-xs text-on-surface-variant" data-test="daily-facility">
        {{ t("nursingNotes.daily.unit", { name: facilityName }) }}
      </p>
    </header>

    <section
      v-if="error && !items.length"
      class="rounded-xl p-4 bg-error-container text-on-error-container space-y-3"
      role="alert"
      data-test="daily-error"
    >
      <p class="body-md">{{ t("nursingNotes.daily.states.error") }}</p>
      <p class="body-sm">{{ error }}</p>
      <button
        type="button"
        class="min-h-11 px-4 rounded-xl bg-primary text-on-primary font-semibold"
        data-test="daily-retry"
        @click="reload"
      >
        {{ t("nursingNotes.daily.states.retry") }}
      </button>
    </section>

    <template v-else>
      <p
        v-if="error"
        class="rounded-xl p-3 bg-error-container text-on-error-container body-sm flex items-center justify-between gap-3"
        role="alert"
        data-test="daily-reload-error"
      >
        <span>{{ t("nursingNotes.daily.states.error") }}</span>
        <button type="button" class="min-h-11 px-3 font-semibold underline" @click="reload">
          {{ t("nursingNotes.daily.states.retry") }}
        </button>
      </p>
      <DailyEvolutionCounters
        :pending="counts.pending"
        :completed="counts.completed"
        :total="counts.all"
        :loading="initialLoading"
      />

      <p
        v-if="allDone"
        class="rounded-xl bg-primary/10 text-primary font-semibold text-sm p-3 flex items-center gap-2"
        role="status"
        data-test="daily-all-done"
      >
        <span class="material-symbols-outlined" aria-hidden="true">task_alt</span>
        {{ t("nursingNotes.daily.states.allDone") }}
      </p>

      <div class="space-y-3">
        <div class="flex flex-wrap items-center gap-2">
          <div class="relative flex-1 min-w-40">
            <span
              class="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-outline pointer-events-none"
              aria-hidden="true"
              >search</span
            >
            <input
              v-model="search"
              type="search"
              class="w-full min-h-12 pl-10 pr-3 rounded-xl bg-surface-container-lowest border border-outline-variant/40 body-sm text-on-surface focus:border-primary focus:ring-1 focus:ring-primary"
              :placeholder="t('nursingNotes.daily.search.placeholder')"
              :aria-label="t('nursingNotes.daily.search.label')"
              data-test="daily-search"
            />
          </div>
          <button
            type="button"
            class="min-h-12 px-3 rounded-xl border border-outline-variant/50 text-sm font-medium disabled:opacity-50"
            :disabled="loading"
            data-test="daily-refresh"
            @click="reload"
          >
            {{ t("nursingNotes.daily.states.refresh") }}
          </button>
        </div>
        <div ref="filters" class="flex gap-2 overflow-x-auto" role="group" :aria-label="t('nursingNotes.daily.filters.label')">
          <button
            v-for="value in FILTERS"
            :key="value"
            type="button"
            class="min-h-11 px-3.5 rounded-full border text-sm font-medium whitespace-nowrap transition-colors"
            :class="
              filter === value
                ? 'bg-primary text-on-primary border-primary'
                : 'bg-surface-container-lowest text-on-surface-variant border-outline-variant/50 hover:bg-surface-variant'
            "
            :aria-pressed="filter === value"
            :data-test="`filter-${value}`"
            @click="filter = value"
          >
            {{ t(`nursingNotes.daily.filters.${value}`) }} ({{ counts[value] }})
          </button>
        </div>
      </div>

      <section v-if="initialLoading" aria-busy="true" class="space-y-3" data-test="daily-skeleton">
        <div v-for="i in 3" :key="i" class="h-40 rounded-2xl bg-surface-container-high animate-pulse" />
      </section>

      <div
        v-else-if="!items.length"
        class="flex flex-col items-center py-12 text-center text-on-surface-variant"
        data-test="daily-empty"
      >
        <span class="material-symbols-outlined text-[56px] text-outline mb-2" aria-hidden="true">groups</span>
        <p>{{ t("nursingNotes.daily.states.empty") }}</p>
      </div>

      <p
        v-else-if="!visibleItems.length"
        class="py-8 text-center text-sm text-on-surface-variant"
        data-test="daily-no-results"
      >
        {{ t("nursingNotes.daily.states.noResults") }}
      </p>

      <ul v-else class="space-y-3" :aria-busy="loading ? 'true' : undefined" data-test="daily-list">
        <li v-for="item in visibleItems" :key="item.resident.id">
          <DailyEvolutionResidentCard
            :item="item"
            :awaiting-refresh="savedResidentIds.has(item.resident.id)"
            @open="openSheet"
          />
        </li>
      </ul>
    </template>

    <QuickEvolutionSheet
      v-if="sheetItem"
      :key="sheetItem.resident.id"
      :item="sheetItem"
      :saving="saving"
      :error="saveError"
      :vital-errors="vitalErrors"
      @close="closeSheet"
      @save="onSave"
      @clear-error="clearSheetError"
    />
  </div>
</template>
