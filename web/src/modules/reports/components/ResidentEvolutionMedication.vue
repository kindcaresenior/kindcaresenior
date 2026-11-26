<script setup lang="ts">
import { ref, watch } from "vue";
import { useLocale, useTranslator } from "@/i18n";
import { extractApiErrorLocalized } from "@/shared/errors";
import {
  fetchResidentEvolutionMedication,
  type ResidentEvolutionFilters,
  type ResidentEvolutionMedication,
} from "../api";

const props = defineProps<{ filters: ResidentEvolutionFilters | null }>();
const { t, d, n } = useLocale();
const translator = useTranslator();
const medication = ref<ResidentEvolutionMedication | null>(null);
const retry = ref(0);
const error = ref<string | null>(null);

const counters = [
  { status: "administered", icon: "check_circle", tone: "text-primary" },
  { status: "cancelled", icon: "cancel", tone: "text-error" },
  { status: "not_administered", icon: "pending_actions", tone: "text-tertiary" },
] as const;

watch([() => props.filters, retry], async ([filters], _, onCleanup) => {
  let active = true;
  onCleanup(() => { active = false; });
  medication.value = null;
  error.value = null;
  if (!filters) return;

  try {
    const result = await fetchResidentEvolutionMedication(filters);
    if (active) medication.value = result;
  } catch (cause) {
    if (active) error.value = extractApiErrorLocalized(translator, cause, "reports.states.error");
  }
}, { immediate: true });
</script>

<template>
  <section
    aria-labelledby="resident-evolution-medication-title"
    :aria-busy="!medication && !error"
    class="space-y-3 rounded-xl bg-surface-container-lowest p-4 shadow-sm"
    data-test="resident-evolution-medication"
  >
    <header>
      <h2 id="resident-evolution-medication-title" class="headline-sm text-on-surface">
        {{ t("reports.residentEvolution.medication.title") }}
      </h2>
      <p class="body-sm text-on-surface-variant">{{ t("reports.residentEvolution.medication.subtitle") }}</p>
    </header>
    <div v-if="error" role="alert" class="rounded-xl bg-error-container p-4 text-on-error-container">
      {{ error }}
      <button type="button" class="min-h-11 font-semibold underline" @click="retry++">
        {{ t("reports.evolution.retry") }}
      </button>
    </div>
    <p v-else-if="!medication" role="status" class="body-md text-on-surface-variant">
      {{ t("reports.states.loading") }}
    </p>
    <template v-else>
      <div class="grid gap-2.5">
        <div v-for="{ status, icon, tone } in counters" :key="status" class="space-y-2 rounded-xl bg-surface-container-low p-3">
          <div class="flex items-center justify-between gap-3" :data-test="`medication-${status}`">
            <div class="flex items-center gap-2.5">
              <span class="material-symbols-outlined text-[22px]" :class="tone" aria-hidden="true">{{ icon }}</span>
              <div>
                <p class="label-md text-on-surface">{{ t(`reports.residentEvolution.medication.${status}`) }}</p>
                <p v-if="status === 'not_administered'" class="body-sm text-on-surface-variant">
                  {{ t("reports.residentEvolution.medication.overdue") }}
                </p>
              </div>
            </div>
            <strong class="headline-sm" :class="tone">{{ n(medication.scheduled[status]) }}</strong>
          </div>
          <ul
            v-if="status === 'cancelled' && medication.scheduled.cancellations.length"
            class="body-sm list-disc space-y-1 pl-8 text-on-surface-variant"
            data-test="medication-cancellations"
          >
            <li v-for="(item, index) in medication.scheduled.cancellations" :key="index">
              {{ t("reports.residentEvolution.medication.cancellation", {
                date: d(new Date(item.scheduled_at), { day: "2-digit", month: "2-digit", timeZone: medication.period.timezone }),
                medication: item.medication,
                reason: item.reason?.trim() || t("reports.residentEvolution.medication.noReason"),
              }) }}
            </li>
          </ul>
        </div>
      </div>

      <h3 class="label-md uppercase tracking-wider text-on-surface-variant">
        {{ t("reports.residentEvolution.medication.asNeeded") }}
      </h3>
      <ul v-if="medication.as_needed.length" class="space-y-1.5" data-test="medication-as-needed">
        <li v-for="(item, index) in medication.as_needed" :key="index" class="body-sm flex justify-between gap-3 rounded-lg bg-surface-container p-2.5 text-on-surface">
          <span>{{ item.medication }}</span>
          <strong class="label-md shrink-0 text-primary">
            {{ t("reports.residentEvolution.medication.times", { times: n(item.times) }, item.times) }}
          </strong>
        </li>
      </ul>
      <p v-else class="body-sm text-on-surface-variant">{{ t("reports.residentEvolution.medication.noUse") }}</p>
    </template>
  </section>
</template>
