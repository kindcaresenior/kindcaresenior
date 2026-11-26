<script setup lang="ts">
import { computed } from "vue";
import { useLocale } from "@/i18n";
import type { ResidentEvolutionResident } from "../api";

const props = defineProps<{ resident: ResidentEvolutionResident }>();
const { t, te, d } = useLocale();

const initials = computed(() =>
  props.resident.name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase(),
);
// Date-only value: formatted in UTC so the calendar day never shifts.
const birthDate = computed(() =>
  props.resident.birth_date
    ? d(new Date(`${props.resident.birth_date}T00:00:00Z`), { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "UTC" })
    : null,
);

// Severities the API accepts; any other value (legacy or unexpected) shows
// only the allergy name. `te()` is not enough: the catalog also has `unknown`.
const SEVERITIES = new Set(["mild", "moderate", "severe"]);

function allergyLabel(allergy: ResidentEvolutionResident["allergies"][number]) {
  if (!allergy.severity || !SEVERITIES.has(allergy.severity)) return allergy.name;
  return t("reports.residentEvolution.allergy", {
    name: allergy.name,
    severity: t(`residents.allergies.severity.${allergy.severity}`),
  });
}
</script>

<template>
  <section class="space-y-5 rounded-xl border-t-8 border-primary bg-surface p-5 shadow-sm" data-test="resident-identification">
    <div class="flex flex-wrap items-center justify-between gap-4">
      <div class="flex min-w-0 items-center gap-4">
        <img v-if="resident.photo_url" :src="resident.photo_url" alt="" class="size-16 shrink-0 rounded-xl object-cover" />
        <span v-else class="headline-sm flex size-16 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary" aria-hidden="true">
          {{ initials }}
        </span>
        <div class="min-w-0">
          <div class="flex flex-wrap items-center gap-3">
            <h2 class="headline-sm break-words text-on-surface">{{ resident.name }}</h2>
            <span v-if="resident.care_status && te(`reports.careStatus.${resident.care_status}`)" class="label-sm rounded-full bg-primary/10 px-3 py-1 text-primary" data-test="resident-care-status">
              {{ t(`reports.careStatus.${resident.care_status}`) }}
            </span>
          </div>
          <p class="body-md mt-1 flex flex-wrap gap-x-3 text-on-surface-variant">
            <span v-if="resident.age !== null">{{ t("reports.residentEvolution.years", { age: resident.age }, resident.age) }}</span>
            <span v-if="birthDate"><time :datetime="resident.birth_date ?? undefined">{{ birthDate }}</time></span>
            <span v-if="resident.room">{{ t("reports.residentEvolution.room", { room: resident.room }) }}</span>
            <span v-if="resident.wing">{{ resident.wing.name }}</span>
          </p>
        </div>
      </div>

      <div v-if="resident.emergency_contact" class="rounded-xl bg-surface-container-low p-3" data-test="resident-contact">
        <p class="label-sm text-on-surface-variant">{{ t("reports.residentEvolution.contact") }}</p>
        <p v-if="resident.emergency_contact.name" class="body-md text-on-surface">{{ resident.emergency_contact.name }}</p>
        <a v-if="resident.emergency_contact.phone" :href="`tel:${resident.emergency_contact.phone}`" class="body-md inline-flex min-h-11 items-center font-semibold text-primary">
          {{ resident.emergency_contact.phone }}
        </a>
      </div>
    </div>

    <div v-if="resident.diagnoses.length || resident.allergies.length" class="flex flex-wrap gap-4 rounded-xl bg-surface-container-low p-3">
      <div v-if="resident.diagnoses.length" class="flex flex-wrap items-center gap-2" data-test="resident-diagnoses">
        <span class="label-sm text-on-surface-variant">{{ t("reports.residentEvolution.diagnoses") }}</span>
        <span v-for="item in resident.diagnoses" :key="item.id" class="label-sm rounded-lg bg-surface px-2 py-1 text-on-surface">{{ item.condition }}</span>
      </div>
      <div v-if="resident.allergies.length" class="flex flex-wrap items-center gap-2" data-test="resident-allergies">
        <span class="label-sm text-on-surface-variant">{{ t("reports.residentEvolution.allergies") }}</span>
        <span
          v-for="item in resident.allergies"
          :key="item.id"
          class="label-sm rounded-lg px-2 py-1"
          :class="item.severity === 'severe' ? 'bg-error-container text-on-error-container' : 'bg-surface text-on-surface'"
          :data-test="`resident-allergy-${item.id}`"
        >
          {{ allergyLabel(item) }}
        </span>
      </div>
    </div>
  </section>
</template>
