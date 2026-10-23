<script setup lang="ts">
import { ref, watch } from "vue";
import { useLocale } from "@/i18n";
import { QUICK_PERIOD_DAYS, quickPeriodLabelKey } from "../constants";
import { toIsoDateInput } from "@/shared/utils";

/**
 * Filtro de período comum às quatro telas de relatório (TASK-312).
 *
 * Estado local enquanto edita; só emite quando o período é aplicado (botão ou
 * atalho), para não disparar uma requisição a cada tecla.
 */
const props = defineProps<{
  from: string;
  to: string;
  loading?: boolean;
}>();

const emit = defineEmits<{
  (e: "apply", period: { from: string; to: string }): void;
}>();

const { t } = useLocale();

const localFrom = ref(props.from);
const localTo = ref(props.to);

// Sincroniza quando o store muda os filtros externamente (ex.: "Limpar filtros").
watch(
  () => [props.from, props.to] as const,
  ([from, to]) => {
    localFrom.value = from;
    localTo.value = to;
  },
);

function apply() {
  if (!localFrom.value || !localTo.value) return;
  emit("apply", { from: localFrom.value, to: localTo.value });
}

function applyQuick(days: number) {
  const today = new Date();
  const from = new Date(today);
  from.setDate(today.getDate() - (days - 1));

  const period = { from: toIsoDateInput(from), to: toIsoDateInput(today) };
  localFrom.value = period.from;
  localTo.value = period.to;
  emit("apply", period);
}

function isQuickActive(days: number): boolean {
  if (!localFrom.value || !localTo.value) return false;
  const today = new Date();
  const expected = new Date(today);
  expected.setDate(today.getDate() - (days - 1));
  return (
    toIsoDateInput(expected) === localFrom.value &&
    toIsoDateInput(today) === localTo.value
  );
}
</script>

<template>
  <fieldset
    class="bg-surface-container-lowest rounded-2xl border border-surface-variant p-4"
    data-test="report-period-filter"
  >
    <legend class="label-md text-on-surface px-1">
      {{ t("reports.period.title") }}
    </legend>

    <div class="flex flex-wrap items-end gap-3">
      <label class="flex flex-col gap-1">
        <span class="label-sm text-on-surface-variant">{{
          t("reports.period.from")
        }}</span>
        <input
          v-model="localFrom"
          type="date"
          class="border border-surface-variant rounded-lg px-3 py-2 body-md text-on-surface bg-surface focus-visible:outline-2 focus-visible:outline-primary"
          data-test="period-from"
        />
      </label>

      <label class="flex flex-col gap-1">
        <span class="label-sm text-on-surface-variant">{{
          t("reports.period.to")
        }}</span>
        <input
          v-model="localTo"
          type="date"
          class="border border-surface-variant rounded-lg px-3 py-2 body-md text-on-surface bg-surface focus-visible:outline-2 focus-visible:outline-primary"
          data-test="period-to"
        />
      </label>

      <button
        type="button"
        class="inline-flex items-center gap-2 bg-primary text-on-primary label-md px-4 py-2 rounded-lg hover:bg-primary-container transition-all disabled:opacity-60"
        :disabled="loading"
        data-test="period-apply"
        @click="apply"
      >
        <span class="material-symbols-outlined text-lg">filter_alt</span>
        {{ t("reports.actions.apply") }}
      </button>

      <div class="flex items-center gap-2 ml-auto" role="group">
        <button
          v-for="days in QUICK_PERIOD_DAYS"
          :key="days"
          type="button"
          class="label-sm px-3 py-2 rounded-lg border transition-all"
          :class="
            isQuickActive(days)
              ? 'border-primary bg-primary/10 text-primary'
              : 'border-surface-variant text-on-surface-variant hover:bg-surface-container-low'
          "
          :data-test="`period-quick-${days}`"
          @click="applyQuick(days)"
        >
          {{ t(quickPeriodLabelKey(days)) }}
        </button>
      </div>
    </div>
  </fieldset>
</template>
