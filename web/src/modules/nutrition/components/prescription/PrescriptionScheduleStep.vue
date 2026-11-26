<script setup lang="ts">
import type { MealType } from "../../api";
import { useLocale } from "@/i18n";
import type { PrescriptionDraft } from "../../composables/usePrescriptionDraft";

const form = defineModel<PrescriptionDraft>({ required: true });
const emit = defineEmits<{
  addMeal: [];
  removeMeal: [index: number];
}>();
const { t } = useLocale();

const MEAL_TYPES: MealType[] = [
  "breakfast",
  "morning_snack",
  "lunch",
  "afternoon_snack",
  "dinner",
  "supper",
];
</script>

<template>
  <div class="space-y-4" data-test="wizard-panel-3">
    <h3 class="title-sm text-on-surface">
      {{ t("nutrition.clinical.wizard.meals.sectionTitle") }}
    </h3>

    <p
      v-if="form.meals.length === 0"
      class="body-sm text-on-surface-variant"
      data-test="meals-empty"
    >
      {{ t("nutrition.clinical.wizard.meals.empty") }}
    </p>

    <div
      v-for="(meal, index) in form.meals"
      :key="index"
      class="rounded-xl border border-outline-variant/40 p-4 space-y-3"
      data-test="meal-row"
    >
      <div class="grid grid-cols-1 min-[30rem]:grid-cols-2 sm:grid-cols-3 gap-3">
        <div class="form-group mb-0">
          <label class="field-label" :for="`meal-type-${index}`">{{
            t("nutrition.clinical.wizard.fields.mealType")
          }}</label>
          <select
            :id="`meal-type-${index}`"
            v-model="meal.meal_type"
            class="field appearance-none"
            :data-test="`meal-type-${index}`"
          >
            <option value="" disabled>
              {{ t("nutrition.clinical.wizard.fields.selectPlaceholder") }}
            </option>
            <option
              v-for="option in MEAL_TYPES"
              :key="option"
              :value="option"
            >
              {{ t(`nutrition.clinical.wizard.mealTypes.${option}`) }}
            </option>
          </select>
        </div>
        <div class="form-group mb-0">
          <label class="field-label" :for="`meal-time-${index}`">{{
            t("nutrition.clinical.wizard.fields.scheduledTime")
          }}</label>
          <input
            :id="`meal-time-${index}`"
            v-model="meal.scheduled_time"
            type="time"
            class="field"
            :data-test="`meal-time-${index}`"
          />
        </div>
        <div
          class="form-group mb-0 flex flex-col justify-end min-[30rem]:col-span-2 sm:col-span-1"
        >
          <button
            type="button"
            class="btn text-error bg-transparent hover:bg-error-container hover:text-on-error-container self-start"
            :data-test="`remove-meal-${index}`"
            @click="emit('removeMeal', index)"
          >
            {{ t("nutrition.clinical.wizard.meals.remove") }}
          </button>
        </div>
      </div>
      <div class="form-group mb-0">
        <label class="field-label" :for="`meal-instructions-${index}`">{{
          t("nutrition.clinical.wizard.fields.caregiverInstructions")
        }}</label>
        <textarea
          :id="`meal-instructions-${index}`"
          v-model="meal.caregiver_instructions"
          class="field min-h-20"
          rows="2"
          :data-test="`meal-instructions-${index}`"
        />
      </div>
    </div>

    <button
      type="button"
      class="btn-secondary w-full sm:w-auto"
      data-test="add-meal"
      @click="emit('addMeal')"
    >
      <span class="material-symbols-outlined text-lg">add</span>
      {{ t("nutrition.clinical.wizard.meals.add") }}
    </button>
  </div>
</template>
