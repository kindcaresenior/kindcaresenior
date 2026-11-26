<script setup lang="ts">
import { useLocale } from "@/i18n";
import type { MealDraft, PrescriptionDraft } from "../../composables/usePrescriptionDraft";

const form = defineModel<PrescriptionDraft>({ required: true });
const emit = defineEmits<{
  addItem: [mealIndex: number];
  removeItem: [mealIndex: number, itemIndex: number];
}>();
const { t } = useLocale();

function mealHeading(meal: MealDraft): string {
  const typeLabel = meal.meal_type
    ? t(`nutrition.clinical.wizard.mealTypes.${meal.meal_type}`)
    : t("nutrition.clinical.wizard.fields.selectPlaceholder");
  return t("nutrition.clinical.wizard.items.mealHeading", {
    meal: typeLabel,
    time: meal.scheduled_time || "—",
  });
}
</script>

<template>
  <div class="space-y-4" data-test="wizard-panel-4">
    <div
      v-for="(meal, mealIndex) in form.meals"
      :key="mealIndex"
      class="rounded-xl border border-outline-variant/40 p-4 space-y-3"
      :data-test="`meal-items-${mealIndex}`"
    >
      <h4 class="title-sm text-on-surface">
        {{ mealHeading(meal) }}
      </h4>

      <p
        v-if="meal.items.length === 0"
        class="body-sm text-on-surface-variant"
        :data-test="`items-empty-${mealIndex}`"
      >
        {{ t("nutrition.clinical.wizard.items.empty") }}
      </p>

      <div
        v-for="(item, itemIndex) in meal.items"
        :key="itemIndex"
        class="rounded-lg bg-surface-container-low p-3 space-y-3 border border-outline-variant/30"
        :data-test="`item-row-${mealIndex}-${itemIndex}`"
      >
        <div class="flex flex-col gap-2">
          <label
            class="field-label"
            :for="`item-description-${mealIndex}-${itemIndex}`"
            >{{ t("nutrition.clinical.wizard.fields.itemDescription") }}</label
          >
          <input
            :id="`item-description-${mealIndex}-${itemIndex}`"
            v-model="item.item_description"
            type="text"
            class="field"
            required
            :placeholder="t('nutrition.clinical.wizard.fields.itemDescriptionPlaceholder')"
            :data-test="`item-description-${mealIndex}-${itemIndex}`"
          />
        </div>
        <div class="flex flex-col gap-2">
          <label
            class="field-label"
            :for="`item-notes-${mealIndex}-${itemIndex}`"
            >{{ t("nutrition.clinical.wizard.fields.preparationNotes") }}</label
          >
          <textarea
            :id="`item-notes-${mealIndex}-${itemIndex}`"
            v-model="item.preparation_notes"
            class="field min-h-16"
            rows="2"
            :data-test="`item-notes-${mealIndex}-${itemIndex}`"
          />
        </div>
        <label
          class="flex items-center gap-2 body-sm text-on-surface"
          :for="`item-substitution-${mealIndex}-${itemIndex}`"
        >
          <input
            :id="`item-substitution-${mealIndex}-${itemIndex}`"
            v-model="item.is_substitution"
            type="checkbox"
            class="w-4 h-4 accent-primary"
            :data-test="`item-substitution-${mealIndex}-${itemIndex}`"
          />
          {{ t("nutrition.clinical.wizard.fields.isSubstitution") }}
        </label>
        <div class="flex justify-end pt-1">
          <button
            type="button"
            class="btn text-error bg-transparent hover:bg-error-container hover:text-on-error-container"
            :data-test="`remove-item-${mealIndex}-${itemIndex}`"
            @click="emit('removeItem', mealIndex, itemIndex)"
          >
            {{ t("nutrition.clinical.wizard.items.remove") }}
          </button>
        </div>
      </div>

      <button
        type="button"
        class="btn-secondary w-full sm:w-auto"
        :data-test="`add-item-${mealIndex}`"
        @click="emit('addItem', mealIndex)"
      >
        <span class="material-symbols-outlined text-lg">add</span>
        {{ t("nutrition.clinical.wizard.items.add") }}
      </button>
    </div>
  </div>
</template>
