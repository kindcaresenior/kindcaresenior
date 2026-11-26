<script setup lang="ts">
import { computed, nextTick, onMounted, ref, watch } from "vue";
import { useLocale, useTranslator } from "@/i18n";
import { extractApiErrorLocalized } from "@/shared/errors";
import type { Measurement, MeasurementInput } from "../api";
import { useAnthropometryStore } from "../store";

const props = defineProps<{
  residentId: number;
  timezone: string;
  current: Measurement | null;
  action?: { mode: "invalidate" | "correct"; measurement: Measurement };
}>();
const emit = defineEmits<{ close: []; saved: []; busy: [saving: boolean] }>();
const { t, d, n, locale } = useLocale();
const translator = useTranslator();
const store = useAnthropometryStore();

const clockFormat = new Intl.DateTimeFormat(locale.value, {
  timeZone: props.timezone,
  numberingSystem: "latn",
  calendar: "iso8601",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});
// Wall-clock time in the system time zone, in the datetime-local format.
function wallClock(date: Date): string {
  const clock = Object.fromEntries(clockFormat.formatToParts(date).map(({ type, value }) => [type, value]));
  return `${clock.year}-${clock.month}-${clock.day}T${clock.hour}:${clock.minute}`;
}
// The API accepts up to five minutes ahead; refreshed on focus and before
// submitting, so a form left open does not block the current time.
const maxMeasuredAt = ref("");
function refreshMax() {
  maxMeasuredAt.value = wallClock(new Date(Date.now() + 5 * 60_000));
}
refreshMax();

const original = props.action?.measurement;
const markOnly = props.action?.mode === "invalidate";
const initialClock = wallClock(original ? new Date(original.measured_at) : new Date());
const measuredAt = ref(initialClock);
const weight = ref<number | "">(original?.weight_kg ?? "");
const height = ref<number | "">(original?.height_cm ?? props.current?.height_cm ?? "");
const estimated = ref(original?.is_estimated ?? false);
const notes = ref(original?.notes ?? "");
const reason = ref("");
const reasonInvalid = ref(false);
const confirmed = ref(false);
const saving = ref(false);
const error = ref<string | null>(null);
const dateField = ref<HTMLInputElement | null>(null);
const reasonField = ref<HTMLTextAreaElement | null>(null);

onMounted(() => (reasonField.value ?? dateField.value)?.focus());
watch(weight, () => { confirmed.value = false; }, { flush: "sync" });
watch(saving, (busy) => emit("busy", busy), { flush: "sync" });

const bmi = computed(() => {
  if (typeof weight.value !== "number" || typeof height.value !== "number" || height.value <= 0 || weight.value <= 0) {
    return null;
  }
  return weight.value / (height.value / 100) ** 2;
});

// Reference for the "check the value" warning: the current weight, except
// when correcting the current record itself. Then the wrong value would be
// the reference, so the previous valid weighing is used instead.
const reference = computed<Measurement | null>(() => {
  if (!props.current) return null;
  if (original && original.id === props.current.id) {
    const previous = store.latest?.previous ?? null;
    return previous && previous.id !== original.id ? previous : null;
  }
  return props.current;
});

const warning = computed(() => {
  const base = reference.value;
  if (!base || typeof weight.value !== "number") return null;

  const current = Math.round(base.weight_kg * 10);
  const difference = Math.abs(Math.round(weight.value * 10) - current);
  if (difference * 10 <= current) return null;

  return t("anthropometry.form.warning", {
    weight: n(difference / 10, { minimumFractionDigits: 1, maximumFractionDigits: 1 }),
    date: d(new Date(base.measured_at), {
      timeZone: props.timezone, day: "2-digit", month: "2-digit",
    }),
  });
});

async function submit(event: SubmitEvent) {
  const form = event.currentTarget as HTMLFormElement;
  if (saving.value) return;
  const trimmedReason = reason.value.trim();
  const reasonLength = Array.from(trimmedReason).length;
  reasonInvalid.value = Boolean(props.action && (reasonLength < 5 || reasonLength > 255));
  if (reasonInvalid.value) {
    reasonField.value?.focus();
    return;
  }
  refreshMax();
  await nextTick();
  if (saving.value || !form.reportValidity()) return;

  let input: MeasurementInput | undefined;
  if (!markOnly) {
    if (typeof weight.value !== "number" || typeof height.value !== "number") return;
    input = {
      measured_at: original && measuredAt.value === initialClock ? original.measured_at : measuredAt.value,
      weight_kg: weight.value,
      height_cm: height.value,
      is_estimated: estimated.value,
      notes: notes.value.trim() || null,
    };
  }

  saving.value = true;
  error.value = null;
  try {
    if (props.action) {
      await store.invalidate(props.residentId, props.action.measurement.id, trimmedReason, input);
    } else if (input) {
      await store.save(props.residentId, input);
    }
    emit("saved");
    emit("close");
  } catch (cause) {
    const fallback = props.action
      ? `anthropometry.history.${markOnly ? "invalidateError" : "correctionError"}`
      : "anthropometry.form.saveError";
    error.value = extractApiErrorLocalized(translator, cause, fallback);
  } finally {
    saving.value = false;
  }
}

const inputClass = "min-h-11 w-full rounded-lg border border-outline-variant bg-surface-container-lowest px-3 py-2 text-base font-normal text-on-surface focus-visible:outline-2 focus-visible:outline-primary";
</script>

<template>
  <form class="mt-4 border-t border-outline-variant/40 pt-4" novalidate :aria-busy="saving" @submit.prevent="submit">
    <fieldset :disabled="saving" class="grid min-w-0 gap-3 text-sm font-medium text-on-surface">
      <template v-if="action">
        <p class="rounded-xl bg-tertiary-container p-3 text-on-tertiary-container">{{ t("anthropometry.history.explanation") }}</p>
        <label class="grid gap-1">
          <span>{{ t("anthropometry.history.reason") }}</span>
          <textarea ref="reasonField" v-model="reason" :class="inputClass" rows="2" minlength="5" maxlength="255" required :aria-invalid="reasonInvalid" data-test="weight-reason" @input="reasonInvalid = false" />
        </label>
        <p v-if="reasonInvalid" class="text-error" role="alert">{{ t("anthropometry.history.reasonLength") }}</p>
      </template>
      <template v-if="!markOnly">
        <label class="grid gap-1">
          <span>{{ t("anthropometry.form.measuredAt") }}</span>
          <input ref="dateField" v-model="measuredAt" :class="inputClass" type="datetime-local" :max="maxMeasuredAt" required data-test="weight-date" @focus="refreshMax" />
        </label>
        <div class="grid grid-cols-2 gap-3">
          <label class="grid gap-1">
            <span>{{ t("anthropometry.form.weight") }}</span>
            <input v-model="weight" :class="inputClass" type="number" inputmode="decimal" min="20" max="250" step="0.1" required data-test="weight-value" />
          </label>
          <label class="grid gap-1">
            <span>{{ t("anthropometry.form.height") }}</span>
            <input v-model="height" :class="inputClass" type="number" inputmode="decimal" min="100" max="220" step="0.1" required data-test="weight-height" />
          </label>
        </div>
        <p v-if="bmi !== null" class="text-on-surface-variant" data-test="weight-preview">
          {{ t("anthropometry.form.preview", { bmi: n(bmi, { minimumFractionDigits: 1, maximumFractionDigits: 1 }) }) }}
        </p>
        <label class="flex min-h-11 cursor-pointer items-center gap-2">
          <input v-model="estimated" type="checkbox" class="size-4 shrink-0 accent-primary" data-test="weight-estimated-input" />
          {{ t("anthropometry.form.estimated") }}
        </label>
        <label class="grid gap-1">
          <span>{{ t("anthropometry.form.notes") }}</span>
          <textarea v-model="notes" :class="inputClass" rows="2" maxlength="255" data-test="weight-notes" />
        </label>
        <div v-if="warning" class="rounded-xl bg-tertiary-container p-3 text-on-tertiary-container" data-test="weight-warning">
          <p role="status">{{ warning }}</p>
          <label class="mt-1 flex min-h-11 cursor-pointer items-center gap-2">
            <input v-model="confirmed" type="checkbox" class="size-4 shrink-0 accent-primary" required data-test="weight-confirm" />
            {{ t("anthropometry.form.confirm") }}
          </label>
        </div>
      </template>
      <p v-if="error" class="rounded-xl bg-error-container p-3 text-on-error-container" role="alert" data-test="weight-save-error">
        {{ error }}
      </p>
      <div class="flex flex-wrap justify-end gap-2">
        <button type="button" class="min-h-11 rounded-lg px-3 font-semibold text-primary" @click="emit('close')">
          {{ t("common.actions.cancel") }}
        </button>
        <button type="submit" class="min-h-11 rounded-lg bg-primary px-4 font-semibold text-on-primary disabled:opacity-60">
          {{ t(markOnly ? "anthropometry.history.invalidate" : "common.actions.save") }}
        </button>
      </div>
    </fieldset>
  </form>
</template>
