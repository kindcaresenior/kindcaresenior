<script setup lang="ts">
import { computed } from "vue";
import { useLocale } from "@/i18n";
import { parseDate } from "@/shared/utils";
import type { NutritionalPrescription } from "../../api";

const props = defineProps<{
  prescription: NutritionalPrescription;
  validity: string;
}>();

const { t, d, n } = useLocale();
const meals = computed(() =>
  [...(props.prescription.meals ?? [])].sort((a, b) =>
    a.scheduled_time.localeCompare(b.scheduled_time)
  )
);

const summary = computed(() => {
  const prescription = props.prescription;
  const created = parseDate(prescription.created_at);

  return [
    { label: "prescriptionView.validity", value: props.validity },
    { label: "prescriptionView.prescribedBy", value: prescription.dietitian?.name ?? "—" },
    {
      label: "prescriptionView.prescribedAt",
      value: created ? d(created, { dateStyle: "short", timeStyle: "short" }) : "—",
    },
    {
      label: "wizard.fields.dietType",
      value: t(`nutrition.clinical.dietTypes.${prescription.diet_type}`),
    },
    {
      label: "wizard.fields.route",
      value: t(`nutrition.clinical.wizard.routes.${prescription.route}`),
    },
    {
      label: "wizard.fields.thickeningLevel",
      value: t(`nutrition.clinical.thickeningLevels.${prescription.thickening_level}`),
    },
    {
      label: "wizard.fields.caloricTarget",
      value:
        prescription.caloric_target_kcal === null
          ? "—"
          : t("nutrition.clinical.prescriptionView.kcal", {
              value: n(prescription.caloric_target_kcal),
            }),
    },
    {
      label: "wizard.fields.hydrationTarget",
      value:
        prescription.hydration_target_ml === null
          ? "—"
          : t("nutrition.clinical.prescriptionView.ml", {
              value: n(prescription.hydration_target_ml),
            }),
    },
  ];
});
</script>

<template>
  <article class="space-y-4" data-test="prescription-detail">
    <div class="rounded-xl border border-outline-variant/40 bg-surface-container-lowest p-4 sm:p-5">
      <span class="badge" :class="prescription.is_active ? 'badge-success' : 'badge-muted'">
        {{
          t(
            prescription.is_active
              ? "nutrition.clinical.prescriptionView.active"
              : "nutrition.clinical.prescriptionView.closed"
          )
        }}
      </span>
      <dl class="mt-4 grid gap-4 sm:grid-cols-2">
        <div v-for="entry in summary" :key="entry.label" class="min-w-0">
          <dt class="label-md text-on-surface-variant">
            {{ t(`nutrition.clinical.${entry.label}`) }}
          </dt>
          <dd class="mt-1 wrap-break-word body-md text-on-surface">{{ entry.value }}</dd>
        </div>
      </dl>
      <div v-if="prescription.notes" class="mt-4 border-t border-outline-variant/40 pt-4">
        <h2 class="title-sm text-on-surface">
          {{ t("nutrition.clinical.prescriptionView.notes") }}
        </h2>
        <p class="mt-1 whitespace-pre-wrap wrap-break-word body-md text-on-surface">
          {{ prescription.notes }}
        </p>
      </div>
    </div>

    <section
      class="rounded-xl border border-outline-variant/40 bg-surface-container-lowest p-4 sm:p-5"
    >
      <h2 class="title-md text-on-surface">{{ t("nutrition.clinical.prescriptionView.meals") }}</h2>
      <p v-if="!meals.length" class="mt-2 body-sm text-on-surface-variant">
        {{ t("nutrition.clinical.prescriptionView.noMeals") }}
      </p>
      <ul v-else class="mt-3 grid gap-3">
        <li
          v-for="(meal, index) in meals"
          :key="meal.id ?? index"
          class="space-y-3 rounded-lg border border-outline-variant/40 p-3 sm:p-4"
          data-test="prescription-meal"
        >
          <h3 class="title-sm text-on-surface">
            {{ t(`nutrition.clinical.wizard.mealTypes.${meal.meal_type}`) }}
            · {{ meal.scheduled_time.slice(0, 5) }}
          </h3>
          <div v-if="meal.caregiver_instructions">
            <p class="label-md text-on-surface-variant">
              {{ t("nutrition.clinical.wizard.fields.caregiverInstructions") }}
            </p>
            <p class="whitespace-pre-wrap wrap-break-word body-md text-on-surface">
              {{ meal.caregiver_instructions }}
            </p>
          </div>
          <ul v-if="meal.items?.length" class="grid gap-2">
            <li
              v-for="(item, itemIndex) in meal.items"
              :key="item.id ?? itemIndex"
              class="rounded-lg bg-surface-container-low p-3"
            >
              <p class="wrap-break-word body-md font-semibold text-on-surface">
                {{ item.item_description }}
              </p>
              <div v-if="item.preparation_notes" class="mt-2">
                <p class="label-md text-on-surface-variant">
                  {{ t("nutrition.clinical.wizard.fields.preparationNotes") }}
                </p>
                <p class="whitespace-pre-wrap wrap-break-word body-sm text-on-surface">
                  {{ item.preparation_notes }}
                </p>
              </div>
              <span v-if="item.is_substitution" class="badge badge-warning mt-2 whitespace-normal">
                {{ t("nutrition.clinical.wizard.fields.isSubstitution") }}
              </span>
            </li>
          </ul>
        </li>
      </ul>
    </section>
  </article>
</template>
