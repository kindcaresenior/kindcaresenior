<script setup lang="ts">
import { computed, nextTick, ref, watch } from "vue";
import AppModal from "@/shared/components/AppModal.vue";
import { usePermission } from "@/shared/composables/usePermission";
import { useLocale } from "@/i18n";
import WeightForm from "./WeightForm.vue";
import { listMeasurements, type HistoryMeasurement, type Measurement, type MeasurementHistoryPage } from "../api";

const props = defineProps<{ open: boolean; residentId: number; current: Measurement | null }>();
const emit = defineEmits<{ close: [] }>();
const { t, d, n } = useLocale();
const { hasRole } = usePermission();
const canCorrect = computed(() => hasRole(["admin", "nurse"]));

const history = ref<MeasurementHistoryPage | null>(null);
const error = ref(false);
const page = ref(1);
const action = ref<{ mode: "invalidate" | "correct"; measurement: HistoryMeasurement } | null>(null);
const saving = ref(false);
const content = ref<HTMLElement | null>(null);
let requestVersion = 0;

async function load(nextPage: number) {
  const version = ++requestVersion;
  page.value = nextPage;
  history.value = null;
  error.value = false;
  try {
    const result = await listMeasurements(props.residentId, nextPage);
    if (version === requestVersion) history.value = result;
  } catch {
    if (version === requestVersion) error.value = true;
  }
}

watch(() => [props.open, props.residentId] as const, ([open]) => {
  requestVersion += 1;
  action.value = null;
  saving.value = false;
  history.value = null;
  if (open) void load(1);
});

function close() {
  if (!saving.value) emit("close");
}

async function closeAction() {
  action.value = null;
  await nextTick();
  content.value?.focus();
}

function beginAction(mode: "invalidate" | "correct", measurement: HistoryMeasurement) {
  action.value = { mode, measurement };
}

const date = (value: string, options: Intl.DateTimeFormatOptions) =>
  d(new Date(value), { ...options, timeZone: history.value?.meta.timezone });
const shortDate = (value: string) => date(value, { day: "2-digit", month: "2-digit" });
const measuredDate = (value: string) =>
  date(value, { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });
const decimal = (value: number) => n(value, { minimumFractionDigits: 1, maximumFractionDigits: 1, useGrouping: false });

function invalidationLabel(item: HistoryMeasurement) {
  if (!item.invalidated_by || !item.invalidated_at || item.invalidation_reason === null) {
    return t("anthropometry.history.invalidatedWithoutDetails");
  }
  return t("anthropometry.history.invalidated", {
    author: item.invalidated_by.name,
    date: shortDate(item.invalidated_at),
    reason: item.invalidation_reason,
  });
}
</script>

<template>
  <AppModal :open="open" :title="t('anthropometry.history.title')" :close-on-backdrop="false" @close="close">
    <div ref="content" tabindex="-1">
      <template v-if="action && history">
        <h3 class="font-bold text-on-surface">{{ t(`anthropometry.history.${action.mode}`) }}</h3>
        <p class="text-sm text-on-surface-variant">
          <time :datetime="action.measurement.measured_at">{{ measuredDate(action.measurement.measured_at) }}</time>
          · {{ t("anthropometry.weight", { value: decimal(action.measurement.weight_kg) }) }}
        </p>
        <WeightForm
          :resident-id="residentId"
          :timezone="history.meta.timezone"
          :current="current"
          :action="action"
          @busy="saving = $event"
          @close="closeAction"
          @saved="load(page)"
        />
      </template>

      <div v-else-if="error" class="rounded-xl bg-error-container p-3 text-on-error-container">
        <p role="alert">{{ t("anthropometry.history.loadError") }}</p>
        <button type="button" class="min-h-11 rounded-lg px-2 font-semibold underline" @click="load(page)">
          {{ t("common.actions.retry") }}
        </button>
      </div>

      <p v-else-if="!history" role="status" class="py-3 text-sm text-on-surface-variant">
        {{ t("common.states.loading") }}
      </p>

      <p v-else-if="!history.data.length" class="rounded-xl border border-dashed border-outline-variant/60 p-3 text-sm text-on-surface-variant">
        {{ t("anthropometry.history.empty") }}
      </p>

      <template v-else>
        <ul class="space-y-3">
          <li
            v-for="item in history.data"
            :key="item.id"
            class="space-y-1 rounded-xl border border-outline-variant/30 bg-surface-container-low p-3 text-sm text-on-surface"
            :data-test="`weight-history-${item.id}`"
          >
            <div :class="{ 'line-through text-on-surface-variant': item.status === 'entered_in_error' }">
              <p class="font-bold">
                {{ t("anthropometry.weight", { value: decimal(item.weight_kg) }) }}
                <span v-if="item.is_estimated" class="ml-1 inline-block rounded-full bg-tertiary-container px-2 py-0.5 text-xs font-semibold text-on-tertiary-container">
                  {{ t("anthropometry.estimated") }}
                </span>
              </p>
              <p>{{ t("anthropometry.metrics", { bmi: decimal(item.bmi), height: n(item.height_cm, { maximumFractionDigits: 1 }) }) }}</p>
              <p><time :datetime="item.measured_at">{{ measuredDate(item.measured_at) }}</time></p>
              <p>{{ t("anthropometry.history.recordedBy", { author: item.recorded_by.name }) }}</p>
            </div>

            <p v-if="item.status === 'entered_in_error'" class="break-words font-semibold text-on-error-container rounded-lg bg-error-container px-2 py-1">
              {{ invalidationLabel(item) }}
            </p>
            <p v-if="item.replaces" class="text-on-surface-variant">
              {{ t("anthropometry.history.replaces", { date: shortDate(item.replaces.measured_at), weight: decimal(item.replaces.weight_kg) }) }}
            </p>
            <p v-if="item.replaced_by" class="text-on-surface-variant">
              {{ t("anthropometry.history.replacedBy", { date: shortDate(item.replaced_by.measured_at) }) }}
            </p>

            <div v-if="canCorrect && item.status === 'valid'" class="flex flex-wrap gap-1">
              <button type="button" class="min-h-11 rounded-lg px-2 font-semibold text-error hover:bg-error-container" data-test="weight-invalidate" @click="beginAction('invalidate', item)">
                {{ t("anthropometry.history.invalidate") }}
              </button>
              <button type="button" class="min-h-11 rounded-lg px-2 font-semibold text-primary hover:bg-primary/10" data-test="weight-correct" @click="beginAction('correct', item)">
                {{ t("anthropometry.history.correct") }}
              </button>
            </div>
          </li>
        </ul>

        <div v-if="history.meta.last_page > 1" class="mt-3 flex flex-wrap items-center justify-between gap-2 text-sm">
          <button type="button" class="min-h-11 rounded-lg border border-outline-variant px-3 font-semibold disabled:opacity-50" :disabled="history.meta.current_page <= 1" @click="load(history.meta.current_page - 1)">
            {{ t("anthropometry.history.previous") }}
          </button>
          <p role="status">{{ t("anthropometry.history.page", { page: n(history.meta.current_page), total: n(history.meta.last_page) }) }}</p>
          <button type="button" class="min-h-11 rounded-lg border border-outline-variant px-3 font-semibold disabled:opacity-50" data-test="weight-history-next" :disabled="history.meta.current_page >= history.meta.last_page" @click="load(history.meta.current_page + 1)">
            {{ t("anthropometry.history.next") }}
          </button>
        </div>
      </template>
    </div>
  </AppModal>
</template>
