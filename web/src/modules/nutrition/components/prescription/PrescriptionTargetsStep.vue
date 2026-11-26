<script setup lang="ts">
import { computed } from "vue";
import { parseDate } from "@/shared/utils";
import type { NutritionalPrescription } from "../../api";
import { useLocale } from "@/i18n";
import type { PrescriptionDraft } from "../../composables/usePrescriptionDraft";

const props = defineProps<{
  birthDate?: string | null;
  activePrescription: NutritionalPrescription | null;
}>();
const form = defineModel<PrescriptionDraft>({ required: true });
const { t } = useLocale();

const age = computed(() => {
  const birthDate = props.birthDate
    ? parseDate(props.birthDate)
    : null;
  if (!birthDate) return null;
  const today = new Date();
  let value = today.getFullYear() - birthDate.getFullYear();
  const monthDiff = today.getMonth() - birthDate.getMonth();
  if (
    monthDiff < 0 ||
    (monthDiff === 0 && today.getDate() < birthDate.getDate())
  ) {
    value--;
  }
  return Math.max(0, value);
});
</script>

<template>
  <div class="space-y-4" data-test="wizard-panel-1">
    <div
      class="rounded-xl bg-surface-container-low p-4 border border-outline-variant/40"
      data-test="wizard-context"
    >
      <p class="label-sm text-on-surface-variant uppercase mb-2">
        {{ t("nutrition.clinical.wizard.context.currentTargets") }}
      </p>
      <template v-if="activePrescription">
        <p class="body-md text-on-surface">
          <span class="font-semibold"
            >{{ t("nutrition.clinical.wizard.context.currentDiet") }}:</span
          >
          {{ t(`nutrition.clinical.dietTypes.${activePrescription.diet_type}`) }}
        </p>
        <p class="body-sm text-on-surface-variant mt-1">
          {{
            activePrescription.caloric_target_kcal != null &&
            activePrescription.hydration_target_ml != null
              ? `${activePrescription.caloric_target_kcal} kcal · ${activePrescription.hydration_target_ml} ml`
              : "—"
          }}
        </p>
        <p class="body-sm text-tertiary mt-1" data-test="context-will-close">
          {{ t("nutrition.clinical.wizard.context.willClose") }}
        </p>
      </template>
      <p v-else class="body-sm text-on-surface-variant" data-test="context-no-previous">
        {{ t("nutrition.clinical.wizard.context.noPrevious") }}
      </p>
      <p v-if="age !== null" class="body-sm text-on-surface-variant mt-2" data-test="context-age">
        {{ t("nutrition.clinical.wizard.context.age", { age }) }}
      </p>
    </div>

    <div class="form-group">
      <label class="field-label" for="valid-from">{{
        t("nutrition.clinical.wizard.fields.validFrom")
      }}</label>
      <input
        id="valid-from"
        v-model="form.valid_from"
        type="date"
        class="field"
        required
        data-test="field-valid-from"
      />
    </div>

    <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
      <div class="form-group">
        <label class="field-label" for="caloric-target">{{
          t("nutrition.clinical.wizard.fields.caloricTarget")
        }}</label>
        <input
          id="caloric-target"
          v-model="form.caloric_target_kcal"
          type="number"
          min="0"
          step="1"
          class="field"
          placeholder="0"
          data-test="field-caloric"
        />
      </div>
      <div class="form-group">
        <label class="field-label" for="hydration-target">{{
          t("nutrition.clinical.wizard.fields.hydrationTarget")
        }}</label>
        <input
          id="hydration-target"
          v-model="form.hydration_target_ml"
          type="number"
          min="0"
          step="1"
          class="field"
          placeholder="0"
          data-test="field-hydration"
        />
      </div>
    </div>
  </div>
</template>
