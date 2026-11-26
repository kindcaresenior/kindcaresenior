<script setup lang="ts">
import { computed, nextTick, ref, useId, watch } from "vue";
import { storeToRefs } from "pinia";
import { useLocale } from "@/i18n";
import { usePermission } from "@/shared/composables/usePermission";
import WeightForm from "./WeightForm.vue";
import WeightHistoryModal from "./WeightHistoryModal.vue";
import { useAnthropometryStore } from "../store";

const props = defineProps<{ residentId: number }>();
const { t, d, n } = useLocale();
const { hasRole } = usePermission();
const canRegister = computed(() => hasRole(["admin", "nurse", "caregiver"]));
const store = useAnthropometryStore();
const { latest, timezone, status, residentId: loadedId } = storeToRefs(store);
const state = computed(() => loadedId.value === props.residentId ? status.value : "loading");
const current = computed(() => latest.value?.current ?? null);

const editorOpen = ref(false);
const historyOpen = ref(false);
const registerButton = ref<HTMLButtonElement | null>(null);
const historyButton = ref<HTMLButtonElement | null>(null);
const formId = useId();
const titleId = useId();

watch(() => props.residentId, (id) => {
  editorOpen.value = false;
  historyOpen.value = false;
  void store.load(id);
}, { immediate: true });

function openForm() {
  if (state.value === "ready" && timezone.value) editorOpen.value = true;
}

async function closeForm() {
  editorOpen.value = false;
  await nextTick();
  registerButton.value?.focus();
}

async function closeHistory() {
  historyOpen.value = false;
  await nextTick();
  historyButton.value?.focus();
}

const number = (value: number) => n(value, { maximumFractionDigits: 1, useGrouping: false });
// Weight and BMI always show one decimal place ("57,0 kg"), like the API values.
const decimal = (value: number) =>
  n(value, { minimumFractionDigits: 1, maximumFractionDigits: 1, useGrouping: false });
const change = computed(() => {
  const result = latest.value;
  if (!result?.previous || !result.change || !timezone.value) return null;
  return t("anthropometry.change", {
    weight: n(result.change.weight_kg, { maximumFractionDigits: 1, signDisplay: "exceptZero" }),
    date: d(new Date(result.previous.measured_at), {
      timeZone: timezone.value, day: "2-digit", month: "2-digit",
    }),
  });
});
</script>

<template>
  <section
    class="min-w-0 rounded-2xl border border-outline-variant/30 bg-surface-container-lowest p-4 shadow-sm"
    :aria-labelledby="titleId"
    data-test="weight-card"
  >
    <div class="flex flex-wrap items-center justify-between gap-2">
      <div class="flex items-center gap-2">
        <div class="flex size-7 items-center justify-center rounded-lg bg-primary/10 text-primary">
          <span class="material-symbols-outlined text-[18px]" aria-hidden="true">monitor_weight</span>
        </div>
        <h2 :id="titleId" class="text-sm font-bold text-on-surface md:text-2xl">
          {{ t("anthropometry.title") }}
        </h2>
      </div>
      <button
        v-if="canRegister"
        ref="registerButton"
        type="button"
        class="min-h-11 rounded-lg px-3 text-sm font-semibold text-primary hover:bg-primary/10 aria-disabled:opacity-60"
        :aria-disabled="state !== 'ready' || editorOpen"
        :aria-expanded="editorOpen"
        :aria-controls="editorOpen ? formId : undefined"
        data-test="weight-register"
        @click="openForm"
      >
        {{ t("anthropometry.register") }}
      </button>
    </div>
    <div v-if="state === 'loading'" class="mt-3 h-24 animate-pulse rounded-xl bg-surface-container-high" aria-busy="true" data-test="weight-loading" />
    <div v-else-if="state === 'error'" class="mt-3 rounded-xl bg-error-container p-3 text-on-error-container">
      <p role="alert">{{ t("anthropometry.loadError") }}</p>
      <button type="button" class="min-h-11 rounded-lg px-2 text-sm font-semibold underline" @click="store.load(residentId)">
        {{ t("common.actions.retry") }}
      </button>
    </div>
    <div v-else-if="current && timezone" class="mt-3 space-y-1 rounded-xl border border-outline-variant/20 bg-surface-container-low/60 p-3">
      <div class="flex flex-wrap items-center gap-2">
        <p class="text-2xl font-black text-primary" data-test="weight-current">
          {{ t("anthropometry.weight", { value: decimal(current.weight_kg) }) }}
        </p>
        <span v-if="current.is_estimated" class="rounded-full bg-tertiary-container px-2 py-0.5 text-xs font-semibold text-on-tertiary-container">
          {{ t("anthropometry.estimated") }}
        </span>
      </div>
      <p class="text-sm font-medium text-on-surface">
        {{ t("anthropometry.metrics", { bmi: decimal(current.bmi), height: number(current.height_cm) }) }}
      </p>
      <p class="text-sm text-on-surface-variant">
        {{ t("anthropometry.recorded", {
          date: d(new Date(current.measured_at), { timeZone: timezone, day: "2-digit", month: "2-digit", year: "numeric" }),
          author: current.recorded_by.name,
        }) }}
      </p>
      <p v-if="change" class="text-sm text-on-surface-variant" data-test="weight-change">{{ change }}</p>
    </div>
    <p v-else class="mt-3 rounded-xl border border-dashed border-outline-variant/60 bg-surface-container-low/60 p-3.5 text-sm text-on-surface-variant">
      {{ t("anthropometry.empty") }}
    </p>
    <button
      ref="historyButton"
      type="button"
      class="mt-2 min-h-11 rounded-lg px-2 text-sm font-semibold text-primary hover:bg-primary/10"
      aria-haspopup="dialog"
      data-test="weight-history-open"
      @click="historyOpen = true"
    >
      {{ t("anthropometry.history.open") }}
    </button>
    <WeightHistoryModal :open="historyOpen" :resident-id="residentId" :current="current" @close="closeHistory" />
    <WeightForm
      v-if="editorOpen && canRegister && timezone"
      :id="formId"
      :resident-id="residentId"
      :current="current"
      :timezone="timezone"
      @close="closeForm"
    />
  </section>
</template>
