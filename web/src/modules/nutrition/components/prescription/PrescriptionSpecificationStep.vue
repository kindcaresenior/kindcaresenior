<script setup lang="ts">
import type { AdministrationRoute, DietType, ThickeningLevel } from "../../api";
import { useLocale } from "@/i18n";
import type { PrescriptionDraft } from "../../composables/usePrescriptionDraft";

const form = defineModel<PrescriptionDraft>({ required: true });
const { t } = useLocale();

// Valores EXATOS dos enums do backend (`api/app/Enums/*.php`).
const DIET_TYPES: DietType[] = [
  "general",
  "soft",
  "pureed",
  "liquid",
  "enteral",
];
const ROUTES: AdministrationRoute[] = [
  "oral",
  "enteral_tube",
  "nasogastric_tube",
];
const THICKENING_LEVELS: ThickeningLevel[] = [
  "none",
  "level_1",
  "level_2",
  "level_3_honey",
  "level_4_pudding",
];
</script>

<template>
  <div class="space-y-1" data-test="wizard-panel-2">
    <div class="form-group">
      <label class="field-label" for="diet-type">{{
        t("nutrition.clinical.wizard.fields.dietType")
      }}</label>
      <select
        id="diet-type"
        v-model="form.diet_type"
        class="field appearance-none"
        required
        data-test="field-diet-type"
      >
        <option value="" disabled>
          {{ t("nutrition.clinical.wizard.fields.selectPlaceholder") }}
        </option>
        <option v-for="option in DIET_TYPES" :key="option" :value="option">
          {{ t(`nutrition.clinical.dietTypes.${option}`) }}
        </option>
      </select>
    </div>

    <div class="form-group">
      <label class="field-label" for="route">{{
        t("nutrition.clinical.wizard.fields.route")
      }}</label>
      <select
        id="route"
        v-model="form.route"
        class="field appearance-none"
        data-test="field-route"
      >
        <option v-for="option in ROUTES" :key="option" :value="option">
          {{ t(`nutrition.clinical.wizard.routes.${option}`) }}
        </option>
      </select>
    </div>

    <div class="form-group">
      <label class="field-label" for="thickening-level">{{
        t("nutrition.clinical.wizard.fields.thickeningLevel")
      }}</label>
      <select
        id="thickening-level"
        v-model="form.thickening_level"
        class="field appearance-none"
        data-test="field-thickening"
      >
        <option
          v-for="option in THICKENING_LEVELS"
          :key="option"
          :value="option"
        >
          {{ t(`nutrition.clinical.thickeningLevels.${option}`) }}
        </option>
      </select>
    </div>

    <div class="form-group">
      <label class="field-label" for="prescription-notes">{{
        t("nutrition.clinical.wizard.fields.notes")
      }}</label>
      <textarea
        id="prescription-notes"
        v-model="form.notes"
        rows="3"
        class="field"
        data-test="field-notes"
      ></textarea>
    </div>
  </div>
</template>
